// File handling for the Medical Vault on the phone. The browser version is vaultFiles.web.js.
import * as FileSystem from 'expo-file-system/legacy';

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

// "Clear all data" only needs an extra step in the browser.
export async function clearVaultFiles() {}

// A URI that <Image> can show.
export function useVaultUri(localUri) {
  return localUri;
}
