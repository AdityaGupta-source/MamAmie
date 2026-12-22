// Voice journal notes in the browser: same API as voiceNotes.js, stored in IndexedDB.
// As on the phone, recordings are never transcribed or uploaded.
import { putBlob, getBlob, deleteBlob, listKeys } from './blobStore';
import { newId } from './ids';

const PREFIX = 'voice/';
const urls = new Map(); // fileName -> object URL, so voiceNoteUri can stay synchronous

export const MAX_VOICE_NOTE_MS = 10 * 60 * 1000;

function remember(fileName, blob) {
  urls.set(fileName, URL.createObjectURL(blob));
}

function forget(fileName) {
  URL.revokeObjectURL(urls.get(fileName));
  urls.delete(fileName);
}

const loaded = listKeys(PREFIX)
  .then((keys) => Promise.all(keys.map(async (key) => remember(key.slice(PREFIX.length), await getBlob(key)))))
  .catch(() => {});

export function voiceNoteUri(note) {
  return urls.get(note?.fileName) || null;
}

export async function keepRecording(tempUri, durationMs) {
  const blob = await (await fetch(tempUri)).blob();
  const fileName = `${newId()}.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`;
  await putBlob(`${PREFIX}${fileName}`, blob);
  remember(fileName, blob);
  URL.revokeObjectURL(tempUri);
  return { fileName, durationMs: Math.max(0, Math.round(durationMs || 0)), recordedAt: Date.now() };
}

export async function voiceNoteExists(note) {
  await loaded;
  return urls.has(note?.fileName);
}

export async function discardRecording(uri) {
  if (uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

export async function deleteVoiceNote(note) {
  if (!note?.fileName) return;
  await deleteBlob(`${PREFIX}${note.fileName}`).catch(() => {});
  forget(note.fileName);
}

// Deletes every stored recording, going by what is really in storage. Throws if any could not be removed,
// so "Clear all data" can say so.
export async function deleteAllVoiceNotes() {
  await loaded;
  [...urls.keys()].forEach(forget);
  const results = await Promise.allSettled((await listKeys(PREFIX)).map((key) => deleteBlob(key)));
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}

// "1:05" from milliseconds.
export function formatDuration(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
