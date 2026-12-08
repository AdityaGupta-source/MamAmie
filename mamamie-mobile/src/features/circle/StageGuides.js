// Circle content for planning a pregnancy and for pregnancy. Checklists are saved on the device.
// Medical points follow common WHO / ACOG / Indian MoHFW guidance and say when to see a doctor.
import React from 'react';
import { View, TouchableOpacity, StyleSheet, TextInput } from 'react-native';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { Columns } from '../../components/layout';
import { usePersistentState } from '../../stores/usePersistentState';
import { cycleStatus } from '../../services/cycle';
import { pregnancyStatus } from '../../services/pregnancyDating';
import CycleCard from '../cycle/CycleCard';

const PRECONCEPTION = [
  { id: 'checkup', title: 'Book a preconception checkup', sub: 'Review your health, history and any medicines' },
  { id: 'folic', title: 'Start 400 mcg folic acid daily', sub: 'Ideally at least one month before trying' },
  { id: 'bloods', title: 'Blood tests', sub: 'Haemoglobin, blood group, thyroid, blood sugar' },
  { id: 'vaccines', title: 'Check vaccinations', sub: 'Rubella and hepatitis B are often checked before pregnancy' },
  { id: 'meds', title: 'Review regular medicines', sub: 'Some need changing before pregnancy; never stop one on your own' },
  { id: 'conditions', title: 'Get long-term conditions under control', sub: 'Diabetes, thyroid or blood pressure' },
  { id: 'dental', title: 'Dental check-up', sub: 'Gum health matters in pregnancy' },
  { id: 'habits', title: 'Stop smoking and alcohol', sub: 'Both lower fertility; your partner’s habits count too' },
  { id: 'weight', title: 'Aim for a healthy weight', sub: 'Balanced meals and regular movement' },
  { id: 'partner', title: 'Partner health check', sub: 'Sperm health responds to diet, heat and smoking' },
];

const HOSPITAL_BAG = [
  { id: 'docs', title: 'ID, insurance and all pregnancy reports', sub: 'Keep copies in your Vault too' },
  { id: 'clothes', title: 'Loose clothes, nightwear and slippers', sub: 'Front-opening tops help with feeding' },
  { id: 'pads', title: 'Maternity pads and comfortable underwear', sub: 'Several days’ worth' },
  { id: 'feeding', title: 'Feeding bras and breast pads', sub: '' },
  { id: 'toiletries', title: 'Toiletries, towel and lip balm', sub: '' },
  { id: 'baby_clothes', title: 'Baby clothes, cap, socks and a blanket', sub: 'Soft cotton, a few sets' },
  { id: 'nappies', title: 'Newborn nappies and soft wipes', sub: '' },
  { id: 'charger', title: 'Phone charger and snacks', sub: 'Long cable, water bottle' },
  { id: 'car_seat', title: 'Transport home arranged', sub: 'A fitted car seat if travelling by car' },
];

const LABOUR_SIGNS = [
  'Regular contractions that get stronger and closer together',
  'Your waters break, or you leak fluid',
  'A “show”: sticky pink or brown mucus',
  'Strong lower back ache that comes and goes',
];

const URGENT_SIGNS = [
  'Bleeding from the vagina',
  'Your baby moving less than usual, or not at all',
  'Severe headache, blurred vision or sudden swelling of face or hands',
  'Fever, or pain that does not settle',
  'Waters breaking before 37 weeks',
];

function Checklist({ storageKey, items, title, icon, intro }) {
  const [done, setDone] = usePersistentState(storageKey, {});
  const count = items.filter((i) => done[i.id]).length;
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={[styles.row8, { flex: 1 }]}>
          <Icon name={icon} size={20} color={Colors.primary} />
          <T v="headlineSm" style={{ flex: 1 }}>{title}</T>
        </View>
        <Pill label={`${count}/${items.length}`} bg={count === items.length ? Colors.secondaryContainer : Colors.primaryFixed} color={count === items.length ? Colors.onSecondaryContainer : Colors.primary} />
      </View>
      {intro ? <T v="bodySm" color={Colors.onSurfaceVariant}>{intro}</T> : null}
      <View style={{ gap: 8 }}>
        {items.map((item) => {
          const on = !!done[item.id];
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.checkRow}
              onPress={() => setDone((d) => ({ ...d, [item.id]: !on }))}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <View style={[styles.check, on && styles.checkOn]}>{on && <Icon name="check" size={16} color={Colors.onSecondaryContainer} />}</View>
              <View style={{ flex: 1 }}>
                <T v="labelLg" color={on ? Colors.onSurfaceVariant : Colors.onSurface} style={on && styles.struck}>{item.title}</T>
                {item.sub ? <T v="bodySm" color={Colors.onSurfaceVariant}>{item.sub}</T> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function InfoList({ title, icon, items, tone = 'neutral', intro }) {
  const urgent = tone === 'urgent';
  return (
    <View style={[styles.card, urgent && { backgroundColor: Colors.errorContainer }]}>
      <View style={styles.row8}>
        <Icon name={icon} size={20} color={urgent ? Colors.error : Colors.primary} />
        <T v="headlineSm" color={urgent ? Colors.onErrorContainer : Colors.onSurface} style={{ flex: 1 }}>{title}</T>
      </View>
      {intro ? <T v="bodySm" color={urgent ? Colors.onErrorContainer : Colors.onSurfaceVariant}>{intro}</T> : null}
      <View style={{ gap: 6 }}>
        {items.map((t) => (
          <View key={t} style={styles.bullet}>
            <View style={[styles.dot, urgent && { backgroundColor: Colors.error }]} />
            <T v="bodySm" color={urgent ? Colors.onErrorContainer : Colors.onSurface} style={{ flex: 1 }}>{t}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

export function PlanningGuide({ profile }) {
  const cycle = cycleStatus(profile);
  return (
    <Columns>
      <View style={styles.hero}>
        <Pill label="Preconception" icon="auto-awesome" bg={Colors.secondaryContainer} color={Colors.onSecondaryContainer} />
        <T v="headlineLg">Getting ready, gently</T>
        <T v="bodyMd" color={Colors.onSurfaceVariant}>
          The months before pregnancy are a chance to build health for you and a future baby. Tick things off at your own pace.
        </T>
      </View>

      <Checklist storageKey="preconception_done" items={PRECONCEPTION} title="Preconception checklist" icon="checklist" />

      <CycleCard />

      <InfoList
        title="Fertility basics"
        icon="eco"
        items={[
          'The fertile window is the five days before ovulation and the day itself.',
          'Sex every two to three days through the cycle covers it without needing exact timing.',
          cycle ? `Your next estimated fertile window starts ${cycle.daysToFertile > 0 ? `in ${cycle.daysToFertile} days` : 'now'}.` : 'Track your cycle to see your estimated fertile window.',
          'Most couples conceive within a year of trying.',
        ]}
      />

      <InfoList
        title="When to see a doctor"
        icon="medical-services"
        intro="Ask for a fertility check if:"
        items={[
          'You are under 35 and have been trying for 12 months',
          'You are 35 or over and have been trying for 6 months',
          'Your periods are very irregular, very painful or absent',
          'You or your partner have a known condition that affects fertility',
        ]}
      />
    </Columns>
  );
}

export function PregnancyGuide({ profile, updateProfile }) {
  const preg = pregnancyStatus(profile);
  const [plan, setPlan] = usePersistentState('birth_preferences', '');
  const late = preg && preg.week >= 28;
  return (
    <Columns>
      <View style={styles.hero}>
        <Pill label={preg ? `Week ${preg.week}` : 'Pregnancy'} icon="pregnant-woman" bg={Colors.primaryFixed} color={Colors.primary} />
        <T v="headlineLg">{late ? 'Getting ready to meet your baby' : 'Preparing for birth'}</T>
        <T v="bodyMd" color={Colors.onSurfaceVariant}>
          {late
            ? 'Pack your bag, note your birth preferences and know when to head to hospital.'
            : 'There’s time. Start thinking about where you’ll give birth and who will support you.'}
        </T>
      </View>

      <InfoList title="Call your doctor or go to hospital now if you notice" icon="warning" tone="urgent" items={URGENT_SIGNS} />

      <Checklist storageKey="hospital_bag_done" items={HOSPITAL_BAG} title="Hospital bag" icon="luggage" intro={late ? 'Aim to have it packed by week 36.' : 'Many people pack it in the third trimester.'} />

      <InfoList title="Signs labour may be starting" icon="schedule" items={LABOUR_SIGNS} intro="Call your hospital when contractions come about every 5 minutes, last about a minute, for an hour, or sooner if your doctor advised it." />

      <View style={styles.card}>
        <View style={styles.row8}>
          <Icon name="edit-note" size={20} color={Colors.primary} />
          <T v="headlineSm">My birth preferences</T>
        </View>
        <T v="bodySm" color={Colors.onSurfaceVariant}>Who you want with you, pain relief, feeding plans. Share it with your doctor; plans can change on the day.</T>
        <TextInput
          value={plan}
          onChangeText={setPlan}
          multiline
          placeholder="Write freely…"
          placeholderTextColor="rgba(83,67,68,0.7)"
          style={styles.input}
        />
        <T v="labelSm" color={Colors.onSurfaceVariant} style={{ alignSelf: 'flex-end' }}>Saved on this device</T>
      </View>

      {/* For a pregnancy after a loss: hides milestones and baby-size comparisons. */}
      <TouchableOpacity
        style={[styles.card, styles.row8]}
        onPress={() => updateProfile?.({ triggerShield: !profile?.triggerShield })}
        activeOpacity={0.85}
        accessibilityRole="switch"
        accessibilityState={{ checked: !!profile?.triggerShield }}
      >
        <Icon name={profile?.triggerShield ? 'verified-user' : 'shield'} size={22} color={Colors.tertiary} />
        <View style={{ flex: 1 }}>
          <T v="labelLg">Trigger Shield</T>
          <T v="bodySm" color={Colors.onSurfaceVariant}>Pregnant after a loss? Hide milestones, baby-size cards and kick prompts.</T>
        </View>
        <Pill label={profile?.triggerShield ? 'ON' : 'OFF'} bg={profile?.triggerShield ? Colors.tertiaryFixed : Colors.surfaceContainer} color={profile?.triggerShield ? Colors.onTertiaryFixed : Colors.onSurfaceVariant} />
      </TouchableOpacity>
    </Columns>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 24, borderRadius: Radius.lg, backgroundColor: Colors.surfaceContainerLowest, gap: 8 },
  card: { padding: 20, borderRadius: Radius.lg, backgroundColor: Colors.surfaceContainerLowest, gap: 12 },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: Colors.outlineVariant, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: Colors.secondaryContainer, borderColor: Colors.secondaryContainer },
  struck: { textDecorationLine: 'line-through' },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary, marginTop: 8 },
  input: { minHeight: 110, padding: 14, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, fontFamily: Fonts.regular, fontSize: 15, color: Colors.onSurface, textAlignVertical: 'top' },
});
