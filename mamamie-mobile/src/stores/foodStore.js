import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';
import { toDayKey } from '../services/dayKey';

export const FOOD_DEFAULT = {
  meals: [],
};

function sumTotals(meals) {
  const keys = [
    'energyKcal',
    'proteinG',
    'carbohydrateG',
    'fatG',
    'fibreG',
    'ironMg',
    'folateMcg',
    'calciumMg',
    'vitaminDMcg',
    'vitaminCMg',
    'sodiumMg',
    'dhaMg',
    'cholineMg',
  ];
  const totals = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const m of meals) {
    for (const k of keys) totals[k] += Number(m.totals?.[k] || 0);
  }
  return totals;
}

const store = createPersistedStore(
  'food',
  FOOD_DEFAULT,
  (setState) => ({
    addMeal(meal) {
      const now = Date.now();
      const record = {
        id: meal.id || newId('meal'),
        dayKey: meal.dayKey || toDayKey(),
        title: meal.title || meal.items?.[0]?.name || 'Logged Meal',
        items: meal.items || [],
        totals: meal.totals || {},
        gapInsight: meal.gapInsight || null,
        source: meal.source || 'offline',
        createdAt: meal.createdAt || now,
        modifiedAt: now,
      };
      setState((st) => ({
        ...st,
        meals: [record, ...(st.meals || []).filter((m) => m.id !== record.id)].slice(0, 300),
      }));
      return record;
    },
    deleteMeal(id) {
      setState((st) => ({
        ...st,
        meals: (st.meals || []).filter((m) => m.id !== id),
      }));
    },
  }),
  (state) => {
    const byDay = {};
    for (const m of state.meals || []) {
      (byDay[m.dayKey] ||= []).push(m);
    }
    return {
      mealsForDay: (dayKey) => byDay[dayKey] || [],
      totalsForDay: (dayKey) => sumTotals(byDay[dayKey] || []),
    };
  }
);

export const FoodProvider = store.Provider;
export const useFood = store.useStore;
