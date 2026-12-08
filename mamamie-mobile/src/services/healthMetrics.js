// Health metrics the Vitals tab can chart. Values only ever come from the user: readings they log or
// scan, and smartwatch data imported through Health Connect.

import { fromDayKey, MONTHS_SHORT } from './dayKey';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Short x-axis label: weekday for a week view, "16 Nov" for longer ranges.
export function chartLabel(dayKey, range = 'week') {
  const d = fromDayKey(dayKey);
  if (!d) return '';
  return range === 'week' ? WEEKDAYS[d.getDay()] : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export const HEALTH_METRICS = [
  // band: shaded typical range on the chart; limits: dashed lines to watch for.
  { key: 'bp', label: 'Blood Pressure', unit: 'mmHg', refBand: 'Talk to your doctor if it is often 140/90 or higher', icon: 'monitor-heart', limits: [{ value: 140, label: '140 limit' }, { value: 90, label: '90 limit' }], series: ['Systolic (top)', 'Diastolic (bottom)'] },
  { key: 'hr', label: 'Heart Rate', unit: 'bpm', refBand: 'Typical pregnancy resting ~60–100 bpm', icon: 'favorite', band: { min: 60, max: 100 } },
  { key: 'spo2', label: 'Blood Oxygen', unit: '%', refBand: 'Typical range ~95–100%', icon: 'air', band: { min: 95, max: 100 } },
  { key: 'sleep', label: 'Sleep', unit: 'hrs', refBand: 'Target 7–9 hours', icon: 'bedtime', band: { min: 7, max: 9 } },
  { key: 'steps', label: 'Steps', unit: 'steps', refBand: 'Gentle daily movement', icon: 'directions-walk' },
  { key: 'hrv', label: 'HRV (SDNN)', unit: 'ms', refBand: 'Individual baseline varies', icon: 'timeline' },
  { key: 'temp', label: 'Wrist Temp', unit: '°C', refBand: 'Typical ~36.1–37.2 °C', icon: 'thermostat', band: { min: 36.1, max: 37.2 } },
];
