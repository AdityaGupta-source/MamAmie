// File handling for the Medical Vault in the browser. Records store "idb:<key>" as their localUri.
import { useEffect, useState } from 'react';
import { putBlob, getBlob, deleteBlob, listKeys } from './blobStore';

const PREFIX = 'vault/';
const keyOf = (localUri) => (localUri?.startsWith('idb:') ? localUri.slice(4) : null);

export async function keepVaultFile(id, ext, sourceUri) {
  // The picker hands back a blob: or data: URL that does not outlive the page.
  const blob = await (await fetch(sourceUri)).blob();
  const key = `${PREFIX}${id}${ext}`;
  await putBlob(key, blob);
  return { localUri: `idb:${key}`, sizeBytes: blob.size };
}

export async function readVaultBase64(localUri) {
  const blob = await getBlob(keyOf(localUri));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function deleteVaultFile(localUri) {
  const key = keyOf(localUri);
  if (key) deleteBlob(key).catch(() => {});
}

export async function clearVaultFiles() {
  for (const key of await listKeys(PREFIX)) await deleteBlob(key);
}

export function useVaultUri(localUri) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const key = keyOf(localUri);
    let objectUrl = null;
    let live = true;
    if (key) {
      getBlob(key).then((blob) => {
        if (!live || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      });
    }
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [localUri]);
  return url;
}
