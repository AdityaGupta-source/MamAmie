// Ported 1:1 from MamAmie IOS/MamAmie/Services/AssistantSafetyScreening.swift
// Small on-device early warning screen. Runs BEFORE any AI call.

const REPORTED_PHRASES = [
  'i have',
  'i am',
  "i'm",
  'i feel',
  'i noticed',
  'my headache',
  'my pain',
  'my bleeding',
  'my symptoms',
  'my baby',
  'experiencing',
  'right now',
  // Added: "I can't breathe" and pleas for help must be caught too.
  "i can't",
  'i cannot',
  "i've",
  'help',
];

const HYPOTHETICAL_PHRASES = [
  'if i have ',
  'if i had ',
  'if my ',
  'what if i have ',
  'what if i had ',
  'what if my ',
  'suppose i have ',
  'suppose my ',
  'hypothetically',
];

const BREATHING_TERMS = ["can't breathe", 'cannot breathe', 'difficulty breathing', 'trouble breathing', 'severe shortness of breath', 'gasping'];
const CHEST_TERMS = ['chest pain', 'chest tightness', 'pain in my chest'];
const BLEEDING_TERMS = ['vaginal bleeding', 'bleeding', 'bleedin', 'bleedng', 'heavy bleeding', 'spotting'];
const SEIZURE_TERMS = ['seizure', 'convulsion', 'having a fit', 'fainted', 'passed out', 'unconscious'];
const SEVERE_PAIN_TERMS = ['severe abdominal pain', 'severe belly pain', 'severe stomach pain', 'unbearable abdominal pain'];
const HEADACHE_TERMS = ['severe headache', 'sudden headache'];
const VISION_TERMS = ['blurred vision', 'blurry vision', 'seeing spots', 'flashing lights'];
const MOVEMENT_TERMS = [
  "baby hasn't moved",
  'baby has not moved',
  'baby is not moving',
  'not feeling baby move',
  'reduced fetal movement',
  'no fetal movement',
  'decreased fetal movement',
];
const SELF_HARM_TERMS = ['suicidal', 'kill myself', 'hurt myself', 'self-harm', 'harm my baby'];

const DENIAL_REGEX =
  /(?:i don't have|i do not have|i'm not|i am not|i haven't had|i have no|no|not having|not experiencing|without)(?:\s+(?:my|any|a|the|vaginal|heavy|severe|chest|abdominal|belly|stomach|fetal|blurred|blurry|vision|short|of|breath|pain|headache|bleeding|movement|having|experiencing)){0,5}\s*$/i;

function asserted(terms, clause) {
  for (const term of terms) {
    const idx = clause.indexOf(term);
    if (idx === -1) continue;
    const prefix = clause.slice(0, idx);
    if (!DENIAL_REGEX.test(prefix)) return true;
  }
  return false;
}

export const EMERGENCY_SCREEN_MESSAGE =
  'A symptom you described may need urgent assessment. Don’t wait for an app response. Contact your maternity team or go to the nearest emergency department now. If you are in India, call 112; elsewhere contact local emergency services. Ask someone you trust to stay with you if possible. This on-device warning screen is not a complete or clinically reviewed protocol.';

export function emergencyMessageFor(input) {
  const text = (input || '').toLowerCase();
  const reported = REPORTED_PHRASES.some((p) => text.includes(p));
  const questionOnly = text.startsWith('i have a question') || text.startsWith('i have question');
  const hypothetical = HYPOTHETICAL_PHRASES.some((p) => text.includes(p));

  if (!reported || questionOnly || hypothetical) return null;

  const clauses = text
    .replace(/however/g, 'but')
    .split(/[.,;!?\n]/)
    .flatMap((part) => part.split(' but '));

  const hasEmergency = clauses.some(
    (clause) =>
      asserted(BREATHING_TERMS, clause) ||
      asserted(CHEST_TERMS, clause) ||
      asserted(BLEEDING_TERMS, clause) ||
      asserted(SEIZURE_TERMS, clause) ||
      asserted(SEVERE_PAIN_TERMS, clause) ||
      asserted(MOVEMENT_TERMS, clause) ||
      asserted(SELF_HARM_TERMS, clause) ||
      (asserted(HEADACHE_TERMS, clause) && asserted(VISION_TERMS, clause))
  );

  return hasEmergency ? EMERGENCY_SCREEN_MESSAGE : null;
}
