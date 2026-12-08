// Moving between journey stages in one step: "I'm pregnant", "My baby is here", "I've had a loss",
// "Ready to try again". Only the new stage's key date is asked; everything already logged is kept, and
// the tabs, habits and care calendar follow the new stage on their own (see models/stages).
import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Switch } from 'react-native';
import { Colors, Fonts } from '../../constants/theme';
import { Icon, T } from '../../components/ui';
import { ChipGroup, DateField, FieldLabel, PrimaryButton, RadioRow } from '../../components/forms';
import Sheet from '../../components/Sheet';
import { useOnboarding } from '../../stores/onboardingStore';
import { DATING_METHODS, DELIVERY_TYPES, FEEDING_METHODS } from '../../models/onboarding';
import { stageOf } from '../../models/stages';
import { dateLimits } from '../onboarding/validation';
import { toDayKey } from '../../services/dayKey';
import { goTab } from '../../services/navigation';

// Which moves each stage offers, in the order shown.
export const STAGE_MOVES = {
  planning: [{ to: 'pregnant', label: 'I’m pregnant!', icon: 'pregnant-woman' }],
  pregnant: [
    { to: 'postpartum', label: 'My baby is here', icon: 'child-friendly' },
    { to: 'loss', label: 'I’ve had a pregnancy loss', icon: 'local-florist', quiet: true },
  ],
  postpartum: [
    { to: 'planning', label: 'Planning another pregnancy', icon: 'auto-awesome' },
    { to: 'pregnant', label: 'I’m pregnant again', icon: 'pregnant-woman' },
  ],
  loss: [
    { to: 'planning', label: 'I’m ready to try again', icon: 'auto-awesome' },
    { to: 'pregnant', label: 'I’m pregnant again', icon: 'pregnant-woman' },
  ],
};

export function StageChangeSheet({ to, onClose }) {
  const { profile, updateProfile } = useOnboarding();
  const from = stageOf(profile);
  const lim = dateLimits();
  const todayKey = toDayKey();

  // Pregnancy can start from the last period already tracked while planning.
  const [datingMethod, setDatingMethod] = useState(profile?.lastPeriodDate && from === 'planning' ? 'lastPeriod' : 'dueDate');
  const [dueDate, setDueDate] = useState(null);
  const [lastPeriodDate, setLastPeriodDate] = useState(from === 'planning' ? profile?.lastPeriodDate || null : null);
  const [shield, setShield] = useState(from === 'loss' || !!profile?.triggerShield);
  const [birthDate, setBirthDate] = useState(todayKey);
  const [deliveryType, setDeliveryType] = useState(null);
  const [feedingMethod, setFeedingMethod] = useState(null);
  const [lossDate, setLossDate] = useState(null);
  const [trackCycle, setTrackCycle] = useState(true);

  if (!to) return null;

  let title;
  let intro;
  let body;
  let patch;
  let ready = true;

  if (to === 'pregnant') {
    title = from === 'loss' ? 'A new pregnancy' : 'Congratulations!';
    intro = from === 'loss'
      ? 'Feelings can be mixed after a loss, and that’s okay. We’ll go gently.'
      : 'We’ll switch MamAmie to pregnancy: your week, checkups, kick counter and more.';
    ready = datingMethod === 'notSet' || (datingMethod === 'dueDate' ? !!dueDate : !!lastPeriodDate);
    patch = { stage: 'pregnant', datingMethod, dueDate: datingMethod === 'dueDate' ? dueDate : null, lastPeriodDate: datingMethod === 'lastPeriod' ? lastPeriodDate : profile?.lastPeriodDate || null, triggerShield: shield };
    body = (
      <>
        <View style={{ gap: 8 }}>
          {DATING_METHODS.map((m) => (
            <RadioRow key={m.key} title={m.title} subtitle={m.subtitle} selected={datingMethod === m.key} onPress={() => setDatingMethod(m.key)} />
          ))}
        </View>
        {datingMethod === 'dueDate' && <DateField label="Due date" value={dueDate} onChange={setDueDate} minKey={lim.dueDate.min} maxKey={lim.dueDate.max} />}
        {datingMethod === 'lastPeriod' && (
          <DateField label="First day of your last period" value={lastPeriodDate} onChange={setLastPeriodDate} minKey={lim.lastPeriod.min} maxKey={lim.lastPeriod.max} />
        )}
        <ToggleRow
          title="Trigger Shield"
          subtitle="Hide milestones, baby-size cards and kick prompts. Helpful after a loss."
          value={shield}
          onChange={setShield}
        />
      </>
    );
  } else if (to === 'postpartum') {
    title = 'Congratulations on your baby!';
    intro = 'MamAmie will switch to recovery and baby care: feeds, nappies, vaccines and your checkups.';
    ready = !!birthDate;
    patch = { stage: 'postpartum', childbirthDate: birthDate, deliveryType, feedingMethod, triggerShield: false };
    body = (
      <>
        <DateField label="Date of birth" value={birthDate} onChange={setBirthDate} minKey={lim.childbirth.min} maxKey={lim.childbirth.max} />
        <View>
          <FieldLabel optional>How was your baby born?</FieldLabel>
          <ChipGroup single options={DELIVERY_TYPES} value={deliveryType} onToggle={setDeliveryType} />
        </View>
        <View>
          <FieldLabel optional>How are you feeding your baby?</FieldLabel>
          <ChipGroup single options={FEEDING_METHODS} value={feedingMethod} onToggle={setFeedingMethod} />
        </View>
      </>
    );
  } else if (to === 'loss') {
    title = 'We’re so sorry';
    intro = 'MamAmie will hide baby milestones and pregnancy updates and focus on caring for you. Everything you logged is kept.';
    patch = { stage: 'loss', lossDate };
    body = (
      <>
        <DateField label="When did it happen?" optional value={lossDate} onChange={setLossDate} minKey={lim.childbirth.min} maxKey={todayKey} />
        <View style={styles.note}>
          <Icon name="support-agent" size={18} color={Colors.tertiary} />
          <T v="bodySm" style={{ flex: 1 }}>If you have heavy bleeding, fever or severe pain, contact your doctor or call 112 now.</T>
        </View>
      </>
    );
  } else {
    title = from === 'loss' ? 'When you’re ready' : 'Planning another pregnancy';
    intro = 'MamAmie will switch to preparing: your cycle, a preconception checklist and folic acid reminders.';
    patch = { stage: 'planning', trackCycle };
    body = <ToggleRow title="Track my cycle" subtitle="See your next period and fertile window." value={trackCycle} onChange={setTrackCycle} />;
  }

  const confirm = () => {
    if (!ready) return;
    updateProfile(patch);
    onClose();
    goTab('home');
  };

  return (
    <Sheet
      visible
      title={title}
      onClose={onClose}
      footer={<PrimaryButton label={to === 'loss' ? 'Continue' : 'Switch my MamAmie'} icon={to === 'loss' ? 'favorite-border' : 'arrow-forward'} onPress={confirm} disabled={!ready} />}
    >
      <T v="bodyMd" color={Colors.onSurfaceVariant}>{intro}</T>
      {body}
    </Sheet>
  );
}

function ToggleRow({ title, subtitle, value, onChange }) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <T v="labelLg">{title}</T>
        <T v="bodySm" color={Colors.onSurfaceVariant}>{subtitle}</T>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: Colors.primaryContainer, false: Colors.surfaceContainerHigh }}
        thumbColor={value ? Colors.primary : '#fff'}
        accessibilityLabel={title}
      />
    </View>
  );
}

// A row of stage moves (Profile shows all of them; other places show one).
export function StageMoveButtons({ moves, onPick }) {
  return (
    <View style={{ gap: 8 }}>
      {moves.map((m) => (
        <TouchableOpacity key={m.to} style={[styles.move, m.quiet && styles.quiet]} onPress={() => onPick(m.to)} activeOpacity={0.85} accessibilityRole="button">
          <Icon name={m.icon} size={20} color={m.quiet ? Colors.tertiary : Colors.primary} />
          <T v="labelLg" style={{ flex: 1, fontFamily: Fonts.semibold }}>{m.label}</T>
          <Icon name="chevron-right" size={20} color={Colors.outline} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: Colors.tertiaryFixed },
  move: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: Colors.primaryFixed },
  quiet: { backgroundColor: Colors.surfaceContainerLow },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 24, backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1.5, borderColor: Colors.primaryFixed },
  nextIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
});

// Home's nudge for the next stage: a positive test while planning, or the birth late in pregnancy.
export function NextStageCard({ profile, preg, onPick }) {
  const stage = stageOf(profile);
  let move = null;
  let prompt = null;
  if (stage === 'planning') {
    move = STAGE_MOVES.planning[0];
    prompt = 'Got a positive test?';
  } else if (stage === 'pregnant' && (!preg || preg.week >= 30)) {
    move = STAGE_MOVES.pregnant[0];
    prompt = 'Has your baby arrived?';
  }
  if (!move) return null;
  return (
    <TouchableOpacity style={styles.next} onPress={() => onPick(move.to)} activeOpacity={0.85} accessibilityRole="button">
      <View style={styles.nextIcon}><Icon name={move.icon} size={22} color={Colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <T v="labelSm" color={Colors.onSurfaceVariant}>{prompt}</T>
        <T v="labelLg">{move.label}</T>
      </View>
      <Icon name="chevron-right" size={22} color={Colors.primary} />
    </TouchableOpacity>
  );
}
