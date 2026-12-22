// Works out which reminders to schedule from the user's choices, calendar and medicines. Pure, so it can
// be tested. The text must never name a symptom, medicine or pregnancy detail: it shows on the lock screen.
import { isShielded } from '../models/stages';
import { isClosed } from '../models/journal';
import { addDays, fromDayKey, toDayKey } from './dayKey';
import { estimatedDueDate } from './pregnancyDating';

const COPY = {
  visitTomorrow: { title: 'MamAmie Calendar', body: 'You have something on your calendar tomorrow.' },
  visitToday: { title: 'MamAmie Calendar', body: 'You have something on your calendar today.' },
  medications: { title: 'MamAmie Reminder', body: 'A gentle reminder to check your daily routine.' },
  dailyCheckIns: { title: 'MamAmie Sanctuary', body: 'Take a quiet moment for your daily wellness check-in.' },
  weeklySummaries: { title: 'MamAmie Weekly Note', body: 'Take a moment to look back at your week.' },
  pregnancyUpdates: { title: 'MamAmie Update', body: 'A new weekly reflection is waiting for you.' },
};

// Phones limit how many reminders an app can queue. The plan is rebuilt whenever the app is used.
const MAX_VISIT_DAYS = 15;
const FUTURE_MEDICINE_DAYS = 7;
const DEFAULT_MEDICINE_TIME = 9 * 60;
const SUNDAY = 1;
const MONDAY = 2;

function at(dayKey, minutes) {
  const d = fromDayKey(dayKey);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d.getTime();
}

const daily = (copy, minutes) => ({ ...copy, repeat: 'daily', hour: Math.floor(minutes / 60), minute: minutes % 60 });
const weekly = (copy, weekday, minutes) => ({ ...copy, repeat: 'weekly', weekday, hour: Math.floor(minutes / 60), minute: minutes % 60 });

// Returns [{ title, body, repeat: 'once' | 'daily' | 'weekly', date? | hour, minute, weekday? }].
// `weekday` is 1 (Sunday) to 7 (Saturday).
export function planReminders(profile, { entries = [], medicationSchedules = [] } = {}, now = Date.now()) {
  const selected = profile?.selectedReminders || [];
  const today = toDayKey(new Date(now));
  const once = new Map(); // keyed by time, so two medicines at 9:00 give one reminder
  const addOnce = (copy, date) => date > now && !once.has(date) && once.set(date, { ...copy, repeat: 'once', date });
  const out = [];

  if (selected.includes('appointments')) {
    const days = [...new Set(entries.filter((e) => ['appointment', 'test'].includes(e.category) && e.dayKey >= today && !isClosed(e)).map((e) => e.dayKey))].sort();
    for (const day of days.slice(0, MAX_VISIT_DAYS)) {
      addOnce(COPY.visitTomorrow, at(addDays(day, -1), 18 * 60));
      addOnce(COPY.visitToday, at(day, 7 * 60 + 30));
    }
  }

  if (selected.includes('medications')) {
    const byId = new Map(entries.map((e) => [e.id, e]));
    const times = new Set();
    const later = [];
    for (const s of medicationSchedules) {
      const source = byId.get(s.sourceEntryId);
      const minutes = source?.timeMinutes ?? DEFAULT_MEDICINE_TIME;
      if (source?.dayKey > today) later.push({ start: source.dayKey, minutes });
      else times.add(minutes);
    }
    for (const m of [...times].sort((a, b) => a - b)) out.push(daily(COPY.medications, m));
    // A medicine that starts later gets dated reminders, so nothing fires before its first day.
    for (const { start, minutes } of later) {
      if (times.has(minutes)) continue;
      for (let i = 0; i < FUTURE_MEDICINE_DAYS; i++) addOnce(COPY.medications, at(addDays(start, i), minutes));
    }
  }

  if (selected.includes('dailyCheckIns')) out.push(daily(COPY.dailyCheckIns, 20 * 60));
  if (selected.includes('weeklySummaries')) out.push(weekly(COPY.weeklySummaries, SUNDAY, 10 * 60));
  if (selected.includes('pregnancyUpdates') && profile.stage === 'pregnant' && !isShielded(profile)) {
    // Each pregnancy week starts on the same weekday as the due date.
    const due = fromDayKey(estimatedDueDate(profile));
    out.push(weekly(COPY.pregnancyUpdates, due ? due.getDay() + 1 : MONDAY, 9 * 60 + 30));
  }
  return [...once.values()].sort((a, b) => a.date - b.date).concat(out);
}
