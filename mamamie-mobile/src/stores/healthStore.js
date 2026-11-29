import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';
import { toDayKey } from '../services/dayKey';

// Stores ONLY manual readings (never Demo points) so only real user readings sync to backend `readings`.
export const HEALTH_DEFAULT = {
  readings: [],
  // Daily totals imported from Health Connect (smartwatch / phone): { [dayKey]: { steps, sleepMinutes, restingHr } }
  wearableDays: {},
  wearable: null, // { connectedAt, lastSyncAt, granted: string[] }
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
    // Upserts readings imported from Health Connect. Ids are stable ("hc:<record id>"), so syncing
    // again updates rather than duplicates.
    importWearable({ readings = [], days = {}, granted = [] }) {
      const now = Date.now();
      setState((st) => {
        const incoming = new Map(readings.map((r) => [r.id, { ...r, source: 'healthConnect', createdAt: r.createdAt || now, modifiedAt: now }]));
        const kept = (st.readings || []).filter((r) => !incoming.has(r.id));
        const merged = [...incoming.values(), ...kept].sort((a, b) => (b.dayKey || '').localeCompare(a.dayKey || '')).slice(0, 300);
        return {
          ...st,
          readings: merged,
          wearableDays: { ...(st.wearableDays || {}), ...days },
          wearable: { connectedAt: st.wearable?.connectedAt || now, lastSyncAt: now, granted },
        };
      });
    },
    disconnectWearable() {
      setState((st) => ({ ...st, wearable: null }));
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
