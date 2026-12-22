import { MAX_REPORT_CHARS, buildReportQuestion } from '../reportQuestion';
import { emergencyMessageFor } from '../safetyScreening';

test('includes the confirmed report text', () => {
  expect(buildReportQuestion({ title: 'CBC', details: 'Hb 10.8' }).text).toContain('Hb 10.8');
});

test('says so when the contents are not included', () => {
  expect(buildReportQuestion({ title: 'CBC' }).text).toContain('not included');
});

test('stays within the AI message limit', () => {
  expect(buildReportQuestion({ title: 'x'.repeat(500), details: 'y'.repeat(9000) }).text.length).toBeLessThan(MAX_REPORT_CHARS + 500);
});

test('screens what the user typed, not what the report says', () => {
  const readText = 'Patient says: I have bleeding';
  expect(emergencyMessageFor(buildReportQuestion({ title: 'Notes', details: readText, readText }).screenText)).toBeNull();
  expect(emergencyMessageFor(buildReportQuestion({ title: 'Notes', details: `${readText}\nI am bleeding heavily`, readText }).screenText)).not.toBeNull();
});
