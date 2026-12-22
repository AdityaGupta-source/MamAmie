import { STANDARD_INDIAN_UIP_SCHEDULE, generateUipSchedule } from '../vaccinationScheduler';
import { addMonths } from '../dayKey';

test('dates every dose from the birth date', () => {
  const list = generateUipSchedule('2026-01-31');
  const due = Object.fromEntries(list.map((v) => [v.id, v.dueDayKey]));
  expect(list).toHaveLength(STANDARD_INDIAN_UIP_SCHEDULE.length);
  expect(due['uip-bcg']).toBe('2026-01-31');
  expect(due['uip-penta-1']).toBe('2026-03-14');
  expect(due['uip-mr-1']).toBe('2026-10-31');
  expect(due['uip-mr-2']).toBe('2027-05-31');
  expect(due['uip-dpt-booster-2']).toBe('2031-01-31');
});

test('ids are unique and a half-typed date gives no list', () => {
  expect(new Set(STANDARD_INDIAN_UIP_SCHEDULE.map((v) => v.id)).size).toBe(STANDARD_INDIAN_UIP_SCHEDULE.length);
  expect(generateUipSchedule('2026-01')).toEqual([]);
  expect(generateUipSchedule(null)).toEqual([]);
});

test('addMonths stays inside the month', () => {
  expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonths('2026-12-15', 2)).toBe('2027-02-15');
});
