// "Clear all data": wipes every store, file and reminder on this device. A new store must be added here:
// removing the saved copy alone is not enough, because the copy in memory would be saved again.
import { useAuth } from './authStore';
import { useOnboarding } from './onboardingStore';
import { useHydration } from './hydrationStore';
import { useJournal } from './journalStore';
import { useSessionsStore } from './sessionsStore';
import { useFood } from './foodStore';
import { useHealth } from './healthStore';
import { useVault } from './vaultStore';
import { useAssistant } from './assistantStore';
import { deleteAllVoiceNotes } from '../services/voiceNotes';
import { clearVaultFiles } from '../services/vaultFiles';
import { cancelLocalReminders } from '../services/notifications';

export function useClearAllData() {
  const auth = useAuth();
  const { resetAll } = useOnboarding();
  const stores = [useHydration(), useJournal(), useSessionsStore(), useFood(), useHealth(), useVault(), useAssistant()];

  // Resolves to { filesRemoved: false } when some files could not be deleted; records are always cleared.
  return async () => {
    // Sign out first: otherwise sync would treat the wiped data as deletions or restore it.
    if (auth.isSignedIn) await auth.signOut();
    stores.forEach((s) => s.reset());
    const files = await Promise.allSettled([deleteAllVoiceNotes(), clearVaultFiles()]);
    await resetAll();
    await cancelLocalReminders();
    return { filesRemoved: files.every((f) => f.status === 'fulfilled') };
  };
}
