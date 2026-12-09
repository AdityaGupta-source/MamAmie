import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '../../constants/theme';
import { T, Icon } from '../../components/ui';
import { STAGES, DIETS, REMINDERS, CARE_STATUSES, TRYING_DURATIONS, DELIVERY_TYPES, FEEDING_METHODS } from '../../models/onboarding';
import { pregnancyStatus, postpartumStatus, TRIMESTER_NAMES } from '../../services/pregnancyDating';
import { formatDayKey, toDayKey } from '../../services/dayKey';
import { StepIntro, SectionCard } from './StepLayout';
import { openLegalPage } from '../../services/legal';

const list = (arr) => (arr && arr.length ? arr.join(', ') : 'Not shared');

function journeyLine(d) {
  if (d.stage === 'pregnant') {
    const p = pregnancyStatus(d);
    if (!p) return 'Pregnant · dates to be added';
    return `Week ${p.week} · ${TRIMESTER_NAMES[p.trimester]} · ${p.isEstimated ? 'est. ' : ''}due ${formatDayKey(p.dueDate, { short: true })}`;
  }
  if (d.stage === 'postpartum') {
    const pp = postpartumStatus(d);
    return pp ? `Postpartum · week ${pp.week} since birth` : 'Postpartum';
  }
  if (d.stage === 'loss') return d.lossDate ? `After a loss · ${formatDayKey(d.lossDate, { short: true })}` : 'After a loss';
  return d.trackCycle ? 'Planning · cycle tracking on' : 'Planning a pregnancy';
}

export default function SummaryStep({ draft, set, goTo, steps = [] }) {
  const title = (list, key) => list.find((x) => x.key === key)?.title;
  const all = [
    { step: 'about', icon: 'person-outline', label: 'You', value: draft.displayName ? draft.displayName : 'Name not added' },
    { step: 'journey', icon: STAGES.find((s) => s.key === draft.stage)?.icon || 'favorite', label: 'Journey', value: journeyLine(draft) },
    { step: 'journey', icon: 'medical-services', label: 'Care', value: CARE_STATUSES.find((c) => c.key === draft.clinicalCareStatus)?.title },
    { step: 'health', icon: 'monitor-heart', label: 'Health', value: list([...draft.medicalConditions, ...draft.allergies.filter((a) => a !== 'None').map((a) => `allergy: ${a}`)]) },
    { step: 'health', icon: 'medication', label: 'Supplements', value: list(draft.medicationsAndSupplements) },
    { step: 'lifestyle', icon: 'restaurant', label: 'Diet', value: DIETS.find((x) => x.key === draft.dietaryPreference)?.title || 'Not chosen' },
    { step: 'lifestyle', icon: 'spa', label: 'Habits', value: list(draft.lifestyleTrackingPriorities) },
    { step: 'reminders', icon: 'notifications-active', label: 'Reminders', value: list(REMINDERS.filter((r) => draft.selectedReminders.includes(r.key)).map((r) => r.title)) },
  ];
  if (draft.stage === 'planning') {
    all.splice(2, 0, { step: 'details', icon: 'auto-awesome', label: 'Trying to conceive', value: title(TRYING_DURATIONS, draft.tryingDuration) || 'Not shared' });
  } else if (draft.stage === 'postpartum') {
    all.splice(2, 0, { step: 'details', icon: 'child-friendly', label: 'Birth & feeding', value: [title(DELIVERY_TYPES, draft.deliveryType), title(FEEDING_METHODS, draft.feedingMethod)].filter(Boolean).join(' · ') || 'Not shared' });
  } else if (draft.stage === 'loss') {
    all.splice(2, 0, { step: 'details', icon: 'favorite-border', label: 'What would help', value: list(draft.supportNeeds) });
  }
  // Only rows for steps this stage actually has.
  const rows = all.filter((r) => !steps.length || steps.includes(r.step));
  const agreed = !!draft.privacyAcknowledgedAt;

  return (
    <View style={{ gap: 20 }}>
      <StepIntro eyebrow="REVIEW" title="Here’s your MamAmie" body="Tap any row to change it." />

      <SectionCard>
        {rows.map((r, i) => (
          <TouchableOpacity key={`${r.label}${i}`} style={styles.row} onPress={() => goTo(r.step)} activeOpacity={0.8}>
            <View style={styles.rowIcon}><Icon name={r.icon} size={18} color={Colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <T v="labelSm" color={Colors.onSurfaceVariant}>{r.label}</T>
              <T v="labelLg" numberOfLines={2}>{r.value}</T>
            </View>
            <Icon name="edit" size={16} color={Colors.outline} />
          </TouchableOpacity>
        ))}
      </SectionCard>

      <TouchableOpacity
        style={[styles.consent, agreed && { backgroundColor: 'rgba(216,229,183,0.6)' }]}
        onPress={() => set({ privacyAcknowledgedAt: agreed ? null : toDayKey() })}
        activeOpacity={0.85}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
      >
        <View style={[styles.box, agreed && styles.boxOn]}>{agreed && <Icon name="check" size={16} color={Colors.onPrimary} />}</View>
        <View style={{ flex: 1 }}>
          <T v="labelLg">I understand how MamAmie uses my data</T>
          <T v="bodySm" color={Colors.onSurfaceVariant}>
            Answers stay on this device. MamAmie offers general wellness information, not diagnosis or treatment — always follow your care team, and call 112 in an emergency.
          </T>
          <T v="bodySm" color={Colors.primary} style={{ marginTop: 6 }}>
            <T v="bodySm" color={Colors.primary} onPress={() => openLegalPage('privacy')}>Privacy Policy</T>
            {'  ·  '}
            <T v="bodySm" color={Colors.primary} onPress={() => openLegalPage('terms')}>Terms of Use</T>
          </T>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  rowIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  consent: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, alignItems: 'flex-start' },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: Colors.outline, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  boxOn: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
});

