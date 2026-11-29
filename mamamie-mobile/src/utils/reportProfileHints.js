// Turns text read from a medical report into suggested onboarding answers. Nothing is applied
// automatically: the user reviews each suggestion first, because OCR and keyword matching can be wrong.
import { parseMedicalOcrText } from './medicalOcrParser';

// [chip, pattern] — chips must match the option lists in models/onboarding.js exactly.
const CONDITIONS = [
  ['Gestational diabetes', /gestational\s+diabetes|\bGDM\b/i],
  ['Type 1 / 2 diabetes', /type\s*(?:1|2|i|ii)\s+diabetes|diabetes\s+mellitus/i],
  ['Thyroid condition', /hypo\s*thyroid|hyper\s*thyroid|thyroid\s+(?:disorder|disease)/i],
  ['Asthma', /asthma/i],
  ['High blood pressure', /hypertension|\bPIH\b/i],
  ['PCOS', /\bPCOS\b|\bPCOD\b|polycystic\s+ovar/i],
  ['Autoimmune condition', /autoimmune|lupus|\bSLE\b|antiphospholipid/i],
];

const COMPLICATIONS = [
  ['Pre-eclampsia', /pre[\s-]?eclampsia/i],
  ['Preterm birth (< 37 weeks)', /preterm\s+(?:birth|delivery|labou?r)/i],
  ['C-section delivery', /c[\s-]?section|caesarean|cesarean|\bLSCS\b/i],
  ['Low birth weight', /low\s+birth\s+weight|\bLBW\b/i],
];

// Only looked for on lines that talk about allergies.
const ALLERGIES = [
  ['Penicillin / Antibiotics', /penicillin|amoxicillin|antibiotic/i],
  ['Peanuts & Tree nuts', /peanut|tree\s*nut|cashew|almond/i],
  ['Lactose / Dairy', /lactose|dairy|milk/i],
  ['Gluten', /gluten|wheat/i],
  ['Latex', /latex/i],
  ['Sulfa drugs', /sulfa|sulpha|sulfonamide/i],
  ['Iodine', /iodine/i],
];

const MEDICATIONS = [
  ['Folic acid', /folic\s+acid|folate/i],
  ['Iron supplement', /\biron\b|ferrous|\bIFA\b/i],
  ['Calcium / Vitamin D', /calcium|vitamin\s*d\b|cholecalciferol/i],
  ['Prenatal multivitamin', /multivitamin|prenatal\s+vitamin/i],
];

// "No history of asthma", "GDM: negative" and similar should not count as a finding.
const NEGATION = /\b(?:no|not|nil|none|negative|denies|absent|ruled\s+out|r\/o)\b/i;

function findIn(lines, table) {
  const found = [];
  for (const [chip, re] of table) {
    const hit = lines.some((line) => {
      const m = line.match(re);
      if (!m) return false;
      const before = line.slice(0, m.index);
      const after = line.slice(m.index + m[0].length, m.index + m[0].length + 20);
      return !NEGATION.test(before) && !/^\s*[:-]?\s*(?:negative|nil|absent|no\b)/i.test(after);
    });
    if (hit) found.push(chip);
  }
  return found;
}

function babies(text) {
  if (/triplet|quadruplet/i.test(text)) return 'multiples';
  if (/\btwins?\b|dichorionic|monochorionic|\bDCDA\b|\bMCDA\b|\bMCMA\b/i.test(text)) return 'twins';
  if (/singleton|single\s+(?:live\s+)?(?:intra[\s-]?uterine\s+)?(?:fetus|foetus|gestation|pregnancy)/i.test(text)) return 'single';
  return null;
}

export function extractProfileHints(rawText) {
  const text = (rawText || '').replace(/\r/g, '\n');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const allergyLines = lines.filter((l) => /allerg/i.test(l));
  const vitals = parseMedicalOcrText(text);

  const readings = [];
  if (vitals.systolic && vitals.diastolic) readings.push(`BP ${vitals.systolic}/${vitals.diastolic}`);
  if (vitals.heartRate) readings.push(`Pulse ${vitals.heartRate}`);
  if (vitals.bloodSugar) readings.push(`Glucose ${vitals.bloodSugar} mg/dL`);
  if (vitals.hemoglobin) readings.push(`Hb ${vitals.hemoglobin} g/dL`);

  return {
    medicalConditions: findIn(lines, CONDITIONS),
    previousComplications: findIn(lines, COMPLICATIONS),
    allergies: findIn(allergyLines, ALLERGIES),
    medicationsAndSupplements: findIn(lines, MEDICATIONS),
    multiplePregnancyType: babies(text),
    readings,
  };
}

export function hasHints(h) {
  return !!(h && (h.medicalConditions.length || h.previousComplications.length || h.allergies.length || h.medicationsAndSupplements.length || h.multiplePregnancyType));
}

// Used when on-device OCR isn't available (Expo Go, web) so the flow can still be tried.
export const SAMPLE_ONBOARDING_REPORT = `CITY WOMEN'S HOSPITAL - ANTENATAL SUMMARY
USG: Single live intrauterine fetus, 22 weeks
Known case of hypothyroidism, on thyroxine
Previous delivery: LSCS (2022)
Drug allergy: Penicillin
Advised: Folic acid 5 mg, Iron (IFA) once daily, Calcium 500 mg
BP: 118/76 mmHg  Hb: 10.9 g/dL`;
