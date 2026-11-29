// Ported 1:1 from MamAmie IOS/backend/app/services/vaccination_scheduler.py
import { addDays } from './dayKey';

export const STANDARD_INDIAN_UIP_SCHEDULE = [
  { id: 'uip-bcg', name: 'BCG (Tuberculosis)', weeks: 0, notes: 'Administered at birth or as early as possible within the first year.' },
  { id: 'uip-hepb-0', name: 'Hepatitis B (Birth Dose)', weeks: 0, notes: 'Must be administered within 24 hours of birth.' },
  { id: 'uip-opv-0', name: 'OPV 0 (Oral Polio)', weeks: 0, notes: 'Administered at birth or within the first 15 days.' },
  { id: 'uip-penta-1', name: 'Pentavalent 1 (DTP-HepB-Hib)', weeks: 6, notes: 'Protects against Diphtheria, Pertussis, Tetanus, Hep B, and Hib pneumonia/meningitis.' },
  { id: 'uip-rota-1', name: 'Rotavirus 1', weeks: 6, notes: 'Protects against severe rotavirus diarrhea.' },
  { id: 'uip-fipv-pcv-1', name: 'fIPV 1 & PCV 1', weeks: 6, notes: 'Fractional Inactivated Polio & Pneumococcal Conjugate Vaccine.' },
  { id: 'uip-penta-2', name: 'Pentavalent 2', weeks: 10, notes: 'Second dose of combination vaccine.' },
  { id: 'uip-rota-opv-2', name: 'Rotavirus 2 & OPV 1', weeks: 10, notes: 'Oral rotavirus and polio boosters.' },
  { id: 'uip-penta-3', name: 'Pentavalent 3', weeks: 14, notes: 'Third dose of combination vaccine.' },
  { id: 'uip-rota-pcv-2', name: 'Rotavirus 3 & PCV 2', weeks: 14, notes: 'Third oral rotavirus and second PCV dose.' },
  { id: 'uip-mr-1', name: 'MR 1 (Measles & Rubella)', weeks: 36, notes: 'Administered between 9 to 12 months with Vitamin A 1st dose.' },
  { id: 'uip-pcv-booster', name: 'PCV Booster', weeks: 36, notes: 'Pneumococcal booster administered at 9 completed months.' },
];

export function generateUipSchedule(birthDayKey) {
  if (!birthDayKey) return [];
  return STANDARD_INDIAN_UIP_SCHEDULE.map((item) => ({
    id: item.id,
    vaccineName: item.name,
    dueAgeWeeks: item.weeks,
    dueDayKey: addDays(birthDayKey, item.weeks * 7),
    notes: item.notes,
  }));
}
