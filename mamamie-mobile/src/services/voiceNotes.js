// Voice journal notes. The recording itself is the note: it is kept as an audio file in the app's
// private storage and is never transcribed or sent to the AI. The journal entry stores only
// { fileName, durationMs, recordedAt }, so the path survives app updates that move the documents folder.
import * as FileSystem from 'expo-file-system/legacy';
import { newId } from './ids';

const DIR = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}voice-notes/` : null;

export const MAX_VOICE_NOTE_MS = 10 * 60 * 1000;

export function voiceNoteUri(note) {
  return note?.fileName && DIR ? `${DIR}${note.fileName}` : null;
}

// Moves a finished recording out of the cache into permanent storage.
export async function keepRecording(tempUri, durationMs) {
  if (!DIR) throw new Error('Voice notes need the installed app (no file storage here).');
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
  const ext = (tempUri.match(/\.[a-z0-9]{1,5}$/i) || ['.m4a'])[0];
  const fileName = `${newId()}${ext}`;
  await FileSystem.moveAsync({ from: tempUri, to: `${DIR}${fileName}` });
  return { fileName, durationMs: Math.max(0, Math.round(durationMs || 0)), recordedAt: Date.now() };
}

export async function voiceNoteExists(note) {
  const uri = voiceNoteUri(note);
  if (!uri) return false;
  try {
    return (await FileSystem.getInfoAsync(uri)).exists;
  } catch {
    return false;
  }
}

// Removes a recording that was never saved to an entry.
export async function discardRecording(uri) {
  if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

export async function deleteVoiceNote(note) {
  await discardRecording(voiceNoteUri(note));
}

export async function deleteAllVoiceNotes() {
  if (DIR) await FileSystem.deleteAsync(DIR, { idempotent: true }).catch(() => {});
}

// "1:05" from milliseconds.
export function formatDuration(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
