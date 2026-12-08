import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';
import { toDayKey } from '../services/dayKey';
import { api, hasSession } from '../services/api';
import { keepVaultFile, readVaultBase64, deleteVaultFile } from '../services/vaultFiles';

export const VAULT_DEFAULT = {
  attachments: [],
};

export async function saveFileToVault({ sourceUri, filename, mimeType }) {
  const id = newId('att');
  const extMatch = (filename || sourceUri || '').match(/\.[a-zA-Z0-9]{1,8}$/);
  const ext = extMatch ? extMatch[0] : mimeType === 'application/pdf' ? '.pdf' : '.jpg';
  return { id, ...(await keepVaultFile(id, ext, sourceUri)) };
}

const UPLOAD_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

export async function uploadAttachmentToServer(attachment) {
  const mimeType = attachment?.mimeType || 'image/jpeg';
  const ext = UPLOAD_TYPES[mimeType];
  if (!attachment?.localUri || !ext || !(await hasSession())) return null;
  try {
    const dataBase64 = await readVaultBase64(attachment.localUri);
    return await api.uploadFile(`${attachment.id}.${ext}`, dataBase64, mimeType);
  } catch {
    return null; // the file stays on this device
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
    deleteVaultFile(att.localUri);
    if (att.remoteId && (await hasSession())) {
      api.deleteFile(att.remoteId).catch(() => {});
    }
  },
}));

export const VaultProvider = store.Provider;
export const useVault = store.useStore;
