// India's Universal Immunization Programme (UIP) schedule up to 6 years, from the National Health
// Mission's National Immunization Schedule. Fixed rules, never AI. Needs a doctor's review before launch.
import { addDays, addMonths, fromDayKey } from './dayKey';

// `weeks` or `months` is the earliest age the dose is due. Ids are saved when a dose is ticked: don't reuse them.
export const STANDARD_INDIAN_UIP_SCHEDULE = [
  { id: 'uip-bcg', name: 'BCG (Tuberculosis)', weeks: 0, notes: 'At birth, or as early as possible in the first year.' },
  { id: 'uip-hepb-0', name: 'Hepatitis B (Birth Dose)', weeks: 0, notes: 'Within 24 hours of birth.' },
  { id: 'uip-opv-0', name: 'OPV 0 (Oral Polio)', weeks: 0, notes: 'At birth or within the first 15 days.' },
  { id: 'uip-penta-1', name: 'Pentavalent 1 (DTP-HepB-Hib)', weeks: 6, notes: 'Protects against diphtheria, whooping cough, tetanus, hepatitis B and Hib.' },
  { id: 'uip-rota-1', name: 'Rotavirus 1 & OPV 1', weeks: 6, notes: 'Oral drops against severe diarrhoea and polio.' },
  { id: 'uip-fipv-pcv-1', name: 'fIPV 1 & PCV 1', weeks: 6, notes: 'Injected polio and pneumococcal vaccines.' },
  { id: 'uip-penta-2', name: 'Pentavalent 2', weeks: 10, notes: 'Second dose of the combination vaccine.' },
  { id: 'uip-rota-opv-2', name: 'Rotavirus 2 & OPV 2', weeks: 10, notes: 'Second oral doses.' },
  { id: 'uip-penta-3', name: 'Pentavalent 3', weeks: 14, notes: 'Third dose of the combination vaccine.' },
  { id: 'uip-rota-opv-3', name: 'Rotavirus 3 & OPV 3', weeks: 14, notes: 'Third oral doses.' },
  { id: 'uip-fipv-pcv-2', name: 'fIPV 2 & PCV 2', weeks: 14, notes: 'Second injected polio and pneumococcal doses.' },
  { id: 'uip-mr-1', name: 'MR 1 (Measles & Rubella)', months: 9, notes: 'Between 9 and 12 months, with the first vitamin A dose. Some states also give fIPV 3 now.' },
  { id: 'uip-pcv-booster', name: 'PCV Booster', months: 9, notes: 'Between 9 and 12 months.' },
  { id: 'uip-je-1', name: 'JE 1 (only in some districts)', months: 9, notes: 'Japanese encephalitis, only where it is common. Ask your clinic.' },
  { id: 'uip-mr-2', name: 'MR 2 (Measles & Rubella)', months: 16, notes: 'Between 16 and 24 months.' },
  { id: 'uip-dpt-opv-booster', name: 'DPT Booster 1 & OPV Booster', months: 16, notes: 'Between 16 and 24 months. Vitamin A continues every 6 months up to age 5.' },
  { id: 'uip-je-2', name: 'JE 2 (only in some districts)', months: 16, notes: 'Between 16 and 24 months, only where Japanese encephalitis is common.' },
  { id: 'uip-dpt-booster-2', name: 'DPT Booster 2', months: 60, notes: 'Between 5 and 6 years.' },
];

function ageLabel({ weeks, months }) {
  if (months) return months >= 24 ? `${months / 12} years` : `${months} months`;
  return weeks ? `${weeks} weeks` : 'At birth';
}

export function generateUipSchedule(birthDayKey) {
  if (!fromDayKey(birthDayKey)) return [];
  return STANDARD_INDIAN_UIP_SCHEDULE.map((item) => ({
    id: item.id,
    vaccineName: item.name,
    ageLabel: ageLabel(item),
    dueDayKey: item.months ? addMonths(birthDayKey, item.months) : addDays(birthDayKey, item.weeks * 7),
    notes: item.notes,
  }));
}
