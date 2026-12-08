// Everything the app asks the cloud (Supabase) to do, with failures turned into ApiError.
// Never logs request or response bodies (they hold health data).
import { supabase, SESSION_KEY } from './supabase';
import { authStorage } from './authStorage';

const TIMEOUT_MS = 45000;
const PULL_PAGE = 500;

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status; // 0 means the server could not be reached
    this.code = code;
  }
  get isNetwork() {
    return this.status === 0;
  }
}

const offline = () => new ApiError(0, 'network', 'Could not reach the MamAmie server.');

function client() {
  if (!supabase) throw new ApiError(503, 'not_configured', 'Cloud backup is not set up in this version yet.');
  return supabase;
}

function toError(error, status = error?.status) {
  if (!status || /network request failed|failed to fetch/i.test(error?.message || '')) return offline();
  return new ApiError(status, error.code || 'request_error', error.message || `Request failed (${status})`);
}

async function session() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export const hasSession = async () => !!(await session());

// Calls an Edge Function and returns its JSON.
async function invoke(name, body) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(offline()), TIMEOUT_MS);
  });
  try {
    const { data, error } = await Promise.race([client().functions.invoke(name, { body }), timeout]);
    if (!error) return data;
    const res = error.context;
    if (!res?.status) throw offline();
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, json?.error || 'request_error', json?.message || `Request failed (${res.status})`);
  } finally {
    clearTimeout(timer);
  }
}

const ai = (action, payload) => invoke('ai', { action, payload });

const fromRow = (r) => ({
  collection: r.collection,
  id: r.record_id,
  modifiedAt: r.client_modified_at,
  deleted: r.deleted,
  data: r.deleted ? null : r.data,
  version: r.server_version,
});

async function logout() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  // Offline: the server call failed, but this device must still forget the session.
  if (error) await authStorage.removeItem(SESSION_KEY);
}

export const api = {
  // With email confirmation on, a new account has no session until the link in the email is opened.
  async register(email, password, displayName) {
    const { data, error } = await client().auth.signUp({ email, password, options: { data: displayName ? { displayName } : {} } });
    if (error) throw toError(error);
    return { user: data.user, needsConfirmation: !data.session };
  },
  async login(email, password) {
    const { data, error } = await client().auth.signInWithPassword({ email, password });
    if (error) throw toError(error);
    return { user: data.user };
  },
  logout,
  // Erases the account, its synced records and its Vault files.
  async deleteAccount() {
    await invoke('delete-account');
    await logout();
  },

  async syncPull(since) {
    // Row-level security limits this to the signed-in user's rows.
    const { data, error, status } = await client()
      .from('sync_records')
      .select('collection, record_id, data, client_modified_at, deleted, server_version')
      .gt('server_version', since)
      .order('server_version')
      .limit(PULL_PAGE + 1);
    if (error) throw toError(error, status);
    const page = data.slice(0, PULL_PAGE);
    return { changes: page.map(fromRow), cursor: page.length ? page[page.length - 1].server_version : since, hasMore: data.length > PULL_PAGE };
  },
  async syncPush(changes) {
    const { data, error, status } = await client().rpc('sync_push', { changes });
    if (error) throw toError(error, status);
    return data;
  },

  // Vault files live in a private bucket, in a folder named after the user. Returns the stored path.
  async uploadFile(name, base64, contentType) {
    const s = await session();
    if (!s) throw new ApiError(401, 'unauthorized', 'Please sign in.');
    const path = `${s.user.id}/${name}`;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const { error } = await client().storage.from('vault').upload(path, bytes.buffer, { contentType });
    if (error) throw toError(error, Number(error.statusCode) || error.status);
    return path;
  },
  async deleteFile(path) {
    const { error } = await client().storage.from('vault').remove([path]);
    if (error) throw toError(error, Number(error.statusCode) || error.status);
  },

  foodAnalyze: (payload) => ai('food-analyze', payload),
  chat: (payload) => ai('chat', payload),
  exercisePlan: (context) => ai('exercise-plan', context),
};
