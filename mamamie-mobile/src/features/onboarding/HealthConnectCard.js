// "Connect smartwatch" during onboarding: imports the last 7 days from Android Health Connect.
import React, { useState } from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Colors, Fonts } from '../../constants/theme';
import { T, Icon } from '../../components/ui';
import { PrimaryButton, SecondaryButton } from '../../components/forms';
import { useHealth } from '../../stores/healthStore';
import { connectAndImport, openHealthConnectSettings, isHealthConnectSupported } from '../../services/healthConnect';
import { SectionCard } from './StepLayout';

function summaryLines(days, readings) {
  const list = Object.values(days || {});
  const withSteps = list.filter((d) => d.steps > 0);
  const withSleep = list.filter((d) => d.sleepMinutes > 0);
  const rest = list.map((d) => d.restingHr || d.avgHr).filter(Boolean);
  const out = [];
  if (withSteps.length) out.push(['directions-walk', `${Math.round(withSteps.reduce((a, d) => a + d.steps, 0) / withSteps.length).toLocaleString()} steps a day on average`]);
  if (withSleep.length) {
    const m = Math.round(withSleep.reduce((a, d) => a + d.sleepMinutes, 0) / withSleep.length);
    out.push(['bedtime', `${Math.floor(m / 60)}h ${m % 60}m sleep a night`]);
  }
  if (rest.length) out.push(['favorite', `Heart rate around ${Math.round(rest.reduce((a, b) => a + b, 0) / rest.length)} bpm`]);
  const bp = readings.filter((r) => r.metric === 'bp').length;
  if (bp) out.push(['monitor-heart', `${bp} blood pressure reading${bp > 1 ? 's' : ''}`]);
  return out;
}

export default function HealthConnectCard({ draft, set }) {
  const health = useHealth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const connected = !!health.state.wearable;

  if (Platform.OS !== 'android') return null; // Health Connect is Android-only

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const res = await connectAndImport();
      health.importWearable(res);
      setResult(res);
      if (!draft.connectedDevices.includes('Smartwatch')) {
        set({ connectedDevices: [...draft.connectedDevices.filter((d) => d !== 'None / phone only'), 'Smartwatch'] });
      }
    } catch (e) {
      setError({ code: e?.code || 'failed', message: e?.message || 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  const lines = result ? summaryLines(result.days, result.readings) : [];

  return (
    <SectionCard title="Connect your smartwatch" subtitle="Through Health Connect: Samsung Health, Fitbit, Google Fit, Mi Fitness and more." icon="watch">
      <T v="bodySm" color={Colors.onSurfaceVariant}>
        MamAmie reads steps, sleep, heart rate, blood oxygen, blood pressure and weight from the last 7 days to personalise your plan. Read-only, and you choose exactly what to share.
      </T>

      {connected && !error ? (
        <View style={styles.ok}>
          <Icon name="check-circle" size={20} color={Colors.onSecondaryContainer} />
          <T v="labelLg" color={Colors.onSecondaryContainer} style={{ flex: 1, fontFamily: Fonts.semibold }}>
            Connected{result ? ` · ${result.granted.length} data types shared` : ''}
          </T>
        </View>
      ) : null}

      {lines.length ? (
        <View style={{ gap: 6 }}>
          {lines.map(([icon, text]) => (
            <View key={text} style={styles.line}>
              <Icon name={icon} size={18} color={Colors.primary} />
              <T v="bodySm" style={{ flex: 1 }}>{text}</T>
            </View>
          ))}
        </View>
      ) : result ? (
        <T v="bodySm" color={Colors.onSurfaceVariant}>Connected, but no data from the last 7 days yet. Wear your watch and sync its app, then tap Sync again.</T>
      ) : null}

      {error ? (
        <View style={styles.err}>
          <Icon name={error.code === 'unsupported' ? 'info-outline' : 'error-outline'} size={18} color={error.code === 'unsupported' ? Colors.onSurfaceVariant : Colors.error} />
          <T v="bodySm" color={error.code === 'unsupported' ? Colors.onSurfaceVariant : Colors.error} style={{ flex: 1 }}>{error.message}</T>
        </View>
      ) : null}

      {busy ? (
        <View style={[styles.line, { justifyContent: 'center', paddingVertical: 8 }]}>
          <ActivityIndicator color={Colors.primary} />
          <T v="bodySm" color={Colors.onSurfaceVariant}>Reading your last 7 days…</T>
        </View>
      ) : connected ? (
        <View style={{ gap: 8 }}>
          <SecondaryButton label="Sync again" icon="sync" onPress={connect} />
          {isHealthConnectSupported() ? (
            <TouchableOpacity onPress={openHealthConnectSettings} accessibilityRole="button" style={{ alignSelf: 'center' }}>
              <T v="labelMd" color={Colors.primary}>Manage access in Health Connect</T>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <PrimaryButton label="Connect Health Connect" icon="watch" onPress={connect} />
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  ok: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: 'rgba(216,229,183,0.6)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  err: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: 14, backgroundColor: Colors.surfaceContainerLow },
});
