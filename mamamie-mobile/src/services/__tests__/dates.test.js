import { addDays, daysBetween } from '../dayKey';
import { pregnancyStatus, postpartumStatus, stagePillLabel } from '../pregnancyDating';
import { cycleStatus } from '../cycle';
import { generateSchedule } from '../clinicalSchedule';

const TODAY = '2026-12-09';

describe('pregnancyStatus', () => {
  test('dates a pregnancy from the due date', () => {
    const p = pregnancyStatus({ stage: 'pregnant', datingMethod: 'dueDate', dueDate: addDays(TODAY, 100) }, TODAY);
    expect(p.week).toBe(25);
    expect(p.trimester).toBe(2);
    expect(p.daysToGo).toBe(100);
    expect(p.isEstimated).toBe(false);
  });

  test('estimates the due date 280 days after the last period', () => {
    const lmp = addDays(TODAY, -70);
    const p = pregnancyStatus({ stage: 'pregnant', datingMethod: 'lastPeriod', lastPeriodDate: lmp }, TODAY);
    expect(p.dueDate).toBe(addDays(lmp, 280));
    expect(p.week).toBe(10);
    expect(p.isEstimated).toBe(true);
  });

  test('never invents a week without dates or outside pregnancy', () => {
    expect(pregnancyStatus({ stage: 'pregnant', datingMethod: 'notSet' }, TODAY)).toBeNull();
    expect(pregnancyStatus({ stage: 'planning', dueDate: addDays(TODAY, 100) }, TODAY)).toBeNull();
  });
});

describe('postpartumStatus and labels', () => {
  test('counts days since birth', () => {
    expect(postpartumStatus({ stage: 'postpartum', childbirthDate: addDays(TODAY, -20) }, TODAY)).toMatchObject({ days: 20, week: 2 });
  });

  test('labels the loss stage gently', () => {
    expect(stagePillLabel({ stage: 'loss' })).toBe('Gentle recovery');
  });
});

describe('cycleStatus', () => {
  test('finds the cycle day, next period and fertile window', () => {
    const c = cycleStatus({ lastPeriodDate: addDays(TODAY, -9), cycleLength: 28 }, TODAY);
    expect(c.day).toBe(10);
    expect(c.nextPeriod).toBe(addDays(TODAY, 19));
    expect(c.ovulation).toBe(addDays(c.nextPeriod, -14));
    expect(daysBetween(c.fertileStart, c.fertileEnd)).toBe(5);
    expect(c.inFertile).toBe(true);
    expect(c.isProjected).toBe(false);
  });

  test('projects forward when no new period was logged', () => {
    const c = cycleStatus({ lastPeriodDate: addDays(TODAY, -40), cycleLength: 28 }, TODAY);
    expect(c.day).toBe(13);
    expect(c.isProjected).toBe(true);
  });

  test('is empty without a last period, or with a future one', () => {
    expect(cycleStatus({}, TODAY)).toBeNull();
    expect(cycleStatus({ lastPeriodDate: addDays(TODAY, 3) }, TODAY)).toBeNull();
  });
});

describe('generateSchedule', () => {
  test('plans one follow-up two weeks after a loss', () => {
    const lossDate = addDays(TODAY, -3);
    const plan = generateSchedule({ stage: 'loss', lossDate });
    expect(plan).toHaveLength(1);
    expect(plan[0].dayKey).toBe(addDays(lossDate, 14));
    expect(plan[0].category).toBe('appointment');
  });

  test('plans nothing for a loss without a date, or while planning', () => {
    expect(generateSchedule({ stage: 'loss' })).toEqual([]);
    expect(generateSchedule({ stage: 'planning' })).toEqual([]);
  });

  test('builds a pregnancy plan from the due date', () => {
    const plan = generateSchedule({ stage: 'pregnant', datingMethod: 'dueDate', dueDate: addDays(TODAY, 100) });
    expect(plan.length).toBeGreaterThan(5);
    expect(plan.every((e) => e.id.startsWith('schedule:'))).toBe(true);
  });
});
