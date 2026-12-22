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

// Only types that cannot run scripts open in a tab; anything else is downloaded.
const VIEWABLE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function openVaultFile(localUri, mimeType) {
  // Open the tab before any waiting, or the browser blocks it as a pop-up.
  const viewable = VIEWABLE.includes(mimeType);
  const tab = viewable ? window.open('', '_blank') : null;
  const key = keyOf(localUri);
  const blob = key ? await getBlob(key).catch(() => null) : null;
  if (!blob) {
    tab?.close();
    throw new Error('This file is no longer in this browser.');
  }
  const url = URL.createObjectURL(new Blob([blob], { type: viewable ? mimeType : 'application/octet-stream' }));
  if (tab) tab.location.href = url;
  else {
    const link = document.createElement('a');
    link.href = url;
    link.download = key.slice(PREFIX.length);
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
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
