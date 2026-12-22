// File handling for the Medical Vault on the phone. The browser version is vaultFiles.web.js.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

const VAULT_DIR = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}vault/` : null;

// Copies a picked file into private app storage.
export async function keepVaultFile(id, ext, sourceUri) {
  if (!VAULT_DIR) return { localUri: sourceUri, sizeBytes: 0 };
  const dir = await FileSystem.getInfoAsync(VAULT_DIR);
  if (!dir.exists) await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
  const destUri = `${VAULT_DIR}${id}${ext}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  const info = await FileSystem.getInfoAsync(destUri);
  return { localUri: destUri, sizeBytes: info.size || 0 };
}

export function readVaultBase64(localUri) {
  return FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
}

export function deleteVaultFile(localUri) {
  if (VAULT_DIR && localUri?.startsWith(VAULT_DIR)) {
    FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
  }
}

// Deletes every stored file. Throws if they could not be removed, so "Clear all data" can say so.
export async function clearVaultFiles() {
  if (VAULT_DIR) await FileSystem.deleteAsync(VAULT_DIR, { idempotent: true });
}

const FLAG_GRANT_READ_URI_PERMISSION = 1;

// Shows a file in the phone's own PDF or photo viewer. The viewer may only read this one file.
export async function openVaultFile(localUri, mimeType) {
  if (Platform.OS !== 'android') throw new Error('Opening files is only available on Android.');
  const info = await FileSystem.getInfoAsync(localUri);
  if (!info.exists) throw new Error('This file is no longer on this device.');
  const data = await FileSystem.getContentUriAsync(localUri);
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data, type: mimeType, flags: FLAG_GRANT_READ_URI_PERMISSION });
  } catch {
    throw new Error('No app on this phone can open this type of file. Install a PDF viewer and try again.');
  }
}

// A URI that <Image> can show.
export function useVaultUri(localUri) {
  return localUri;
}
