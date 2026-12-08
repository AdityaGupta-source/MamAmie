import { createPersistedStore } from './createPersistedStore';
import { toDayKey } from '../services/dayKey';

const EMPTY_DAY = { intake: 0, logs: [], byKind: { water: 0, electrolyte: 0, tea: 0 } };

// Shared by Home's hydration card and the Quick Log screen. Counts are for `day` only.
export const HYDRATION_DEFAULT = {
  ...EMPTY_DAY,
  target: 2500,
  day: null,
};

// The state for today: yesterday's counts are dropped once the date changes.
const forToday = (d) => (d.day === toDayKey() ? d : { ...d, ...EMPTY_DAY, day: toDayKey() });

const store = createPersistedStore('hydration', HYDRATION_DEFAULT, (setState) => ({
  log(ml, label, kind = 'water') {
    setState((prev) => {
      const d = forToday(prev);
      const bk = d.byKind || EMPTY_DAY.byKind;
      return {
        ...d,
        intake: d.intake + ml,
        byKind: { ...bk, [kind]: (bk[kind] || 0) + ml },
        logs: [{ ml, label, kind, at: Date.now() }, ...(d.logs || [])].slice(0, 50),
      };
    });
  },
  setTarget(target) {
    setState((d) => ({ ...d, target }));
  },
  startNewDay() {
    setState((d) => ({ ...d, ...EMPTY_DAY, day: toDayKey() }));
  },
  // Called when the app opens or returns to the foreground.
  rollDay() {
    setState((d) => (d.day === toDayKey() ? d : forToday(d)));
  },
}));

export const HydrationProvider = store.Provider;
export const useHydration = store.useStore;
