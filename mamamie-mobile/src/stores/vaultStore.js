import * as FileSystem from 'expo-file-system/legacy';
import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';
import { toDayKey } from '../services/dayKey';
import { api, hasTokens } from '../services/api';

export const VAULT_DEFAULT = {
  attachments: [],
};

const VAULT_DIR = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}vault/` : null;

async function ensureVaultDir() {
  if (!VAULT_DIR) return null;
  const info = await FileSystem.getInfoAsync(VAULT_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
  }
  return VAULT_DIR;
}

export async function saveFileToVault({ sourceUri, filename, mimeType }) {
  const id = newId('att');
  const extMatch = (filename || sourceUri || '').match(/\.[a-zA-Z0-9]{1,8}$/);
  const ext = extMatch ? extMatch[0] : mimeType === 'application/pdf' ? '.pdf' : '.jpg';
  const dir = await ensureVaultDir();
  if (!dir) {
    return { id, localUri: sourceUri, sizeBytes: 0 };
  }
  const destUri = `${dir}${id}${ext}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  const info = await FileSystem.getInfoAsync(destUri);
  return { id, localUri: destUri, sizeBytes: info.size || 0 };
}

export async function uploadAttachmentToServer(attachment) {
  if (!attachment?.localUri || !(await hasTokens())) return null;
  try {
    const dataBase64 = await FileSystem.readAsStringAsync(attachment.localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const uploaded = await api.post('/files', {
      filename: attachment.filename || `${attachment.id}.jpg`,
      mimeType: attachment.mimeType || 'image/jpeg',
      dataBase64,
    });
    return uploaded?.id || null;
  } catch {
    return null;
  }
}

const store = createPersistedStore('vault', VAULT_DEFAULT, (setState) => ({
  addAttachment(att) {
    const now = Date.now();
    const record = {
      id: att.id || newId('att'),
      title: att.title || att.filename || 'Medical Document',
      filename: att.filename || 'document.jpg',
      mimeType: att.mimeType || 'image/jpeg',
      localUri: att.localUri,
      sizeBytes: att.sizeBytes || 0,
      category: att.category || (att.mimeType?.startsWith('image/') ? 'photo' : 'report'),
      dayKey: att.dayKey || toDayKey(),
      remoteId: att.remoteId || null,
      createdAt: att.createdAt || now,
      modifiedAt: now,
    };
    setState((st) => ({
      ...st,
      attachments: [record, ...(st.attachments || []).filter((a) => a.id !== record.id)].slice(0, 300),
    }));
    return record;
  },
  markUploaded(id, remoteId) {
    if (!remoteId) return;
    setState((st) => ({
      ...st,
      attachments: (st.attachments || []).map((a) =>
        a.id === id ? { ...a, remoteId, modifiedAt: Date.now() } : a
      ),
    }));
  },
  async removeAttachment(att) {
    setState((st) => ({
      ...st,
      attachments: (st.attachments || []).filter((a) => a.id !== att.id),
    }));
    if (att.localUri && VAULT_DIR && att.localUri.startsWith(VAULT_DIR)) {
      FileSystem.deleteAsync(att.localUri, { idempotent: true }).catch(() => {});
    }
    if (att.remoteId && (await hasTokens())) {
      api.del(`/files/${att.remoteId}`).catch(() => {});
    }
  },
}));

export const VaultProvider = store.Provider;
export const useVault = store.useStore;
