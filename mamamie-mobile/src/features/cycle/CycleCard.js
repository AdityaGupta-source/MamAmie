// Cycle tracker for people planning a pregnancy: cycle day, next period and fertile window, and a
// one-tap "my period started" log. Estimates come from services/cycle and are labelled as estimates.
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Fonts, Radius, Shadow } from '../../constants/theme';
import { Icon, T, Pill, ProgressRing } from '../../components/ui';
import { DateField, CountStepper } from '../../components/forms';
import { useOnboarding } from '../../stores/onboardingStore';
import { cycleStatus, CYCLE_LENGTH_RANGE } from '../../services/cycle';
import { toDayKey, formatDayKey, daysBetween, addDays } from '../../services/dayKey';

const inDays = (n) => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

// Average gap between recent period starts, when it looks like a real cycle.
function learnedLength(starts) {
  const gaps = [];
  for (let i = 0; i < Math.min(starts.length - 1, 4); i++) {
    const gap = daysBetween(starts[i + 1], starts[i]);
    if (gap >= CYCLE_LENGTH_RANGE[0] && gap <= CYCLE_LENGTH_RANGE[1]) gaps.push(gap);
  }
  return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
}

export default function CycleCard({ flat = false }) {
  const { profile, updateProfile } = useOnboarding();
  const todayKey = toDayKey();
  const cycle = cycleStatus(profile, todayKey);
  const starts = profile?.periodStarts || (profile?.lastPeriodDate ? [profile.lastPeriodDate] : []);
  const loggedToday = starts[0] === todayKey;

  const logStart = (dayKey) => {
    const next = [dayKey, ...starts.filter((k) => k !== dayKey)].sort().reverse().slice(0, 12);
    updateProfile({ trackCycle: true, lastPeriodDate: next[0], periodStarts: next, cycleLength: learnedLength(next) || profile?.cycleLength || 28 });
  };

  if (!cycle) {
    return (
      <View style={[styles.card, flat && styles.flat]}>
        <View style={styles.row8}>
          <Icon name="event" size={20} color={Colors.primary} />
          <T v="headlineSm">Cycle tracker</T>
        </View>
        <T v="bodySm" color={Colors.onSurfaceVariant}>
          Add the first day of your last period to see your cycle day, next period and fertile window.
        </T>
        <DateField label="First day of your last period" value={null} onChange={logStart} minKey={addDays(todayKey, -90)} maxKey={todayKey} />
        <TouchableOpacity style={styles.primary} onPress={() => logStart(todayKey)} activeOpacity={0.85}>
          <Icon name="water-drop" size={18} color={Colors.onPrimary} />
          <T v="labelLg" color={Colors.onPrimary}>My period started today</T>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.card, flat && styles.flat]}>
      <View style={styles.rowBetween}>
        <View style={styles.row8}>
          <Icon name="event" size={20} color={Colors.primary} />
          <T v="headlineSm">Your cycle</T>
        </View>
        {cycle.inFertile ? (
          <Pill label="Fertile window" icon="eco" bg={Colors.secondaryContainer} color={Colors.onSecondaryContainer} />
        ) : (
          <Pill label={`${cycle.length}-day cycle`} bg={Colors.surfaceContainer} color={Colors.onSurfaceVariant} />
        )}
      </View>

      <View style={styles.row16}>
        <ProgressRing size={104} stroke={9} progress={cycle.day / cycle.length} color={cycle.inFertile ? Colors.secondary : Colors.primary} track={Colors.surfaceContainerLow}>
          <T v="labelSm" color={Colors.onSurfaceVariant}>Day</T>
          <T v="headlineMd" style={{ fontFamily: Fonts.bold }}>{cycle.day}</T>
        </ProgressRing>
        <View style={{ flex: 1, gap: 10 }}>
          <Line icon="water-drop" color={Colors.primary} label="Next period" value={`${formatDayKey(cycle.nextPeriod, { short: true })} · ${inDays(cycle.daysToNextPeriod)}`} />
          <Line
            icon="eco"
            color={Colors.secondary}
            label="Fertile window"
            value={cycle.inFertile ? `Now, until ${formatDayKey(cycle.fertileEnd, { short: true })}` : cycle.daysToFertile > 0 ? `${formatDayKey(cycle.fertileStart, { short: true })} · ${inDays(cycle.daysToFertile)}` : 'Passed this cycle'}
          />
        </View>
      </View>

      <T v="bodySm" color={Colors.onSurfaceVariant}>
        {cycle.isProjected ? 'No period logged for a while, so these dates are projected. ' : ''}
        Estimates from your dates, not a fertility test. Cycles vary, and ovulation tests or your doctor can confirm.
      </T>

      <TouchableOpacity style={[styles.primary, loggedToday && styles.done]} onPress={() => !loggedToday && logStart(todayKey)} activeOpacity={0.85} disabled={loggedToday}>
        <Icon name={loggedToday ? 'check' : 'water-drop'} size={18} color={loggedToday ? Colors.onSecondaryContainer : Colors.onPrimary} />
        <T v="labelLg" color={loggedToday ? Colors.onSecondaryContainer : Colors.onPrimary}>{loggedToday ? 'Period logged for today' : 'My period started today'}</T>
      </TouchableOpacity>

      {!flat && (
        <CountStepper
          label="Usual cycle length (days)"
          value={cycle.length}
          onChange={(v) => updateProfile({ cycleLength: v })}
          min={CYCLE_LENGTH_RANGE[0]}
          max={CYCLE_LENGTH_RANGE[1]}
        />
      )}
    </View>
  );
}

function Line({ icon, color, label, value }) {
  return (
    <View style={styles.row8}>
      <View style={styles.lineIcon}><Icon name={icon} size={16} color={color} /></View>
      <View style={{ flex: 1 }}>
        <T v="labelSm" color={Colors.onSurfaceVariant}>{label}</T>
        <T v="labelLg">{value}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: Radius.lg, backgroundColor: Colors.surfaceContainerLowest, gap: 16, ...Shadow.sm },
  flat: { padding: 0, backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row16: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: Radius.full, backgroundColor: Colors.primary },
  done: { backgroundColor: Colors.secondaryContainer },
});
