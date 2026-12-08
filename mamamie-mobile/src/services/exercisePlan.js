// Builds the short, de-identified summary the backend needs for an exercise plan: stage and week,
// health history, the last 7 days of symptoms and moods, recent readings and upcoming checkups.
// No names, notes or free-text journal entries are sent.
import { api } from './api';
import { toDayKey, addDays, daysBetween } from './dayKey';
import { pregnancyStatus, postpartumStatus } from './pregnancyDating';

const clean = (list) => (Array.isArray(list) ? list.filter((x) => x && x !== 'None' && x !== 'Prefer not to say') : []);

export function buildExerciseContext({ profile, entries = [], readings = [], wearableDays = {}, todayKey = toDayKey() }) {
  const stage = profile?.stage === 'postpartum' ? 'postpartum' : profile?.stage === 'pregnant' ? 'pregnant' : 'planning';
  const preg = pregnancyStatus(profile, todayKey);
  const pp = postpartumStatus(profile, todayKey);
  const weekAgo = addDays(todayKey, -7);
  const recent = entries.filter((e) => e.dayKey && e.dayKey >= weekAgo && e.dayKey <= todayKey);

  const recentSymptoms = [...new Set(recent.filter((e) => e.category === 'symptom' && e.title).map((e) => e.title.slice(0, 100)))].slice(0, 30);
  const recentMoods = recent.map((e) => e.journal?.mood).filter(Boolean).slice(0, 14);

  const upcomingCheckups = entries
    .filter((e) => (e.category === 'appointment' || e.category === 'test') && e.dayKey && e.dayKey >= todayKey)
    .filter((e) => !['completed', 'cancelled', 'missed'].includes(e.appointment?.status))
    .map((e) => ({ title: (e.title || 'Checkup').slice(0, 120), inDays: daysBetween(todayKey, e.dayKey) }))
    .filter((c) => c.inDays <= 60)
    .sort((a, b) => a.inDays - b.inDays)
    .slice(0, 5);

  const recentReadings = [...readings]
    .filter((r) => r.dayKey && daysBetween(r.dayKey, todayKey) <= 30)
    .sort((a, b) => (b.dayKey || '').localeCompare(a.dayKey || ''))
    .slice(0, 20)
    .map((r) => {
      const daysAgo = Math.max(0, daysBetween(r.dayKey, todayKey));
      if (r.metric === 'bp') return { kind: 'bp', systolic: r.systolic, diastolic: r.diastolic, daysAgo };
      if (r.metric === 'hr') return { kind: 'heartRate', value: r.value, daysAgo };
      return null;
    })
    .filter((r) => r && (r.kind !== 'bp' || (r.systolic && r.diastolic)));

  // 7-day averages from Health Connect, when connected.
  const recentDays = Object.entries(wearableDays || {}).filter(([k]) => k >= weekAgo && k <= todayKey).map(([, d]) => d);
  const avg = (vals) => (vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
  const steps = avg(recentDays.map((d) => d.steps).filter((n) => n > 0));
  const sleep = avg(recentDays.map((d) => d.sleepMinutes).filter((n) => n > 0));
  const rest = avg(recentDays.map((d) => d.restingHr).filter(Boolean));
  const wearable = {
    ...(steps != null ? { avgDailySteps: Math.round(steps) } : {}),
    ...(sleep != null ? { avgSleepHours: Math.round((sleep / 60) * 10) / 10 } : {}),
    ...(rest != null ? { restingHr: Math.round(rest) } : {}),
  };
  const activityLevel = steps == null ? undefined : steps < 4000 ? 'low' : steps < 8000 ? 'moderate' : 'active';

  return {
    stage,
    ...(activityLevel ? { activityLevel } : {}),
    ...(Object.keys(wearable).length ? { wearable } : {}),
    gestationalWeek: preg?.week ?? null,
    trimester: preg?.trimester ?? null,
    postpartumWeek: pp?.week ?? null,
    deliveryType: ['vaginal', 'cSection'].includes(profile?.deliveryType) ? profile.deliveryType : profile?.deliveryType === 'assisted' ? 'vaginal' : 'unknown',
    multiplePregnancyType: profile?.multiplePregnancyType || null,
    conditions: clean(profile?.medicalConditions).slice(0, 20),
    complications: clean(profile?.previousComplications).slice(0, 20),
    ...(profile?.clinicalInstructions ? { clinicalInstructions: String(profile.clinicalInstructions).slice(0, 500) } : {}),
    recentSymptoms,
    recentMoods,
    recentReadings,
    upcomingCheckups,
  };
}

export const fetchExercisePlan = (context) => api.exercisePlan(context);
