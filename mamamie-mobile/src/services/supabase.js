// The Supabase client. Null until the two values in .env.local are set (see .env.example), in which
// case the app works as before without an account.
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { authStorage } from './authStorage';

// Both values are public by design: row-level security protects the data. Never put a secret key here.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const SESSION_KEY = 'mamamie_auth';

export const supabase =
  url && publishableKey
    ? createClient(url, publishableKey, {
        auth: { storage: authStorage, storageKey: SESSION_KEY, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;

// Refresh the session only while the app is in front. Browsers handle this themselves.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
