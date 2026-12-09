import { DEFAULT_HABITS, QUICK_ACTIONS, TRACK_MODES, isShielded, pregnancyTools, stageOf } from '../stages';
import { CHECKPOINTS } from '../journal';

describe('stages', () => {
  test('unknown or missing stages fall back to planning', () => {
    expect(stageOf(null)).toBe('planning');
    expect(stageOf({ stage: 'something' })).toBe('planning');
    expect(stageOf({ stage: 'loss' })).toBe('loss');
  });

  test('after a loss, baby content is always shielded', () => {
    expect(isShielded({ stage: 'loss' })).toBe(true);
    expect(isShielded({ stage: 'pregnant', triggerShield: true })).toBe(true);
    expect(isShielded({ stage: 'pregnant' })).toBe(false);
  });

  test('no stage but pregnancy offers kicks or contractions', () => {
    for (const stage of ['planning', 'postpartum', 'loss']) {
      expect(TRACK_MODES[stage]).not.toContain('kicks');
      expect(TRACK_MODES[stage]).not.toContain('contractions');
      expect(QUICK_ACTIONS[stage]).not.toContain('kicks');
    }
  });

  test('kick counting from week 28, contractions from week 20', () => {
    const p = { stage: 'pregnant' };
    expect(pregnancyTools(p, { week: 12 })).toEqual({ kicks: false, contractions: false });
    expect(pregnancyTools(p, { week: 22 })).toEqual({ kicks: false, contractions: true });
    expect(pregnancyTools(p, { week: 30 })).toEqual({ kicks: true, contractions: true });
    expect(pregnancyTools({ stage: 'pregnant', triggerShield: true }, { week: 30 })).toEqual({ kicks: false, contractions: false });
  });

  test('every default habit exists', () => {
    const ids = new Set(CHECKPOINTS.map((c) => c.id));
    for (const list of Object.values(DEFAULT_HABITS)) for (const id of list) expect(ids.has(id)).toBe(true);
  });
});
