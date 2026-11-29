import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { callLLM, parseJsonReply } from '../lib/llm.js';
import { config } from '../config.js';

// Personalised movement plan. The app sends a short summary of the user's own data (stage, week,
// recent readings and symptoms, upcoming checkups); nothing is stored or logged here.
// Safety is decided by fixed rules first. The model only writes the plan inside those limits, and the
// server never lets it relax them.

const reading = z.object({
  kind: z.enum(['bp', 'heartRate', 'bloodSugar', 'hemoglobin', 'weight']),
  systolic: z.number().optional(),
  diastolic: z.number().optional(),
  value: z.number().optional(),
  daysAgo: z.number().int().min(0).max(60).optional(),
});

export const exerciseBody = z.object({
  stage: z.enum(['planning', 'pregnant', 'postpartum']),
  gestationalWeek: z.number().int().min(0).max(42).nullish(),
  trimester: z.number().int().min(1).max(3).nullish(),
  postpartumWeek: z.number().int().min(0).max(104).nullish(),
  deliveryType: z.enum(['vaginal', 'cSection', 'unknown']).optional(),
  multiplePregnancyType: z.enum(['single', 'twins', 'multiples', 'unsure']).nullish(),
  conditions: z.array(z.string().max(100)).max(20).default([]),
  complications: z.array(z.string().max(100)).max(20).default([]),
  clinicalInstructions: z.string().max(500).optional(),
  recentSymptoms: z.array(z.string().max(100)).max(30).default([]),
  recentMoods: z.array(z.string().max(40)).max(14).default([]),
  recentReadings: z.array(reading).max(30).default([]),
  upcomingCheckups: z
    .array(z.object({ title: z.string().max(120), inDays: z.number().int().min(-30).max(365) }))
    .max(10)
    .default([]),
  activityLevel: z.enum(['low', 'moderate', 'active']).optional(),
  // 7-day averages from a smartwatch via Health Connect, when connected.
  wearable: z
    .object({
      avgDailySteps: z.number().int().min(0).max(100_000).optional(),
      avgSleepHours: z.number().min(0).max(24).optional(),
      restingHr: z.number().int().min(30).max(220).optional(),
    })
    .optional(),
});
export type ExerciseInput = z.infer<typeof exerciseBody>;

type Status = 'ok' | 'caution' | 'pause';

export interface Session {
  name: string;
  minutes: number;
  intensity: 'very light' | 'light' | 'moderate';
  how: string;
  why: string;
}

const WARNING_SIGNS = [
  'Vaginal bleeding or fluid leaking',
  'Dizziness, fainting or a severe headache',
  'Chest pain or breathlessness before you start',
  'Painful, regular contractions',
  'Calf pain or swelling',
  'Baby moving less than usual',
];

const DISCLAIMER =
  'General guidance, not a medical prescription. Check with your OB-GYN or midwife before starting or changing exercise, especially with any condition.';

const has = (list: string[], re: RegExp) => list.some((s) => re.test(s));

// Deterministic safety screen. Order matters: the strictest finding wins.
export function screen(input: ExerciseInput): { status: Status; reasons: string[] } {
  const reasons: string[] = [];
  let status: Status = 'ok';
  const pause = (r: string) => {
    status = 'pause';
    reasons.push(r);
  };
  const caution = (r: string) => {
    if (status === 'ok') status = 'caution';
    reasons.push(r);
  };

  const symptoms = input.recentSymptoms;
  if (has(symptoms, /bleed|spotting|fluid|leak/i)) pause('You logged bleeding or leaking fluid recently.');
  if (has(symptoms, /chest pain|faint|dizz|severe headache|vision|blurr/i)) pause('You logged dizziness, chest pain, a severe headache or vision changes.');
  if (has(symptoms, /calf|leg swelling/i)) pause('You logged calf pain or swelling.');
  if (has(symptoms, /contraction|cramp/i) && input.stage === 'pregnant') pause('You logged contractions or cramping.');
  if (has(symptoms, /reduced (fetal |baby )?movement|less movement|not moving/i)) pause('You logged reduced baby movement.');

  const bp = input.recentReadings.filter((r) => r.kind === 'bp' && r.systolic && r.diastolic && (r.daysAgo ?? 0) <= 14);
  if (bp.some((r) => (r.systolic ?? 0) >= 140 || (r.diastolic ?? 0) >= 90)) pause('A recent blood pressure reading was 140/90 or higher.');
  const hb = input.recentReadings.find((r) => r.kind === 'hemoglobin' && r.value != null);
  if (hb?.value != null && hb.value < 8) pause('Your latest haemoglobin is very low.');
  else if (hb?.value != null && hb.value < 10.5) caution('Your latest haemoglobin is low, so keep effort light.');

  // Current conditions and clinician instructions describe this pregnancy; complications are from past
  // ones. A past complication raises risk but is not by itself a reason to stop moving.
  const medical = [...input.conditions, input.clinicalInstructions ?? ''];
  if (has(medical, /pre-?eclampsia|placenta previa|praevia|cervical (insufficiency|cerclage)|incompetent cervix|preterm labou?r|ruptured membranes/i))
    pause('You have a condition where exercise must be cleared by your doctor first.');
  if (has(input.complications, /pre-?eclampsia|preterm|high blood pressure|low birth weight/i))
    caution('A complication in a past pregnancy means starting gently and checking with your doctor.');
  if (has(medical, /bed ?rest|no exercise|avoid exercise|pelvic rest/i)) pause('Your care team asked you to rest or avoid exercise.');
  if (has(medical, /heart|cardiac|restrictive lung/i)) pause('Heart or lung conditions need a doctor-approved plan.');
  if (has(medical, /gestational diabetes|type 1|type 2|diabetes/i)) caution('With diabetes, gentle walks after meals can help, but agree targets with your doctor.');
  if (has(medical, /high blood pressure|hypertension/i)) caution('With high blood pressure, keep to light effort and stop if you feel unwell.');
  if (has(medical, /thyroid/i)) caution('With a thyroid condition, build up slowly.');

  if (input.multiplePregnancyType === 'twins' || input.multiplePregnancyType === 'multiples')
    caution('Carrying more than one baby means gentler, shorter sessions.');
  if (input.stage === 'postpartum' && (input.postpartumWeek ?? 0) < 6)
    caution('In the first 6 weeks after birth, stick to walking, breathing and pelvic-floor work until your check-up.');
  if (input.stage === 'postpartum' && input.deliveryType === 'cSection' && (input.postpartumWeek ?? 0) < 8)
    caution('After a C-section, avoid tummy exercises and lifting until your doctor clears you.');
  if ((input.wearable?.restingHr ?? 0) >= 110) caution('Your watch shows a high resting heart rate. Keep effort light and mention it to your doctor.');
  if (input.stage === 'pregnant' && (input.gestationalWeek ?? 0) >= 37) caution('At full term, keep sessions short and stay close to home.');

  return { status, reasons };
}

function checkupNote(input: ExerciseInput): string | null {
  const next = [...input.upcomingCheckups].filter((c) => c.inDays >= 0).sort((a, b) => a.inDays - b.inDays)[0];
  if (!next) return null;
  const when = next.inDays === 0 ? 'today' : next.inDays === 1 ? 'tomorrow' : `in ${next.inDays} days`;
  return `Your ${next.title} is ${when}. Ask your doctor whether this plan suits you, and mention any symptoms.`;
}

// Used when no AI key is set or the model fails: a conservative plan by stage and week.
export function fallbackSessions(input: ExerciseInput, status: Status): Session[] {
  const gentle = status === 'caution';
  const walkMin = gentle ? 15 : 25;
  const walk: Session = {
    name: 'Brisk walk',
    minutes: walkMin,
    intensity: gentle ? 'light' : 'moderate',
    how: 'Walk at a pace where you can still talk in full sentences. Flat ground, supportive shoes.',
    why: 'Steady walking supports heart health, blood sugar and sleep.',
  };
  const pelvic: Session = {
    name: 'Pelvic-floor squeezes',
    minutes: 5,
    intensity: 'very light',
    how: 'Squeeze and lift as if stopping wee, hold 5 seconds, relax 5 seconds. 10 times, 3 times a day.',
    why: 'Supports bladder control in pregnancy and recovery after birth.',
  };
  const breathing: Session = {
    name: 'Deep belly breathing',
    minutes: 5,
    intensity: 'very light',
    how: 'Sit tall, breathe in through the nose for 4, let the belly widen, breathe out slowly for 6.',
    why: 'Calms the body and helps with breathlessness and stress.',
  };

  if (input.stage === 'postpartum' && (input.postpartumWeek ?? 0) < 6) {
    return [{ ...walk, name: 'Easy walk', minutes: 10, intensity: 'very light' }, pelvic, breathing];
  }
  if (input.stage === 'pregnant' && (input.trimester ?? 1) === 3) {
    return [
      walk,
      {
        name: 'Cat–cow stretch',
        minutes: 5,
        intensity: 'very light',
        how: 'On hands and knees, gently round then lengthen your back with your breath. Skip lying flat on your back.',
        why: 'Eases lower-back ache as your bump grows.',
      },
      pelvic,
      breathing,
    ];
  }
  return [
    walk,
    {
      name: gentle ? 'Seated arm and ankle circles' : 'Prenatal yoga or stretching',
      minutes: gentle ? 10 : 20,
      intensity: 'light',
      how: gentle
        ? 'Sit on a sturdy chair. Slow arm circles and ankle rolls, 10 each way.'
        : 'Follow a prenatal class. Avoid deep twists, hot rooms and lying flat on your back after week 16.',
      why: 'Keeps you flexible and helps posture and circulation.',
    },
    pelvic,
  ];
}

const INTENSITIES = ['very light', 'light', 'moderate'] as const;

// Accept only well-formed sessions, cap their length and effort to what the safety level allows.
function sanitize(raw: unknown, status: Status): Session[] | null {
  if (!Array.isArray(raw)) return null;
  const maxMin = status === 'caution' ? 20 : 40;
  const out: Session[] = [];
  for (const r of raw.slice(0, 5)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    if (typeof o.name !== 'string' || typeof o.how !== 'string') continue;
    let intensity = INTENSITIES.includes(o.intensity as (typeof INTENSITIES)[number])
      ? (o.intensity as Session['intensity'])
      : 'light';
    if (status === 'caution' && intensity === 'moderate') intensity = 'light';
    const minutes = Math.min(maxMin, Math.max(3, Math.round(Number(o.minutes) || 10)));
    out.push({
      name: o.name.slice(0, 60),
      minutes,
      intensity,
      how: o.how.slice(0, 300),
      why: typeof o.why === 'string' ? o.why.slice(0, 200) : '',
    });
  }
  return out.length ? out : null;
}

function describe(input: ExerciseInput): string {
  const lines: string[] = [`Stage: ${input.stage}`];
  if (input.gestationalWeek != null) lines.push(`Pregnancy week: ${input.gestationalWeek} (trimester ${input.trimester ?? '?'})`);
  if (input.postpartumWeek != null) lines.push(`Weeks since birth: ${input.postpartumWeek}`);
  if (input.deliveryType) lines.push(`Delivery: ${input.deliveryType}`);
  if (input.multiplePregnancyType) lines.push(`Babies: ${input.multiplePregnancyType}`);
  if (input.conditions.length) lines.push(`Conditions: ${input.conditions.join(', ')}`);
  if (input.complications.length) lines.push(`Past complications: ${input.complications.join(', ')}`);
  if (input.clinicalInstructions) lines.push(`Clinician instructions: ${input.clinicalInstructions}`);
  if (input.recentSymptoms.length) lines.push(`Symptoms in the last 7 days: ${input.recentSymptoms.join(', ')}`);
  if (input.recentMoods.length) lines.push(`Recent moods: ${input.recentMoods.join(', ')}`);
  const r = input.recentReadings
    .map((x) => (x.kind === 'bp' ? `BP ${x.systolic}/${x.diastolic}` : `${x.kind} ${x.value}`) + (x.daysAgo != null ? ` (${x.daysAgo}d ago)` : ''))
    .join('; ');
  if (r) lines.push(`Recent readings: ${r}`);
  if (input.upcomingCheckups.length)
    lines.push(`Upcoming checkups: ${input.upcomingCheckups.map((c) => `${c.title} in ${c.inDays} days`).join('; ')}`);
  if (input.activityLevel) lines.push(`Usual activity: ${input.activityLevel}`);
  const w = input.wearable;
  if (w?.avgDailySteps != null) lines.push(`Smartwatch, last 7 days: about ${w.avgDailySteps} steps a day`);
  if (w?.avgSleepHours != null) lines.push(`Smartwatch sleep: about ${w.avgSleepHours} hours a night`);
  if (w?.restingHr != null) lines.push(`Smartwatch resting heart rate: about ${w.restingHr} bpm`);
  return lines.join('\n');
}

export async function buildPlan(input: ExerciseInput) {
  const { status, reasons } = screen(input);
  const base = {
    status,
    reasons,
    warningSigns: WARNING_SIGNS,
    checkupNote: checkupNote(input),
    disclaimer: DISCLAIMER,
  };

  if (status === 'pause') {
    return {
      ...base,
      source: 'rules' as const,
      headline: 'Rest from exercise for now and talk to your doctor or midwife.',
      weeklyGoal: null,
      sessions: [] as Session[],
      tips: ['Gentle stretching and breathing are fine if they feel comfortable.', 'Call your care team or 112 if a symptom is severe or getting worse.'],
    };
  }

  const system = [
    'You are MamAmie, a cautious prenatal and postpartum exercise coach following ACOG guidance.',
    'Write a simple plan for today and a weekly goal for the user described below. Plain, warm language.',
    `Safety level decided by the app: ${status.toUpperCase()}. ${status === 'caution' ? 'Only very light or light effort, sessions of 20 minutes or less.' : 'Up to moderate effort (can talk, not sing), sessions of 40 minutes or less.'}`,
    'Never include: lying flat on the back after week 16, contact or fall-risk sports, hot yoga, heavy lifting, breath-holding, deep twists, high-impact jumping, or tummy crunches in pregnancy or soon after a C-section.',
    'Build up gradually from her current step count (do not jump far above it); suggest gentler sessions after short sleep.',
    'Tailor to the week, symptoms, readings and checkups. Mention a reading or symptom only if it changes the advice.',
    'Return JSON only: {"headline": string, "weeklyGoal": string, "sessions": [{"name": string, "minutes": number, "intensity": "very light"|"light"|"moderate", "how": string, "why": string}], "tips": string[]}. 3 to 4 sessions, at most 3 tips.',
  ].join('\n');

  const result = await callLLM({
    systemInstruction: system,
    contents: [{ role: 'user', parts: [{ text: describe(input) }] }],
    json: true,
    temperature: 0.3,
  });
  const parsed = result ? parseJsonReply<Record<string, unknown>>(result.text) : null;
  const sessions = parsed ? sanitize(parsed.sessions, status) : null;

  if (parsed && sessions) {
    return {
      ...base,
      source: 'ai' as const,
      provider: result!.provider,
      headline: typeof parsed.headline === 'string' ? parsed.headline.slice(0, 160) : 'Your movement plan for today',
      weeklyGoal: typeof parsed.weeklyGoal === 'string' ? parsed.weeklyGoal.slice(0, 200) : null,
      sessions,
      tips: Array.isArray(parsed.tips) ? parsed.tips.filter((t): t is string => typeof t === 'string').slice(0, 3).map((t) => t.slice(0, 200)) : [],
    };
  }

  return {
    ...base,
    source: 'rules' as const,
    headline: status === 'caution' ? 'Gentle movement today, at an easy pace.' : 'A balanced, gentle plan for today.',
    weeklyGoal: status === 'caution' ? 'Aim for short, light sessions on most days, as your doctor agrees.' : 'Build up to about 150 minutes of moderate activity across the week.',
    sessions: fallbackSessions(input, status),
    tips: ['Drink water before and after.', 'Stop and rest if anything hurts or feels wrong.'],
  };
}

export const exerciseRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/ai/exercise-plan',
    { config: { rateLimit: { max: config.NODE_ENV === 'test' ? 1000 : 10, timeWindow: '1 minute' } } },
    async (req) => buildPlan(exerciseBody.parse(req.body))
  );
};
