import { planReminders } from '../reminderPlan';
import { makeEntry } from '../../models/journal';

const NOW = new Date(2026, 11, 9, 12, 0).getTime(); // Wednesday 9 December 2026, noon
const visit = (dayKey, status = 'scheduled') => makeEntry({ category: 'appointment', title: 'Dr Rao', dayKey, appointment: { status } });
const all = ['pregnancyUpdates', 'appointments', 'medications', 'dailyCheckIns', 'weeklySummaries'];
const plan = (profile, journal) => planReminders({ stage: 'pregnant', selectedReminders: all, ...profile }, journal, NOW);

test('nothing chosen, nothing scheduled', () => {
  expect(plan({ selectedReminders: [] }, { entries: [visit('2026-12-20')] })).toEqual([]);
});

test('visits remind the evening before and on the morning, once per day', () => {
  const r = plan({ selectedReminders: ['appointments'] }, { entries: [visit('2026-12-20'), visit('2026-12-20')] });
  expect(r.map((x) => x.date)).toEqual([new Date(2026, 11, 19, 18, 0).getTime(), new Date(2026, 11, 20, 7, 30).getTime()]);
});

test('past and closed visits are skipped, as are times already gone today', () => {
  const entries = [visit('2026-12-01'), visit('2026-12-09'), visit('2026-12-20', 'cancelled'), visit('2026-12-21', 'completed')];
  expect(plan({ selectedReminders: ['appointments'] }, { entries })).toEqual([]);
});

test('medicines remind daily at their own times, and not without a medicine', () => {
  const chosen = { selectedReminders: ['medications'] };
  expect(plan(chosen, {})).toEqual([]);
  const entries = [
    makeEntry({ id: 'a', category: 'medication', dayKey: '2026-12-01', timeMinutes: 21 * 60 + 15 }),
    makeEntry({ id: 'b', category: 'medication', dayKey: '2026-12-01' }),
  ];
  const medicationSchedules = [{ id: '1', sourceEntryId: 'a' }, { id: '2', sourceEntryId: 'b' }, { id: '3', sourceEntryId: 'b' }];
  expect(plan(chosen, { entries, medicationSchedules }).map((r) => [r.repeat, r.hour, r.minute])).toEqual([['daily', 9, 0], ['daily', 21, 15]]);
});

test('a medicine starting later does not remind before its first day', () => {
  const entries = [makeEntry({ id: 'a', category: 'medication', dayKey: '2026-12-15', timeMinutes: 480 })];
  const r = plan({ selectedReminders: ['medications'] }, { entries, medicationSchedules: [{ id: '1', sourceEntryId: 'a' }] });
  expect(r.every((x) => x.repeat === 'once')).toBe(true);
  expect(r[0].date).toBe(new Date(2026, 11, 15, 8, 0).getTime());
});

test('weekly reminders are weekly, and pregnancy ones follow the due date’s weekday', () => {
  const r = plan({ selectedReminders: ['weeklySummaries', 'pregnancyUpdates'], datingMethod: 'dueDate', dueDate: '2027-03-19' }); // a Friday
  expect(r.map((x) => [x.repeat, x.weekday])).toEqual([['weekly', 1], ['weekly', 6]]);
});

test('no pregnancy updates after a loss or with the Trigger Shield', () => {
  const chosen = { selectedReminders: ['pregnancyUpdates'] };
  expect(plan({ ...chosen, stage: 'loss' })).toEqual([]);
  expect(plan({ ...chosen, triggerShield: true })).toEqual([]);
});

test('the lock screen never shows what the visit or medicine is', () => {
  const r = plan({}, { entries: [visit('2026-12-20')] });
  expect(JSON.stringify(r)).not.toMatch(/Rao|pregnan|baby/i);
});
