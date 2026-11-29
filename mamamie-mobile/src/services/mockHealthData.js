// Phase 9: Demo Health Data Provider (Android has no HealthKit; Health Connect requires a dev build).
// Every generated point is tagged `isDemo: true` and is NEVER synced to the backend.

import { addDays, fromDayKey, toDayKey, MONTHS_SHORT } from './dayKey';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Short x-axis label: weekday for a week view, "16 Nov" for longer ranges.
export function chartLabel(dayKey, range = 'week') {
  const d = fromDayKey(dayKey);
  if (!d) return '';
  return range === 'week' ? WEEKDAYS[d.getDay()] : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export const HEALTH_METRICS = [
  // band: shaded typical range on the chart; limits: dashed lines to watch for.
  { key: 'bp', label: 'Blood Pressure', unit: 'mmHg', refBand: 'Keep below 140/90 in pregnancy', icon: 'monitor-heart', limits: [{ value: 140, label: '140 limit' }, { value: 90, label: '90 limit' }], series: ['Systolic (top)', 'Diastolic (bottom)'] },
  { key: 'hr', label: 'Heart Rate', unit: 'bpm', refBand: 'Typical pregnancy resting ~60–100 bpm', icon: 'favorite', band: { min: 60, max: 100 } },
  { key: 'spo2', label: 'Blood Oxygen', unit: '%', refBand: 'Typical range ~95–100%', icon: 'air', band: { min: 95, max: 100 } },
  { key: 'sleep', label: 'Sleep', unit: 'hrs', refBand: 'Target 7–9 hours', icon: 'bedtime', band: { min: 7, max: 9 } },
  { key: 'steps', label: 'Steps', unit: 'steps', refBand: 'Gentle daily movement', icon: 'directions-walk' },
  { key: 'hrv', label: 'HRV (SDNN)', unit: 'ms', refBand: 'Individual baseline varies', icon: 'timeline' },
  { key: 'temp', label: 'Wrist Temp', unit: '°C', refBand: 'Typical ~36.1–37.2 °C', icon: 'thermostat', band: { min: 36.1, max: 37.2 } },
];

const SERIES_DEFAULTS = {
  bp: [116, 114, 118, 115, 119, 120, 118],
  hr: [74, 76, 75, 78, 73, 75, 74],
  spo2: [98, 98, 97, 99, 98, 98, 98],
  sleep: [7.5, 6.8, 7.9, 7.2, 8.1, 7.4, 7.7],
  steps: [4200, 5100, 3850, 6200, 4900, 5400, 4650],
  hrv: [42, 44, 39, 46, 45, 43, 44],
  temp: [36.5, 36.6, 36.4, 36.5, 36.7, 36.6, 36.5],
};

export function getDemoSeries(metricKey, range = 'week', anchorDay = toDayKey()) {
  const base = SERIES_DEFAULTS[metricKey] || SERIES_DEFAULTS.hr;
  const count = range === 'day' ? 6 : range === 'month' ? 14 : 7;
  const points = [];

  for (let i = 0; i < count; i++) {
    const val = base[i % base.length];
    const dayKey = range === 'day' ? anchorDay : addDays(anchorDay, -(count - 1 - i));
    const label =
      range === 'day'
        ? `${6 + i * 3}:00`
        : chartLabel(dayKey, range);
    points.push({
      id: `demo-${metricKey}-${i}`,
      dayKey,
      label,
      value: val,
      diastolic: metricKey === 'bp' ? Math.round(val * 0.64) : null,
      isDemo: true,
    });
  }
  return points;
}
