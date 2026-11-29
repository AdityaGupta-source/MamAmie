import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';
import { toDayKey } from '../services/dayKey';

// Stores ONLY manual readings (never Demo points) so only real user readings sync to backend `readings`.
export const HEALTH_DEFAULT = {
  readings: [],
};

const store = createPersistedStore(
  'health',
  HEALTH_DEFAULT,
  (setState) => ({
    addReading({ metric = 'bp', systolic, diastolic, value, unit, notes = '', source = 'manual', dayKey }) {
      const now = Date.now();
      const record = {
        id: newId('rd'),
        metric, // 'bp' | 'hr' | 'spo2' | 'temp'
        systolic: systolic != null ? Number(systolic) : null,
        diastolic: diastolic != null ? Number(diastolic) : null,
        value: value != null ? Number(value) : systolic != null ? Number(systolic) : null,
        unit: unit || (metric === 'bp' ? 'mmHg' : metric === 'hr' ? 'bpm' : metric === 'spo2' ? '%' : '°C'),
        notes,
        source, // 'manual' | 'ocr'
        dayKey: dayKey || toDayKey(),
        createdAt: now,
        modifiedAt: now,
      };
      setState((st) => ({
        ...st,
        readings: [record, ...(st.readings || []).filter((r) => r.id !== record.id)].slice(0, 300),
      }));
      return record;
    },
    deleteReading(id) {
      setState((st) => ({
        ...st,
        readings: (st.readings || []).filter((r) => r.id !== id),
      }));
    },
  }),
  (state) => {
    const byMetric = {};
    for (const r of state.readings || []) {
      (byMetric[r.metric] ||= []).push(r);
    }
    return {
      readingsFor: (metric) => byMetric[metric] || [],
      latestFor: (metric) => (byMetric[metric] || [])[0] || null,
    };
  }
);

export const HealthProvider = store.Provider;
export const useHealth = store.useStore;
