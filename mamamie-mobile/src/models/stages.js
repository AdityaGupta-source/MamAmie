// What each journey stage shows. Every screen reads from here, so the app changes with the stage
// the user chose: planning, pregnant, postpartum, or after a loss.

export const STAGE_KEYS = ['planning', 'pregnant', 'postpartum', 'loss'];

export function stageOf(profile) {
  return STAGE_KEYS.includes(profile?.stage) ? profile.stage : 'planning';
}

// Baby milestones, size comparisons and kick prompts stay hidden after a loss, and whenever the
// user turns on the Trigger Shield (for example in a pregnancy after a loss).
export function isShielded(profile) {
  return stageOf(profile) === 'loss' || !!profile?.triggerShield;
}

// Kick counting is advised from week 28, and contraction timing matters from mid-pregnancy.
// Without dates we can't tell, so both stay available.
export const KICKS_FROM_WEEK = 28;
export const CONTRACTIONS_FROM_WEEK = 20;
export function pregnancyTools(profile, preg) {
  if (stageOf(profile) !== 'pregnant' || isShielded(profile)) return { kicks: false, contractions: false };
  if (!preg) return { kicks: true, contractions: true };
  return { kicks: preg.week >= KICKS_FROM_WEEK, contractions: preg.week >= CONTRACTIONS_FROM_WEEK };
}

// Track tabs per stage (keys of TrackScreen's MODES).
export const TRACK_MODES = {
  planning: ['overview', 'cycle', 'vitals', 'nutrition', 'exercise'],
  pregnant: ['overview', 'vitals', 'kicks', 'nutrition', 'exercise', 'contractions'],
  postpartum: ['overview', 'vitals', 'nutrition', 'exercise'],
  loss: ['overview', 'vitals', 'nutrition'],
};

// Cards on Track's Overview tab per stage.
export const OVERVIEW_SECTIONS = {
  planning: ['cycle', 'quick'],
  pregnant: ['kicks', 'bp', 'sleep', 'quick'],
  postpartum: ['bp', 'sleep', 'quick'],
  loss: ['quick'],
};

// Quick log actions per stage (keys of QuickActionsSheet's ACTIONS).
export const QUICK_ACTIONS = {
  planning: ['water', 'food', 'period', 'symptom', 'dose', 'journal', 'voice', 'weight'],
  pregnant: ['water', 'food', 'kicks', 'contraction', 'symptom', 'dose', 'journal', 'voice', 'weight'],
  postpartum: ['water', 'food', 'feed', 'symptom', 'dose', 'journal', 'voice', 'weight'],
  loss: ['water', 'food', 'checkin', 'symptom', 'dose', 'journal', 'voice', 'weight'],
};

// Default daily checkpoints per stage (ids in models/journal CHECKPOINTS).
export const DEFAULT_HABITS = {
  planning: ['folic_acid', 'water_2l', 'move_30', 'sleep_well'],
  pregnant: ['water_goal', 'steps_goal', 'prenatal_vitamin', 'sunlight_vit_d'],
  postpartum: ['water_feeding', 'rest_when_baby_sleeps', 'kegels', 'gentle_walk'],
  loss: ['water_2l', 'rest_gently', 'nourishing_meal', 'reach_out'],
};

// Words that change with the stage.
export const STAGE_COPY = {
  planning: {
    circleTitle: 'Preparing',
    toolsTitle: 'Your preparation tools',
    hydrationNote: 'Good hydration supports energy, digestion and a healthy cycle.',
    affirmation: '“Preparing is an act of love. Small, steady habits today build a strong foundation.”',
    article: { tag: '3-min read • Preconception', title: 'Folic acid: why starting early matters', sub: 'It protects a baby’s spine before most people know they’re pregnant.' },
  },
  pregnant: {
    circleTitle: 'Birth prep',
    toolsTitle: 'Active Telemetry',
    hydrationNote: 'Hydration sustains amniotic fluid levels.',
    affirmation: '“Your body is doing miraculous, invisible work today. Rest is not an indulgence; rest is productive labor.”',
    article: { tag: '2-min read • Pregnancy', title: 'Managing Round Ligament Pain Safely', sub: 'Physiotherapist-approved gentle posture adjustments.' },
  },
  postpartum: {
    circleTitle: 'Recovery & baby',
    toolsTitle: 'You and your baby',
    hydrationNote: 'Feeding and healing both need extra fluids. Drink to thirst.',
    affirmation: '“You are learning each other. There is no perfect way, only your way, one day at a time.”',
    article: { tag: '3-min read • Fourth trimester', title: 'Sleep when you can, not when you should', sub: 'Gentle ways to protect rest during night feeds.' },
  },
  loss: {
    circleTitle: 'Support',
    toolsTitle: 'Gentle tools',
    hydrationNote: 'Water and warm meals help your body recover.',
    affirmation: '“There is no right way to grieve and no timeline to follow. Be as gentle with yourself as you would be with a friend.”',
    article: { tag: '3-min read • Recovery', title: 'Your body after a pregnancy loss', sub: 'What is usual, and when to call your doctor.' },
  },
};
