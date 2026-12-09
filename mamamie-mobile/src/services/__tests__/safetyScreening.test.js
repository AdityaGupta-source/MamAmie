import { emergencyMessageFor, EMERGENCY_SCREEN_MESSAGE } from '../safetyScreening';

// The on-device screen must catch reported red flags before any AI call, and stay quiet for
// questions, hypotheticals and denials.
describe('emergencyMessageFor', () => {
  test.each([
    'I am bleeding and my stomach hurts',
    "I can't breathe properly",
    'I have chest pain since morning',
    "My baby hasn't moved since yesterday",
    'I have a severe headache and blurred vision',
    'I feel suicidal',
    "I've been bleeding since this morning",
    'Help, I am having a seizure',
  ])('flags a reported emergency: %s', (text) => {
    expect(emergencyMessageFor(text)).toBe(EMERGENCY_SCREEN_MESSAGE);
  });

  test.each([
    'What if I have bleeding?',
    'I have a question about spotting in early pregnancy',
    "I don't have any bleeding",
    'How much water should I drink?',
    'Can you help me plan meals with more iron?',
    '',
  ])('stays quiet for: %s', (text) => {
    expect(emergencyMessageFor(text)).toBeNull();
  });

  test('a denial in one clause does not hide an emergency in another', () => {
    expect(emergencyMessageFor('I have no fever but I am bleeding heavily')).toBe(EMERGENCY_SCREEN_MESSAGE);
  });
});
