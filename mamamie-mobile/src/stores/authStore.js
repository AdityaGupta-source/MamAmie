// Optional account. The app works fully without one; signing in only enables cloud backup and sync.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, hasSession } from '../services/api';
import { supabase, SESSION_KEY } from '../services/supabase';
import { authStorage } from '../services/authStorage';

const USER_KEY = '@mamamie_auth_user';
const AuthContext = createContext(null);

const toUser = (u) => ({ id: u.id, email: u.email, displayName: u.user_metadata?.displayName ?? null });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(!supabase);

  // Keeps the same object when nothing changed, so a token refresh does not look like a new sign-in.
  const remember = useCallback((next) => {
    setUser((prev) => (prev?.id === next.id && prev?.email === next.email ? prev : next));
    AsyncStorage.setItem(USER_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const forget = useCallback(() => {
    setUser(null);
    AsyncStorage.removeItem(USER_KEY).catch(() => {});
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    let alive = true;
    (async () => {
      // Trust the saved session while offline; Supabase refreshes it when it can.
      try {
        if (await authStorage.getItem(SESSION_KEY)) {
          const raw = await AsyncStorage.getItem(USER_KEY);
          if (raw && alive) setUser(JSON.parse(raw));
        }
      } catch {}
      if (alive) setLoaded(true);
    })();
    // No Supabase calls inside this callback: it runs while the client holds its auth lock.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) remember(toUser(session.user));
      else if (event === 'SIGNED_OUT') forget();
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [remember, forget]);

  // Resolves to { needsConfirmation } so the screen can ask the user to check their email.
  const signUp = useCallback(
    async (email, password, displayName) => {
      const res = await api.register(email.trim(), password, displayName?.trim());
      if (!res.needsConfirmation) remember(toUser(res.user));
      return { needsConfirmation: res.needsConfirmation };
    },
    [remember]
  );
  const signIn = useCallback(async (email, password) => remember(toUser((await api.login(email.trim(), password)).user)), [remember]);

  const signOut = useCallback(async () => {
    forget(); // first, so nothing syncs while the server call is in flight
    await api.logout().catch(() => {});
  }, [forget]);

  // Erases the account and everything synced to it on the server. Local data is untouched.
  const deleteAccount = useCallback(async () => {
    await api.deleteAccount();
    forget();
  }, [forget]);

  const value = useMemo(
    () => ({ user, loaded, isSignedIn: !!user, signUp, signIn, signOut, deleteAccount, hasSession }),
    [user, loaded, signUp, signIn, signOut, deleteAccount]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
