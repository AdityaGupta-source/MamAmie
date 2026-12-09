// Opened from the password reset email. Supabase sends people here with a one-time token in the
// address (#access_token=…&type=recovery); they choose a new password, then sign in with it.
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Platform } from 'react-native';
import { Colors } from '../../constants/theme';
import { T, Icon, Logo } from '../../components/ui';
import { PrimaryButton, SecondaryButton, TextField } from '../../components/forms';
import { useScreenSize } from '../../components/layout';
import { api } from '../../services/api';

// Reads the token once, then removes it from the address bar so it isn't left in history. Cached, because
// React may call a state initializer twice and the second read would find the address already cleared.
let cachedLink = null;
function readRecoveryLink() {
  if (!cachedLink) cachedLink = parseRecoveryLink();
  return cachedLink;
}

function parseRecoveryLink() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return { token: null, problem: 'native' };
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  window.history.replaceState(null, '', window.location.pathname);
  if (params.get('error_code') || params.get('error')) return { token: null, problem: 'expired' };
  const token = params.get('access_token');
  return token && params.get('type') === 'recovery' ? { token, problem: null } : { token: null, problem: 'missing' };
}

export default function ResetPasswordScreen({ onSignIn }) {
  const wide = useScreenSize() !== 'phone';
  const [link] = useState(readRecoveryLink);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);


  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && confirm !== password;
  const valid = password.length >= 8 && confirm === password;

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.setPasswordWithRecoveryToken(link.token, password);
      setDone(true);
    } catch (e) {
      if (e.isNetwork) setError("Can't reach the MamAmie server. Check your connection and try again.");
      else if (e.status === 401 || e.status === 403) setError('This link has expired. Request a new one from the sign-in screen.');
      else setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (done) {
    body = (
      <>
        <Message icon="check-circle" tone="ok" text="Your password has been changed. Sign in with your new password on any device." />
        <PrimaryButton label="Go to sign in" icon="arrow-forward" onPress={onSignIn} />
      </>
    );
  } else if (link.problem) {
    const text = {
      native: 'Open the link from your email in a web browser to choose a new password.',
      expired: 'This reset link has expired or was already used. Request a new one from the sign-in screen.',
      missing: 'This page needs the link from your password reset email. Request one from the sign-in screen.',
    }[link.problem];
    body = (
      <>
        <Message icon="info-outline" tone="info" text={text} />
        <SecondaryButton label="Back to sign in" icon="arrow-back" onPress={onSignIn} />
      </>
    );
  } else {
    body = (
      <>
        <View style={{ gap: 14 }}>
          <TextField
            label="New password"
            icon="lock-outline"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secureTextEntry={!show}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            rightIcon={show ? 'visibility-off' : 'visibility'}
            onRightIconPress={() => setShow((v) => !v)}
          />
          <TextField
            label="Confirm new password"
            icon="lock-outline"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Type it again"
            secureTextEntry={!show}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
        </View>
        {tooShort && <T v="bodySm" color={Colors.error}>Use at least 8 characters.</T>}
        {mismatch && <T v="bodySm" color={Colors.error}>The two passwords don’t match.</T>}
        {error && <Message icon="error-outline" tone="error" text={error} />}
        <PrimaryButton label={busy ? 'Please wait…' : 'Save new password'} icon="check" onPress={submit} disabled={!valid || busy} />
      </>
    );
  }

  return (
    <ScrollView style={wide && styles.backdrop} contentContainerStyle={[styles.scroll, wide && styles.card]} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Logo size={64} />
        <T v="headlineLg" style={{ textAlign: 'center' }}>Choose a new password</T>
      </View>
      {body}
    </ScrollView>
  );
}

function Message({ icon, tone, text }) {
  const bg = tone === 'error' ? Colors.errorContainer : tone === 'ok' ? 'rgba(216,229,183,0.6)' : Colors.surfaceContainerLow;
  const fg = tone === 'error' ? Colors.error : tone === 'ok' ? Colors.onSecondaryContainer : Colors.onSurface;
  return (
    <View style={[styles.message, { backgroundColor: bg }]}>
      <Icon name={icon} size={18} color={fg} />
      <T v="bodySm" color={fg} style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 32, paddingBottom: 40, gap: 20 },
  backdrop: { backgroundColor: Colors.surfaceContainerLow },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    marginVertical: 48,
    padding: 32,
    borderRadius: 32,
    backgroundColor: Colors.surfaceContainerLowest,
    shadowColor: '#4d1f28',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.12,
    shadowRadius: 48,
  },
  message: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 16 },
});
