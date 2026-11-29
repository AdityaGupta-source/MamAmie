// Reads smartwatch and phone data from Android Health Connect (Samsung Health, Fitbit, Google Fit,
// Mi Fitness and others write there). Read-only: MamAmie never writes to Health Connect.
// Health Connect is native code, so it works only in an installed build of MamAmie, not in Expo Go.
import { Linking, NativeModules, Platform } from 'react-native';
import { toDayKey } from './dayKey';

const RECORD_TYPES = ['HeartRate', 'RestingHeartRate', 'Steps', 'BloodPressure', 'OxygenSaturation', 'SleepSession', 'Weight'];
const DAYS_BACK = 7;
const SDK_AVAILABLE = 3;
const SDK_UPDATE_REQUIRED = 2;
const PLAY_STORE = 'market://details?id=com.google.android.apps.healthdata';

export const isHealthConnectSupported = () => Platform.OS === 'android' && !!NativeModules.HealthConnect;

function lib() {
  // Required lazily so Expo Go and web never load the native bridge.
  return require('react-native-health-connect');
}

export class HealthConnectError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // 'unsupported' | 'notInstalled' | 'denied' | 'failed'
  }
}

const dayOf = (iso) => toDayKey(new Date(iso));
const round = (n) => Math.round(n);

// Turns raw records into app readings (bp / hr / spo2) and per-day totals (steps, sleep, resting HR).
export function summarise(byType) {
  const readings = [];
  const days = {};
  const day = (k) => (days[k] ||= { steps: 0, sleepMinutes: 0, restingHr: null, avgHr: null, weightKg: null });

  for (const r of byType.BloodPressure || []) {
    const sys = r.systolic?.inMillimetersOfMercury;
    const dia = r.diastolic?.inMillimetersOfMercury;
    if (!sys || !dia) continue;
    readings.push({ id: `hc:${r.metadata?.id || r.time}`, metric: 'bp', systolic: round(sys), diastolic: round(dia), value: round(sys), unit: 'mmHg', notes: '', dayKey: dayOf(r.time) });
  }
  for (const r of byType.OxygenSaturation || []) {
    if (r.percentage == null) continue;
    readings.push({ id: `hc:${r.metadata?.id || r.time}`, metric: 'spo2', systolic: null, diastolic: null, value: round(r.percentage), unit: '%', notes: '', dayKey: dayOf(r.time) });
  }
  for (const r of byType.RestingHeartRate || []) {
    if (!r.beatsPerMinute) continue;
    day(dayOf(r.time)).restingHr = round(r.beatsPerMinute);
    readings.push({ id: `hc:${r.metadata?.id || r.time}`, metric: 'hr', systolic: null, diastolic: null, value: round(r.beatsPerMinute), unit: 'bpm', notes: 'Resting', dayKey: dayOf(r.time) });
  }
  // Heart-rate samples arrive every few seconds; keep one average per day instead of thousands of points.
  const hrByDay = {};
  for (const r of byType.HeartRate || []) {
    for (const s of r.samples || []) {
      if (!s.beatsPerMinute) continue;
      (hrByDay[dayOf(s.time)] ||= []).push(s.beatsPerMinute);
    }
  }
  for (const [k, list] of Object.entries(hrByDay)) {
    const avg = round(list.reduce((a, b) => a + b, 0) / list.length);
    day(k).avgHr = avg;
    if (!days[k].restingHr) {
      readings.push({ id: `hc:hr-avg:${k}`, metric: 'hr', systolic: null, diastolic: null, value: avg, unit: 'bpm', notes: 'Daily average from watch', dayKey: k });
    }
  }
  for (const r of byType.Steps || []) day(dayOf(r.startTime)).steps += r.count || 0;
  for (const r of byType.SleepSession || []) {
    const mins = (new Date(r.endTime) - new Date(r.startTime)) / 60000;
    if (mins > 0 && mins < 24 * 60) day(dayOf(r.endTime)).sleepMinutes += round(mins); // sleep counts for the morning you wake
  }
  for (const r of byType.Weight || []) {
    if (r.weight?.inKilograms) day(dayOf(r.time)).weightKg = Math.round(r.weight.inKilograms * 10) / 10;
  }
  return { readings, days };
}

/** Opens Health Connect so the user can see or change MamAmie's access. */
export function openHealthConnectSettings() {
  if (isHealthConnectSupported()) lib().openHealthConnectSettings();
}

/**
 * Asks for read access and imports the last 7 days. Resolves { readings, days, granted }.
 * Throws HealthConnectError with a code the UI can explain.
 */
export async function connectAndImport() {
  if (!isHealthConnectSupported()) {
    throw new HealthConnectError('unsupported', 'Health Connect needs the installed MamAmie app. It can’t run inside Expo Go.');
  }
  const hc = lib();
  const status = await hc.getSdkStatus();
  if (status !== SDK_AVAILABLE) {
    Linking.openURL(PLAY_STORE).catch(() => {});
    throw new HealthConnectError(
      'notInstalled',
      status === SDK_UPDATE_REQUIRED ? 'Please update Health Connect from the Play Store, then try again.' : 'Please install Health Connect from the Play Store, then try again.'
    );
  }
  if (!(await hc.initialize())) throw new HealthConnectError('failed', 'Health Connect could not start. Please try again.');

  const granted = await hc.requestPermission(RECORD_TYPES.map((recordType) => ({ accessType: 'read', recordType })));
  const grantedTypes = (granted || []).filter((p) => p.accessType === 'read').map((p) => p.recordType);
  if (!grantedTypes.length) throw new HealthConnectError('denied', 'No access was given. You can allow it any time from Health Connect.');

  const end = new Date();
  const start = new Date(end.getTime() - DAYS_BACK * 24 * 60 * 60 * 1000);
  const timeRangeFilter = { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() };

  const byType = {};
  await Promise.all(
    grantedTypes.map(async (type) => {
      try {
        const res = await hc.readRecords(type, { timeRangeFilter });
        byType[type] = res?.records || [];
      } catch {
        byType[type] = []; // one failing type shouldn't block the rest
      }
    })
  );
  return { ...summarise(byType), granted: grantedTypes };
}
