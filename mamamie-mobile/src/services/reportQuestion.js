// Builds the question the Vault's "Explain" sends to Ask.

// The AI function accepts at most 4,000 characters per message; this leaves room for the wording.
export const MAX_REPORT_CHARS = 3000;

// `details` is what the user confirmed in the sheet; `readText` is what was read from the photo.
// `screenText` holds only the lines the user wrote: a report's own wording ("no bleeding") is not
// someone describing a symptom, but anything she typed must still pass the emergency check.
export function buildReportQuestion({ title, details = '', readText = '' }) {
  const body = details.trim().slice(0, MAX_REPORT_CHARS);
  const name = String(title || 'Medical report').slice(0, 120);
  const fromReport = new Set(readText.split('\n').map((l) => l.trim()));
  const typed = body.split('\n').filter((l) => !fromReport.has(l.trim())).join('\n');
  const text = body
    ? `Please explain my report “${name}” in plain language, and what to ask my doctor about it. This is what it says:\n\n${body}`
    : `I have a report called “${name}”, but its contents are not included here. What does this kind of report usually show, and what should I ask my doctor about it?`;
  return { text, screenText: typed };
}
