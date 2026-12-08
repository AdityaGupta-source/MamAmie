// Menstrual cycle estimates for people planning a pregnancy. These are calendar estimates from the
// last period and usual cycle length, not a fertility test, and the app says so wherever it shows them.
import { addDays, daysBetween, toDayKey } from './dayKey';

export const DEFAULT_CYCLE_LENGTH = 28;
export const CYCLE_LENGTH_RANGE = [21, 45];

// Returns null until a last period date is known.
export function cycleStatus(profile, todayKey = toDayKey()) {
  const start = profile?.lastPeriodDate;
  if (!start || start > todayKey) return null;
  const length = Math.min(CYCLE_LENGTH_RANGE[1], Math.max(CYCLE_LENGTH_RANGE[0], profile.cycleLength || DEFAULT_CYCLE_LENGTH));

  // Move forward whole cycles so a late update still gives a current estimate.
  const elapsed = daysBetween(start, todayKey);
  const cycleStart = addDays(start, Math.floor(elapsed / length) * length);
  const day = daysBetween(cycleStart, todayKey) + 1;
  const nextPeriod = addDays(cycleStart, length);
  // Ovulation is usually about 14 days before the next period; the fertile window is the five days
  // before it and the day itself.
  const ovulation = addDays(nextPeriod, -14);
  const fertileStart = addDays(ovulation, -5);
  const inFertile = todayKey >= fertileStart && todayKey <= ovulation;

  return {
    day,
    length,
    cycleStart,
    nextPeriod,
    daysToNextPeriod: daysBetween(todayKey, nextPeriod),
    ovulation,
    fertileStart,
    fertileEnd: ovulation,
    inFertile,
    daysToFertile: inFertile ? 0 : daysBetween(todayKey, fertileStart),
    // True when no period has been logged for over a cycle, so the estimate is projected forward.
    isProjected: cycleStart !== start,
  };
}
