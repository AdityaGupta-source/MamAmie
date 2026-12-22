import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useOnboarding } from './onboardingStore';
import { useJournal } from './journalStore';
import { useHydration } from './hydrationStore';
import { planScheduleSync, scheduleSignature } from '../services/clinicalSchedule';
import { syncLocalReminders } from '../services/notifications';
import { DEFAULT_HABITS, stageOf } from '../models/stages';

// Keeps the clinical care plan in the journal in step with the profile. Runs once the journal
// has loaded and again whenever the profile changes (for example after editing the due date).
export function useScheduleSync() {
  const { profile } = useOnboarding();
  const journal = useJournal();
  const { loaded } = journal;

  useEffect(() => {
    if (!loaded || !profile) return;
    const signature = scheduleSignature(profile);
    const redate = signature !== journal.state.scheduleSignature;
    const { upserts, removeIds } = planScheduleSync(journal.entriesById, profile, redate);
    if (upserts.length || removeIds.length || redate) journal.applySchedule(upserts, removeIds, signature);
    // Only re-run on load and profile changes; the journal itself changing must not re-trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, profile]);

  // Water counts are per day: start a fresh day on open and whenever the app comes back.
  const hydration = useHydration();
  useEffect(() => {
    if (!hydration.loaded) return;
    hydration.rollDay();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && hydration.rollDay());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydration.loaded]);

  // Each stage starts with its own daily checkpoints.
  const stage = profile ? stageOf(profile) : null;
  useEffect(() => {
    if (!loaded || !stage || journal.state.habitsStage === stage) return;
    journal.setStageHabits(stage, DEFAULT_HABITS[stage]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, stage, journal.state.habitsStage]);

  // Reminders follow the real calendar and medicines, so replan shortly after either changes.
  const { entries, medicationSchedules } = journal.state;
  useEffect(() => {
    if (!loaded || !profile) return undefined;
    const t = setTimeout(() => syncLocalReminders(profile, { entries, medicationSchedules }), 1500);
    return () => clearTimeout(t);
  }, [loaded, profile, entries, medicationSchedules]);
}
