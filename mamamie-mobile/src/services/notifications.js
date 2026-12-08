// Phase 11: Privacy-safe local reminders (expo-notifications).
// Never puts symptoms, drug names, or pregnancy details on the lock screen.
import * as Notifications from 'expo-notifications';
import { isShielded } from '../models/stages';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const REMINDER_COPY = {
  dailyCheckIns: {
    title: 'MamAmie Sanctuary',
    body: 'Take a quiet moment for your daily wellness check-in.',
    hour: 20,
    minute: 0,
  },
  medications: {
    title: 'MamAmie Reminder',
    body: 'A gentle reminder to check your daily routine.',
    hour: 9,
    minute: 0,
  },
  appointments: {
    title: 'MamAmie Calendar',
    body: 'Check your upcoming care schedule in the app.',
    hour: 8,
    minute: 30,
  },
  weeklySummaries: {
    title: 'MamAmie Weekly Note',
    body: 'Your weekly wellness summary is ready to view.',
    hour: 10,
    minute: 0,
  },
  pregnancyUpdates: {
    title: 'MamAmie Update',
    body: 'A new weekly reflection is waiting for you.',
    hour: 9,
    minute: 30,
  },
};

export async function syncLocalReminders(profile) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const selected = profile?.selectedReminders || [];
    if (!selected.length) return { scheduled: 0 };

    const { status } = await Notifications.getPermissionsAsync();
    let finalStatus = status;
    if (finalStatus !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      finalStatus = req.status;
    }
    if (finalStatus !== 'granted') return { scheduled: 0, denied: true };

    let scheduled = 0;
    for (const key of selected) {
      if (key === 'pregnancyUpdates' && (profile?.stage !== 'pregnant' || isShielded(profile))) continue;
      const copy = REMINDER_COPY[key];
      if (!copy) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: copy.title, body: copy.body },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: copy.hour,
          minute: copy.minute,
        },
      });
      scheduled += 1;
    }
    return { scheduled };
  } catch {
    return { scheduled: 0 };
  }
}
