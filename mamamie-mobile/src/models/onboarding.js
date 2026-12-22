// Onboarding profile shape and option lists, ported from the iOS
// Models/Onboarding/OnboardingProfile.swift and Views/Onboarding/*.
// All dates are local day keys ("yyyy-MM-dd").

export const STAGES = [
  { key: 'planning', title: 'Planning a pregnancy', subtitle: 'Preparation, cycle awareness, and mindful wellness.', icon: 'auto-awesome', tone: 'secondary' },
  { key: 'pregnant', title: 'Currently pregnant', subtitle: 'A calm place to follow your pregnancy week by week.', icon: 'pregnant-woman', tone: 'primary' },
  { key: 'postpartum', title: 'Postpartum', subtitle: 'Gentle support for your recovery and newborn care.', icon: 'favorite', tone: 'tertiary' },
  { key: 'loss', title: 'After a loss', subtitle: 'Quiet support after a miscarriage or pregnancy loss.', icon: 'local-florist', tone: 'secondary' },
];

export const DATING_METHODS = [
  { key: 'dueDate', title: 'I know my due date', subtitle: 'Use the date provided by your healthcare professional.' },
  { key: 'lastPeriod', title: 'I know the first day of my last period', subtitle: 'We estimate a due date using the standard 280-day calculation.' },
  { key: 'notSet', title: "I'll add dates later", subtitle: 'You can still use MamAmie without pregnancy dates.' },
];

export const CARE_STATUSES = [
  { key: 'regularOBGYN', title: 'Yes, regular OB/GYN care' },
  { key: 'midwifeOrFamily', title: 'Yes, midwife or family doctor' },
  { key: 'lookingForCare', title: 'Currently looking for care' },
  { key: 'notReceivingCare', title: 'Not receiving care right now' },
  { key: 'unspecified', title: 'Prefer not to say' },
];

export const MULTIPLE_TYPES = [
  { key: 'single', title: 'One baby' },
  { key: 'twins', title: 'Twins' },
  { key: 'multiples', title: 'Triplets or more' },
  { key: 'unsure', title: 'Not sure yet' },
];

export const COMPLICATION_CHIPS = [
  'None', 'Gestational diabetes', 'Pre-eclampsia', 'Preterm birth (< 37 weeks)', 'C-section delivery',
  'High blood pressure', 'Low birth weight', 'Prefer not to say',
];

export const CONDITION_CHIPS = [
  'None', 'Gestational diabetes', 'Thyroid condition', 'Asthma', 'High blood pressure', 'PCOS',
  'Type 1 / 2 diabetes', 'Autoimmune condition',
];

export const ALLERGY_CHIPS = [
  'None', 'Penicillin / Antibiotics', 'Peanuts & Tree nuts', 'Lactose / Dairy', 'Gluten', 'Latex', 'Sulfa drugs', 'Iodine',
];

export const MEDICATION_CHIPS = [
  'Prenatal multivitamin', 'Folic acid', 'Iron supplement', 'Calcium / Vitamin D', 'Prescription medication', 'None',
];

export const DIETS = [
  { key: 'vegetarian', title: 'Vegetarian', subtitle: 'Plant-based with dairy, no meat or seafood.', icon: 'eco' },
  { key: 'vegan', title: 'Vegan', subtitle: '100% plant-based, no animal products.', icon: 'spa' },
  { key: 'eggetarian', title: 'Eggetarian', subtitle: 'Vegetarian with eggs included.', icon: 'egg' },
  { key: 'nonVegetarian', title: 'Non-vegetarian', subtitle: 'Includes poultry, meat, and seafood.', icon: 'restaurant' },
  { key: 'otherOrNone', title: 'No specific preference', subtitle: 'Flexible or custom eating.', icon: 'favorite-border' },
];

export const MEAL_TRACKING = [
  { key: 'both', title: 'Photo & manual' },
  { key: 'photo', title: 'Mostly photos' },
  { key: 'manual', title: 'Manual diary' },
  { key: 'skip', title: 'Decide later' },
];

export const TRYING_DURATIONS = [
  { key: 'notYet', title: 'Not yet' },
  { key: 'under6', title: 'Under 6 months' },
  { key: '6to12', title: '6–12 months' },
  { key: 'over12', title: 'Over a year' },
];

export const DELIVERY_TYPES = [
  { key: 'vaginal', title: 'Vaginal birth' },
  { key: 'assisted', title: 'Assisted (forceps / vacuum)' },
  { key: 'cSection', title: 'Caesarean (C-section)' },
  { key: 'unknown', title: 'Prefer not to say' },
];

export const FEEDING_METHODS = [
  { key: 'breast', title: 'Breastfeeding' },
  { key: 'bottle', title: 'Formula / bottle' },
  { key: 'both', title: 'Both' },
  { key: 'unsure', title: 'Still deciding' },
];

export const SUPPORT_NEEDS = [
  'Physical recovery tips', 'Emotional support', 'Understanding what happened', 'Planning for the future', 'Just a quiet space',
];

// Options that only make sense in some stages.
const STAGE_ONLY = {
  'Kick counts (Week 28+)': ['pregnant'],
  'Prenatal yoga & stretching': ['pregnant'],
  pregnancyUpdates: ['pregnant'],
};
export const forStage = (options, stage, keyOf = (o) => o) =>
  options.filter((o) => !STAGE_ONLY[keyOf(o)] || STAGE_ONLY[keyOf(o)].includes(stage));

export const LIFESTYLE_OPTIONS = [
  'Daily gentle walking (20–30 min)', 'Hydration goal (2.5L / day)', 'Pelvic floor & Kegels', 'Kick counts (Week 28+)',
  'Prenatal yoga & stretching', 'Mindful rest & breathing', 'Sleep monitoring',
];

export const DEVICE_OPTIONS = [
  'Smartwatch', 'Fitness tracker', 'Blood pressure monitor', 'Smart scale', 'None / phone only',
];

export const METRIC_OPTIONS = [
  'Heart rate', 'Blood oxygen (SpO2)', 'Blood pressure', 'Sleep stages', 'Activity & steps', 'Heart-rate variability (HRV)', 'Wrist temperature trends',
];

export const REMINDERS = [
  { key: 'pregnancyUpdates', title: 'Pregnancy updates', subtitle: 'A weekly nudge when a new week begins.', icon: 'notifications-active' },
  { key: 'appointments', title: 'Appointments', subtitle: 'The evening before and the morning of visits and tests.', icon: 'event' },
  { key: 'medications', title: 'Medicine & supplements', subtitle: 'Daily, at the time you set for each medicine you add.', icon: 'medication' },
  { key: 'dailyCheckIns', title: 'Daily check-ins', subtitle: 'Gentle hydration, rest, and mindful prompts.', icon: 'wb-sunny' },
  { key: 'weeklySummaries', title: 'Weekly summaries', subtitle: 'A Sunday nudge to look back at your week.', icon: 'insert-chart-outlined' },
];

export function emptyDraft() {
  return {
    // About you
    displayName: '',
    dateOfBirth: null,
    country: 'India',
    preferredLanguage: 'English',
    // Journey
    stage: null,
    datingMethod: 'dueDate',
    dueDate: null,
    lastPeriodDate: null,
    trackCycle: false,
    cycleLength: 28,
    childbirthDate: null,
    lossDate: null,
    // Stage details
    tryingDuration: null,
    takingFolicAcid: null,
    deliveryType: null,
    feedingMethod: null,
    supportNeeds: [],
    clinicalCareStatus: 'unspecified',
    // History
    isFirstPregnancy: null,
    totalPregnancies: null,
    previousBirths: null,
    multiplePregnancyType: 'single',
    previousComplications: [],
    previousComplicationsNotes: '',
    // Health
    medicalConditions: [],
    medicalConditionsNotes: '',
    allergies: [],
    allergiesNotes: '',
    medicationsAndSupplements: [],
    clinicalInstructions: '',
    // Nutrition & lifestyle
    dietaryPreference: null,
    dietaryRestrictionsNotes: '',
    mealTrackingPreference: 'both',
    lifestyleTrackingPriorities: [],
    // Connected health
    connectedDevices: [],
    measurementsOfInterest: [],
    // Reminders
    selectedReminders: ['appointments', 'medications'],
    // Admin
    privacyAcknowledgedAt: null,
    completedAt: null,
  };
}

// "None" is exclusive in multi-select chip groups.
export function toggleChip(list, value) {
  if (list.includes(value)) return list.filter((v) => v !== value);
  if (value === 'None' || value === 'None / phone only' || value === 'Prefer not to say') return [value];
  return [...list.filter((v) => v !== 'None' && v !== 'None / phone only' && v !== 'Prefer not to say'), value];
}
