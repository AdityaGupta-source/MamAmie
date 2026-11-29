// Personalised movement plan for today, built on the server from the user's stage, week, recent
// symptoms and readings, and upcoming checkups. Safety rules run before any AI suggestion.
import React, { useState } from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Colors, Fonts } from '../../constants/theme';
import { T, Icon } from '../../components/ui';
import { PrimaryButton, SecondaryButton } from '../../components/forms';
import { useOnboarding } from '../../stores/onboardingStore';
import { useJournal } from '../../stores/journalStore';
import { useHealth } from '../../stores/healthStore';
import { useAuth } from '../../stores/authStore';
import { buildExerciseContext, fetchExercisePlan } from '../../services/exercisePlan';

const STATUS = {
  ok: { icon: 'directions-walk', bg: 'rgba(216,229,183,0.6)', fg: Colors.onSecondaryContainer, label: 'Good to move' },
  caution: { icon: 'info-outline', bg: Colors.tertiaryFixed, fg: Colors.onTertiaryFixed, label: 'Gentle only' },
  pause: { icon: 'pause-circle-outline', bg: Colors.errorContainer, fg: Colors.onErrorContainer, label: 'Rest for now' },
};

const INTENSITY_COLOR = { 'very light': Colors.secondary, light: Colors.primary, moderate: Colors.error };

export default function ExercisePlanCard() {
  const { profile } = useOnboarding();
  const journal = useJournal();
  const health = useHealth();
  const auth = useAuth();
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [showSigns, setShowSigns] = useState(false);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      const context = buildExerciseContext({ profile, entries: journal.state.entries, readings: health.state.readings, wearableDays: health.state.wearableDays });
      setPlan(await fetchExercisePlan(context));
    } catch (e) {
      setError(e?.isNetwork ? "Can't reach the MamAmie server. Check your connection and try again." : e?.message || 'Could not build your plan.');
    } finally {
      setBusy(false);
    }
  }

  if (!auth.isSignedIn) {
    return (
      <View style={styles.card}>
        <Head />
        <T v="bodyMd" color={Colors.onSurfaceVariant}>
          Get a daily movement plan tailored to your week, your logged symptoms and readings, and your upcoming checkups. Sign in so MamAmie can build it securely.
        </T>
        <PrimaryButton label="Sign in to get your plan" icon="arrow-forward" onPress={() => router.push('/auth')} />
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={styles.card}>
        <Head />
        <T v="bodyMd" color={Colors.onSurfaceVariant}>
          Tailored to your week, symptoms and readings from the last 7 days, and your upcoming checkups. Safety checks run first.
        </T>
        {error ? <ErrorRow text={error} /> : null}
        {busy ? <Loading /> : <PrimaryButton label="Build today’s plan" icon="auto-awesome" onPress={load} />}
      </View>
    );
  }

  const s = STATUS[plan.status] || STATUS.ok;
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.card}>
        <Head />
        <View style={[styles.banner, { backgroundColor: s.bg }]}>
          <Icon name={s.icon} size={22} color={s.fg} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="labelLg" color={s.fg} style={{ fontFamily: Fonts.semibold }}>{s.label}</T>
            <T v="bodyMd" color={s.fg}>{plan.headline}</T>
          </View>
        </View>
        {plan.reasons?.length ? (
          <View style={{ gap: 6 }}>
            {plan.reasons.map((r) => (
              <View key={r} style={styles.bullet}>
                <Icon name="chevron-right" size={16} color={Colors.onSurfaceVariant} />
                <T v="bodySm" color={Colors.onSurfaceVariant} style={{ flex: 1 }}>{r}</T>
              </View>
            ))}
          </View>
        ) : null}
        {plan.checkupNote ? (
          <View style={styles.checkup}>
            <Icon name="event" size={18} color={Colors.primary} />
            <T v="bodySm" style={{ flex: 1 }}>{plan.checkupNote}</T>
          </View>
        ) : null}
      </View>

      {plan.sessions?.length ? (
        <View style={styles.card}>
          <T v="headlineSm">Today</T>
          {plan.sessions.map((x, i) => (
            <View key={`${x.name}-${i}`} style={styles.session}>
              <View style={styles.minutes}>
                <T v="headlineSm" color={Colors.primary}>{x.minutes}</T>
                <T v="labelSm" color={Colors.primary}>min</T>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.rowWrap}>
                  <T v="labelLg" style={{ fontFamily: Fonts.semibold, flexShrink: 1 }}>{x.name}</T>
                  <View style={[styles.tag, { borderColor: INTENSITY_COLOR[x.intensity] || Colors.primary }]}>
                    <T v="labelSm" color={INTENSITY_COLOR[x.intensity] || Colors.primary}>{x.intensity}</T>
                  </View>
                </View>
                <T v="bodySm">{x.how}</T>
                {x.why ? <T v="bodySm" color={Colors.onSurfaceVariant}>{x.why}</T> : null}
              </View>
            </View>
          ))}
          {plan.weeklyGoal ? (
            <View style={styles.goal}>
              <Icon name="flag" size={18} color={Colors.onSecondaryContainer} />
              <T v="bodySm" color={Colors.onSecondaryContainer} style={{ flex: 1 }}>This week: {plan.weeklyGoal}</T>
            </View>
          ) : null}
        </View>
      ) : null}

      {plan.tips?.length ? (
        <View style={styles.card}>
          <T v="headlineSm">Tips</T>
          {plan.tips.map((t) => (
            <View key={t} style={styles.bullet}>
              <Icon name="check" size={16} color={Colors.primary} />
              <T v="bodySm" style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.card}>
        <TouchableOpacity style={styles.rowBetween} onPress={() => setShowSigns((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showSigns }}>
          <View style={styles.rowWrap}>
            <Icon name="warning-amber" size={20} color={Colors.error} />
            <T v="labelLg" style={{ fontFamily: Fonts.semibold }}>Stop and call your doctor if…</T>
          </View>
          <Icon name={showSigns ? 'expand-less' : 'expand-more'} size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        {showSigns
          ? plan.warningSigns.map((w) => (
              <View key={w} style={styles.bullet}>
                <Icon name="circle" size={8} color={Colors.error} style={{ marginTop: 6 }} />
                <T v="bodySm" style={{ flex: 1 }}>{w}</T>
              </View>
            ))
          : null}
      </View>

      <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', paddingHorizontal: 8 }}>
        {plan.disclaimer}
        {plan.source === 'rules' ? ' Built from safety rules (AI not connected).' : ''}
      </T>
      {error ? <ErrorRow text={error} /> : null}
      {busy ? <Loading /> : <SecondaryButton label="Refresh plan" icon="refresh" onPress={load} />}
    </View>
  );
}

function Head() {
  return (
    <View style={styles.rowWrap}>
      <View style={styles.headIcon}><Icon name="fitness-center" size={18} color={Colors.primary} /></View>
      <T v="headlineSm">Movement plan</T>
    </View>
  );
}

function Loading() {
  return (
    <View style={[styles.rowWrap, { justifyContent: 'center', paddingVertical: 8 }]}>
      <ActivityIndicator color={Colors.primary} />
      <T v="bodySm" color={Colors.onSurfaceVariant}>Checking your recent data…</T>
    </View>
  );
}

function ErrorRow({ text }) {
  return (
    <View style={[styles.goal, { backgroundColor: Colors.errorContainer }]}>
      <Icon name="error-outline" size={18} color={Colors.error} />
      <T v="bodySm" color={Colors.error} style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surfaceContainerLowest, borderRadius: 20, padding: 18, gap: 12 },
  headIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  rowWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 16 },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  checkup: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: Colors.surfaceContainerLow },
  session: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.surfaceContainerHigh },
  minutes: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  tag: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: 'rgba(216,229,183,0.6)' },
});
