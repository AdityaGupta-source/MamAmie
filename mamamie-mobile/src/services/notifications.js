// Privacy-safe local reminders (expo-notifications). What to remind about is decided in reminderPlan.js.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { planReminders } from './reminderPlan';

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const Types = Notifications.SchedulableTriggerInputTypes;

function triggerFor(r) {
  if (r.repeat === 'once') return { type: Types.DATE, date: r.date, channelId: CHANNEL };
  if (r.repeat === 'weekly') return { type: Types.WEEKLY, weekday: r.weekday, hour: r.hour, minute: r.minute, channelId: CHANNEL };
  return { type: Types.DAILY, hour: r.hour, minute: r.minute, channelId: CHANNEL };
}

async function allowed() {
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    // eslint-disable-next-line import/namespace -- it exists; the lint rule misreads how Expo compiles this enum
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

// One change at a time: overlapping runs would schedule everything twice.
let queue = Promise.resolve();
const enqueue = (job) => (queue = queue.then(job, job));
let applied = null; // the plan already scheduled, so unrelated journal edits don't reschedule it

export function syncLocalReminders(profile, journal) {
  return enqueue(async () => {
    const plan = planReminders(profile, journal);
    const key = JSON.stringify(plan);
    if (key === applied) return { scheduled: plan.length };
    applied = null;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!plan.length) return { scheduled: 0 };
      if (!(await allowed())) return { scheduled: 0, denied: true };
      for (const r of plan) await Notifications.scheduleNotificationAsync({ content: { title: r.title, body: r.body }, trigger: triggerFor(r) });
      applied = key;
      return { scheduled: plan.length };
    } catch {
      return { scheduled: 0 };
    }
  });
}

export function cancelLocalReminders() {
  return enqueue(async () => {
    applied = null;
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  });
}
