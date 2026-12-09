// Everything the app asks the cloud (Supabase) to do, with failures turned into ApiError.
// Never logs request or response bodies (they hold health data).
import { Platform } from 'react-native';
import { supabase, SESSION_KEY } from './supabase';
import { authStorage } from './authStorage';
import { SITE_URL } from './legal';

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

// Where the password reset email sends people. The reset page is part of the web app, so the link works
// from any phone or computer browser; on the Android app it opens the website.
export function resetPasswordUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const base = window.location.pathname.match(/^(.*?\/app)(\/|$)/)?.[1] || '';
    return `${window.location.origin}${base}/reset-password/`;
  }
  return `${SITE_URL}/app/reset-password/`;
}

// Sets a new password with the one-time session from a reset email. Uses the Auth API directly so the
// browser it is opened in is not signed in (and does not start syncing someone's data).
async function setPasswordWithRecoveryToken(accessToken, password) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new ApiError(503, 'not_configured', 'Cloud backup is not set up in this version yet.');
  const headers = { apikey: key, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  let res;
  try {
    res = await fetch(`${url}/auth/v1/user`, { method: 'PUT', headers, body: JSON.stringify({ password }) });
  } catch {
    throw offline();
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error_code || 'request_error', json?.msg || json?.message || 'Could not change the password.');
  // End the one-time session; the user signs in with the new password.
  fetch(`${url}/auth/v1/logout`, { method: 'POST', headers }).catch(() => {});
}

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
  // Always resolves the same way whether or not the email has an account, so it can't be used to find users.
  async requestPasswordReset(email) {
    const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: resetPasswordUrl() });
    if (error && (error.status === 0 || /fetch|network/i.test(error.message || ''))) throw offline();
    if (error && error.status === 429) throw new ApiError(429, 'rate_limited', 'Too many requests. Please wait a few minutes and try again.');
  },
  setPasswordWithRecoveryToken,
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
