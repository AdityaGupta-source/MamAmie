import React, { useEffect, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, TextInput, Linking, Pressable } from 'react-native';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { usePersistentState } from '../../stores/usePersistentState';
import { useOnboarding } from '../../stores/onboardingStore';
import { postpartumStatus } from '../../services/pregnancyDating';
import { toDayKey, formatDayKey, daysBetween } from '../../services/dayKey';
import { STANDARD_INDIAN_UIP_SCHEDULE, generateUipSchedule } from '../../services/vaccinationScheduler';
import { Icon, T, Pill } from '../../components/ui';
import { Columns, usePageStyle } from '../../components/layout';
import { stageOf } from '../../models/stages';
import { PlanningGuide, PregnancyGuide } from './StageGuides';
import { STAGE_MOVES, StageChangeSheet, StageMoveButtons } from '../stage/StageChange';

const cardShadow = {
  shadowColor: '#2d3a47',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.06,
  shadowRadius: 20,
  elevation: 2,
};

const LOCHIA = [
  { key: 'Rubra', color: Colors.primary },
  { key: 'Serosa', color: Colors.primaryFixedDim },
  { key: 'Alba', color: Colors.secondaryFixed },
  { key: 'Spotting', color: Colors.surfaceContainerHigh },
];

const MOODS = [
  { key: 'Heavy & Quiet', color: Colors.tertiaryFixedDim },
  { key: 'Numb or Distant', color: Colors.secondaryFixed },
  { key: 'Tender Waves', color: Colors.surfaceVariant },
  { key: 'Gentle Glimmers', color: Colors.primaryFixedDim },
];

const BODY_CHECK = [
  { key: 'bleeding', icon: 'water-drop', iconColor: Colors.primary, title: 'Bleeding', levels: ['None', 'Spotting', 'Light', 'Heavy'] },
  { key: 'cramping', icon: 'healing', iconColor: Colors.tertiary, title: 'Cramping', levels: ['None', 'Mild', 'Strong'] },
  { key: 'energy', icon: 'battery-charging-full', iconColor: Colors.secondary, title: 'Energy', levels: ['Low', 'Okay', 'Good'] },
];

const BREATH = [
  { label: 'Breathe in…', ms: 4000 },
  { label: 'Hold…', ms: 4000 },
  { label: 'Breathe out slowly…', ms: 6000 },
];

const comfortLabel = (v) => (v <= 2 ? 'Calm' : v <= 4 ? 'Mild Soreness' : v <= 7 ? 'Moderate' : 'Call your doctor');

// "40 min ago", "2 h 5 min ago".
function sinceLabel(at, now) {
  const m = Math.max(0, Math.round((now - at) / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h >= 24 ? 'over a day ago' : `${h} h ${m % 60} min ago`;
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// One guide per journey stage: preconception, birth preparation, postpartum recovery and baby care,
// or quiet support after a loss.
export default function CircleScreen({ amber, setAmber }) {
  const { profile, updateProfile } = useOnboarding();
  const page = usePageStyle();
  const stage = stageOf(profile);

  return (
    <ScrollView contentContainerStyle={[styles.scroll, page]} showsVerticalScrollIndicator={false}>
      {stage === 'planning' && <PlanningGuide profile={profile} />}
      {stage === 'pregnant' && <PregnancyGuide profile={profile} updateProfile={updateProfile} />}
      {stage === 'postpartum' && <Postpartum amber={amber} setAmber={setAmber} profile={profile} />}
      {stage === 'loss' && <LossSupport profile={profile} />}
    </ScrollView>
  );
}

function FeedBtn({ active, onPress, title, value, status, statusIcon }) {
  return (
    <TouchableOpacity style={[styles.feedBtn, active && { backgroundColor: Colors.primaryFixed }]} onPress={onPress} activeOpacity={0.85}>
      <T v="labelMd" color={active ? Colors.onPrimaryFixed : Colors.onSurface} style={{ fontFamily: Fonts.medium }}>{title}</T>
      <T v="headlineMd" color={active ? Colors.onPrimaryFixed : Colors.onSurface} style={{ marginTop: 2 }}>{value}</T>
      <View style={[styles.row4, { marginTop: 4 }]}>
        <Icon name={statusIcon} size={13} color={active ? Colors.onPrimaryFixed : Colors.onSurfaceVariant} />
        <T v="labelSm" color={active ? Colors.onPrimaryFixed : Colors.onSurfaceVariant}>{status}</T>
      </View>
    </TouchableOpacity>
  );
}

function Postpartum({ amber, setAmber, profile }) {
  const post = postpartumStatus(profile, toDayKey());
  const [birthDateInput, setBirthDateInput] = usePersistentState('newborn_birth_date', '');
  const [uipDone, setUipDone] = usePersistentState('uip_vaccines_done', {});
  const uipList = generateUipSchedule(birthDateInput || profile?.childbirthDate);
  // Everything starts empty: today's feeds and nappies, and the user's own healing check-in.
  const todayKey = toDayKey();
  const [feedSaved, setFeed] = usePersistentState('feeding_today', { day: todayKey, left: 0, right: 0, bottle: 0, active: 'left', runningSince: null, lastAt: null });
  const [diaperSaved, setDiapers] = usePersistentState('diapers_today', { day: todayKey, wet: 0, dirty: 0 });
  const [lochia, setLochia] = usePersistentState('lochia_check', null);
  const [comfort, setComfort] = usePersistentState('comfort_check', null);
  // A new day starts fresh counts (the last feed time carries over).
  const feed = feedSaved.day === todayKey || feedSaved.runningSince ? feedSaved : { ...feedSaved, day: todayKey, left: 0, right: 0, bottle: 0 };
  const diapers = diaperSaved.day === todayKey ? diaperSaved : { day: todayKey, wet: 0, dirty: 0 };
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!feed.runningSince) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [feed.runningSince]);

  const liveSecs = (side) =>
    feed[side] + (feed.runningSince && feed.active === side ? Math.max(0, Math.floor((now - feed.runningSince) / 1000)) : 0);

  const stopRunning = (f, at) =>
    f.runningSince ? { ...f, [f.active]: f[f.active] + Math.max(0, Math.floor((at - f.runningSince) / 1000)), runningSince: null, lastAt: at } : f;

  const toggleTimer = () => {
    const at = Date.now();
    setNow(at);
    setFeed(() => (feed.runningSince ? stopRunning(feed, at) : feed.active === 'bottle' ? { ...feed, bottle: feed.bottle + 30, lastAt: at } : { ...feed, runningSince: at }));
  };

  const pick = (side) => {
    const at = Date.now();
    setNow(at);
    setFeed(() => ({ ...stopRunning(feed, at), active: side }));
  };

  const sideLabel = feed.active === 'left' ? 'Left' : 'Right';
  const actionLabel =
    feed.active === 'bottle'
      ? 'Log +30 ml Bottle'
      : feed.runningSince
        ? `Pause ${sideLabel} Session`
        : `Resume ${sideLabel} Session`;

  return (
    <Columns>
      {/* Hero */}
      <View style={styles.card}>
        <View style={[styles.rowBetween, { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Pill
              label={post ? `Day ${post.days} • Week ${post.week}` : 'Fourth Trimester'}
              dot={Colors.secondary}
              bg={Colors.secondaryContainer}
              color={Colors.onSecondaryContainer}
            />
            <T v="headlineLg" style={{ paddingTop: 4 }}>Gentle Restoration</T>
            <T v="bodySm" color={Colors.onSurfaceVariant}>Your body is healing after birth. Rest whenever you can, and accept help.</T>
          </View>
          <TouchableOpacity
            style={[styles.amberBtn, amber && { backgroundColor: '#ffe2b8' }]}
            onPress={() => setAmber(!amber)}
            accessibilityLabel="Amber night feed glow"
          >
            <Icon name="nightlight" size={22} color={Colors.tertiary} />
            <T v="labelSm" color={Colors.onSurfaceVariant} style={{ fontSize: 9, fontFamily: Fonts.semibold }}>Night</T>
          </TouchableOpacity>
        </View>
        <View style={styles.checkpoint}>
          <Icon name="verified" size={18} color={Colors.secondary} />
          <T v="labelSm" color={Colors.onSurfaceVariant} style={{ flex: 1 }}>
            {!post
              ? 'Add your baby’s birth date in your profile to pace these tips.'
              : post.week < 6
                ? `Early recovery: week ${post.week + 1} of about 6. Avoid heavy lifting and strenuous exercise for now.`
                : 'Past the first six weeks. Your 6-week checkup is the time to ask about exercise and contraception.'}
          </T>
        </View>
      </View>

      {/* Feeding */}
      <View style={[styles.card, { gap: 16 }]}>
        <View style={styles.rowBetween}>
          <View style={styles.row8}>
            <Icon name="baby-changing-station" size={22} color={Colors.primary} />
            <T v="headlineSm">Feeding Tracker</T>
          </View>
          <Pill label={feed.lastAt ? `Last: ${sinceLabel(feed.lastAt, now)}` : 'No feeds yet'} bg="rgba(216,229,183,0.6)" color={Colors.secondary} />
        </View>
        <View style={styles.row8}>
          <FeedBtn
            active={feed.active === 'left'}
            onPress={() => pick('left')}
            title="Left Breast"
            value={mmss(liveSecs('left'))}
            status={feed.runningSince && feed.active === 'left' ? 'Running' : feed.active === 'left' ? 'Paused' : 'Logged'}
            statusIcon={feed.runningSince && feed.active === 'left' ? 'timer' : feed.active === 'left' ? 'pause-circle-outline' : 'check'}
          />
          <FeedBtn
            active={feed.active === 'right'}
            onPress={() => pick('right')}
            title="Right Breast"
            value={mmss(liveSecs('right'))}
            status={feed.runningSince && feed.active === 'right' ? 'Running' : feed.active === 'right' ? 'Paused' : 'Logged'}
            statusIcon={feed.runningSince && feed.active === 'right' ? 'timer' : feed.active === 'right' ? 'pause-circle-outline' : 'check'}
          />
          <FeedBtn active={feed.active === 'bottle'} onPress={() => pick('bottle')} title="Bottle Feed" value={`${feed.bottle} ml`} status="Expressed" statusIcon="tune" />
        </View>
        <View style={styles.row8}>
          <TouchableOpacity style={styles.mainAction} onPress={toggleTimer} activeOpacity={0.85}>
            <Icon name={feed.runningSince ? 'pause' : feed.active === 'bottle' ? 'add' : 'play-arrow'} size={20} color={Colors.onPrimary} />
            <T v="labelLg" color={Colors.onPrimary}>{actionLabel}</T>
          </TouchableOpacity>
        </View>
      </View>

      {/* Diapers */}
      <View style={[styles.card, { gap: 12 }]}>
        <View style={styles.rowBetween}>
          <T v="headlineSm">Diaper Log</T>
          <T v="labelSm" color={Colors.onSurfaceVariant}>
            Today: {diapers.wet} wet{diapers.wet >= 6 ? ' (6+ is a good sign)' : ''}
          </T>
        </View>
        <View style={styles.row12}>
          {[
            { key: 'wet', title: 'Wet Diaper', note: 'Pale or clear is normal', dot: Colors.surfaceVariant, noteColor: Colors.secondary },
            { key: 'dirty', title: 'Dirty Diaper', note: 'Mustard-yellow is normal', dot: Colors.secondary, noteColor: Colors.onSecondaryContainer },
          ].map((d) => (
            <View key={d.key} style={styles.diaper}>
              <View style={styles.rowBetween}>
                <View style={styles.row6}>
                  <View style={[styles.dot10, { backgroundColor: d.dot }]} />
                  <T v="labelMd" style={{ fontFamily: Fonts.medium }}>{d.title}</T>
                </View>
              </View>
              <T v="labelSm" color={d.noteColor} style={{ marginTop: 2 }}>{d.note}</T>
              <View style={[styles.rowBetween, { marginTop: 12 }]}>
                <TouchableOpacity
                  style={[styles.counterBtn, { backgroundColor: Colors.surfaceContainer }]}
                  onPress={() => setDiapers({ ...diapers, [d.key]: Math.max(0, diapers[d.key] - 1) })}
                  accessibilityLabel={`Remove ${d.title}`}
                >
                  <Icon name="remove" size={18} />
                </TouchableOpacity>
                <T v="headlineLg" style={{ fontFamily: Fonts.semibold }}>{diapers[d.key]}</T>
                <TouchableOpacity
                  style={[styles.counterBtn, { backgroundColor: Colors.secondaryContainer }]}
                  onPress={() => setDiapers({ ...diapers, [d.key]: diapers[d.key] + 1 })}
                  accessibilityLabel={`Add ${d.title}`}
                >
                  <Icon name="add" size={18} color={Colors.onSecondaryContainer} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Healing check */}
      <View style={[styles.card, { gap: 16 }]}>
        <View style={styles.rowBetween}>
          <View>
            <T v="headlineSm">Maternal Healing Check</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>{lochia ? `Bleeding today: ${lochia}` : 'How is your bleeding today?'}</T>
          </View>
          <Icon name="monitor-heart" size={20} color={Colors.primary} />
        </View>
        <View style={{ gap: 8 }}>
          <T v="labelSm" color={Colors.onSurfaceVariant}>Lochia Discharge Profile</T>
          <View style={styles.row8}>
            {LOCHIA.map((l) => {
              const active = lochia === l.key;
              return (
                <TouchableOpacity key={l.key} style={[styles.lochia, active && { backgroundColor: Colors.primaryFixed }]} onPress={() => setLochia(l.key)} activeOpacity={0.85}>
                  <View style={[styles.dot12, { backgroundColor: l.color, marginBottom: 4 }]} />
                  <T v="labelSm" color={active ? Colors.onPrimaryFixed : Colors.onSurface}>{l.key}</T>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        <View style={styles.comfortBox}>
          <View style={styles.rowBetween}>
            <T v="labelMd" style={{ fontFamily: Fonts.medium, flex: 1 }}>Perineal & Abdominal Comfort</T>
            <T v="labelSm" color={comfort >= 8 ? Colors.error : Colors.secondary} style={{ fontFamily: Fonts.semibold }}>
              {comfort ? `${comfortLabel(comfort)} (${comfort}/10)` : 'Not rated'}
            </T>
          </View>
          <View style={styles.slider}>
            {Array.from({ length: 10 }).map((_, i) => (
              <Pressable key={i} style={styles.sliderHit} onPress={() => setComfort(i + 1)} accessibilityLabel={`Comfort ${i + 1}`}>
                <View style={[styles.sliderSeg, { backgroundColor: i < (comfort || 0) ? Colors.primary : Colors.surfaceContainer }]} />
                {i + 1 === comfort && <View style={styles.thumb} />}
              </Pressable>
            ))}
          </View>
          <View style={styles.rowBetween}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Completely Calm</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Moderate</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Call your doctor</T>
          </View>
        </View>
      </View>
      {/* Newborn & India UIP Vaccinations (Phase 10) */}
      <View style={[styles.card, { gap: 12 }]}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <T v="headlineSm">Newborn & India UIP Vaccines</T>
            <T v="bodySm" color={Colors.onSurfaceVariant}>
              {uipList.length ? 'Tap a vaccine to mark administered' : 'Enter baby’s birth date (YYYY-MM-DD) to generate schedule'}
            </T>
          </View>
          <Pill label={`${uipList.filter((v) => uipDone?.[v.id]).length}/${uipList.length || STANDARD_INDIAN_UIP_SCHEDULE.length}`} bg={Colors.secondaryContainer} color={Colors.onSecondaryContainer} />
        </View>
        <TextInput
          value={birthDateInput}
          onChangeText={setBirthDateInput}
          placeholder={profile?.childbirthDate ? `Baby born ${profile.childbirthDate} (change if needed)` : 'Baby birth date (YYYY-MM-DD)'}
          placeholderTextColor="rgba(83,67,68,0.6)"
          style={[styles.input, { minHeight: 40, backgroundColor: Colors.surfaceContainerLow, borderRadius: 12, paddingHorizontal: 12 }]}
        />
        {uipList.map((v) => {
          const done = !!uipDone?.[v.id];
          return (
            <TouchableOpacity
              key={v.id}
              style={[styles.compassRow, { paddingVertical: 8 }]}
              onPress={() => setUipDone((prev) => ({ ...(prev || {}), [v.id]: !done }))}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <T v="labelMd" style={done && { textDecorationLine: 'line-through', color: Colors.onSurfaceVariant }}>{v.vaccineName}</T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>
                  {v.ageLabel} • Due {formatDayKey(v.dueDayKey, { short: true })}
                </T>
                <T v="labelSm" color={Colors.onSurfaceVariant}>{v.notes}</T>
              </View>
              <Icon name={done ? 'check-circle' : 'radio-button-unchecked'} size={20} color={done ? Colors.secondary : Colors.outlineVariant} />
            </TouchableOpacity>
          );
        })}
      </View>
    </Columns>
  );
}

function LossSupport({ profile }) {
  const [mood, setMood] = usePersistentState('heart_mood', null);
  const [note, setNote] = usePersistentState('heart_note', '');
  const [playing, setPlaying] = useState(false);
  const [breath, setBreath] = useState(0);
  const [bodySaved, setBody] = usePersistentState('loss_body_check', {});
  const [moveTo, setMoveTo] = useState(null);
  const bodyToday = bodySaved.day === toDayKey() ? bodySaved : {};

  // Steps through in, hold and out while the breathing exercise runs.
  useEffect(() => {
    if (!playing) return;
    let step = 0;
    let timer;
    const next = () => {
      timer = setTimeout(() => {
        step = (step + 1) % BREATH.length;
        setBreath(step);
        next();
      }, BREATH[step].ms);
    };
    next();
    return () => clearTimeout(timer);
  }, [playing]);
  const days = profile?.lossDate ? Math.max(0, daysBetween(profile.lossDate, toDayKey())) : null;

  return (
    <Columns>
      <View style={styles.card}>
        <View style={{ gap: 6 }}>
          <Pill label="Gentle Sanctuary" icon="favorite" bg={Colors.tertiaryFixed} color={Colors.onTertiaryFixed} />
          <T v="headlineLg">Here with you in quiet space</T>
          <T v="bodyMd" color={Colors.onSurfaceVariant}>
            Take all the time you need. Your body and heart are navigating deep waters, and every feeling is welcome here.
          </T>
        </View>
        <View style={[styles.checkpoint, { padding: 14, borderRadius: 16 }]}>
          <Icon name="verified-user" size={20} color={Colors.tertiary} />
          <View style={{ flex: 1 }}>
            <T v="labelMd" style={{ fontFamily: Fonts.medium }}>Baby milestones are hidden</T>
            <T v="bodySm" color={Colors.onSurfaceVariant} style={{ fontSize: 12 }}>
              No size comparisons, kick prompts or pregnancy updates anywhere in the app, including AI answers.
            </T>
          </View>
        </View>
      </View>

      <View style={[styles.card, { gap: 16 }]}>
        <View style={styles.rowBetween}>
          <T v="headlineSm" style={{ flex: 1 }}>How is your heart feeling today?</T>
          <Icon name="self-improvement" size={18} color={Colors.tertiary} />
        </View>
        <View style={styles.moodGrid}>
          {MOODS.map((m) => {
            const active = mood === m.key;
            return (
              <TouchableOpacity key={m.key} style={[styles.mood, active && { backgroundColor: Colors.tertiaryFixed }]} onPress={() => setMood(m.key)} activeOpacity={0.85}>
                <View style={[styles.dot14, { backgroundColor: m.color }]} />
                <T v="labelMd" style={{ fontFamily: Fonts.medium }}>{m.key}</T>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.noteBox}>
          <TextInput
            value={note}
            onChangeText={setNote}
            multiline
            placeholder="Write softly for your eyes only, or leave blank..."
            placeholderTextColor="rgba(83,67,68,0.7)"
            style={styles.input}
          />
          <T v="labelSm" color={Colors.onSurfaceVariant} style={{ alignSelf: 'flex-end' }}>Saved privately on this device</T>
        </View>
      </View>

      <View style={[styles.card, { gap: 14 }]}>
        <View style={styles.rowBetween}>
          <T v="headlineSm">Body check-in</T>
          {days != null && <T v="labelSm" color={Colors.onSurfaceVariant}>Day {days + 1}</T>}
        </View>
        <T v="bodySm" color={Colors.onSurfaceVariant}>How is your body today? Tap what fits. Saved on this device.</T>
        {BODY_CHECK.map((r) => (
          <View key={r.key} style={{ gap: 8 }}>
            <View style={styles.row8}>
              <Icon name={r.icon} size={20} color={r.iconColor} />
              <T v="labelMd" style={{ fontFamily: Fonts.medium }}>{r.title}</T>
            </View>
            <View style={styles.row6}>
              {r.levels.map((lvl) => {
                const on = bodyToday[r.key] === lvl;
                return (
                  <TouchableOpacity key={lvl} style={[styles.levelChip, on && styles.levelChipOn]} onPress={() => setBody({ ...bodyToday, day: toDayKey(), [r.key]: lvl })}>
                    <T v="labelSm" color={on ? Colors.onTertiaryFixed : Colors.onSurfaceVariant}>{lvl}</T>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
        {bodyToday.bleeding === 'Heavy' && (
          <T v="bodySm" color={Colors.error}>Heavy bleeding (a pad soaked in an hour) needs a doctor straight away.</T>
        )}
      </View>

      <View style={[styles.card, styles.rowBetween]}>
        <View style={[styles.row12, { flex: 1 }]}>
          <TouchableOpacity
            style={styles.playBtn}
            onPress={() => {
              setBreath(0);
              setPlaying((p) => !p);
            }}
            accessibilityLabel={playing ? 'Stop breathing exercise' : 'Start breathing exercise'}
          >
            <Icon name={playing ? 'pause' : 'play-arrow'} size={24} color={Colors.onTertiary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <T v="headlineSm">{playing ? BREATH[breath].label : 'Slow breathing'}</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>{playing ? 'Follow the words. Stop any time.' : 'In for 4, hold for 4, out for 6'}</T>
          </View>
        </View>
        <Icon name="air" size={20} color={playing ? Colors.tertiary : Colors.onSurfaceVariant} />
      </View>

      <View style={[styles.card, { gap: 12 }]}>
        <T v="headlineSm">Your body as it heals</T>
        {[
          'Bleeding and cramping usually settle within one to two weeks.',
          'Your period often returns within four to eight weeks.',
          'A follow-up visit lets your doctor check you are recovering well.',
          'There is no rush to decide anything about a future pregnancy. Your doctor can advise when your body is ready.',
        ].map((t) => (
          <View key={t} style={[styles.row8, { alignItems: 'flex-start' }]}>
            <Icon name="eco" size={16} color={Colors.secondary} style={{ marginTop: 2 }} />
            <T v="bodySm" style={{ flex: 1 }}>{t}</T>
          </View>
        ))}
        <View style={[styles.checkpoint, { padding: 12, borderRadius: 16, backgroundColor: Colors.errorContainer }]}>
          <Icon name="warning" size={18} color={Colors.error} />
          <T v="bodySm" color={Colors.onErrorContainer} style={{ flex: 1 }}>
            Heavy bleeding (a pad soaked in an hour), fever, or severe pain needs a doctor straight away.
          </T>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: Colors.tertiaryFixed, gap: 12 }]}>
        <View>
          <T v="labelMd" color={Colors.onTertiaryFixed} style={{ letterSpacing: 1 }}>YOU DON’T HAVE TO CARRY THIS ALONE</T>
          <T v="headlineMd" color={Colors.onTertiaryFixed} style={{ marginTop: 2 }}>Talk to someone</T>
          <T v="bodySm" color={Colors.onTertiaryFixedVariant} style={{ marginTop: 4 }}>
            Tele-MANAS is India’s free, confidential mental health helpline, open 24 hours in many languages. Talking to your doctor, a counsellor or someone you trust helps too.
          </T>
        </View>
        <TouchableOpacity style={[styles.netBtn, { backgroundColor: Colors.onTertiary, alignSelf: 'flex-start' }]} onPress={() => Linking.openURL('tel:14416').catch(() => {})}>
          <Icon name="phone-in-talk" size={18} color={Colors.tertiary} />
          <T v="labelMd" color={Colors.onTertiaryFixed}>Call Tele-MANAS 14416</T>
        </TouchableOpacity>
      </View>
      <View style={[styles.card, { gap: 12 }]}>
        <T v="headlineSm">When you’re ready</T>
        <T v="bodySm" color={Colors.onSurfaceVariant}>There’s no timeline. Whenever you feel ready, MamAmie can move with you.</T>
        <StageMoveButtons moves={STAGE_MOVES.loss} onPick={setMoveTo} />
      </View>
      {moveTo && <StageChangeSheet to={moveTo} onClose={() => setMoveTo(null)} />}
    </Columns>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, gap: 24 },
  row4: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row12: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dot10: { width: 10, height: 10, borderRadius: 5 },
  dot12: { width: 12, height: 12, borderRadius: 6 },
  dot14: { width: 14, height: 14, borderRadius: 7 },
  card: { backgroundColor: Colors.surfaceContainerLowest, borderRadius: Radius.lg, padding: 24, ...cardShadow },
  amberBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  checkpoint: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: Colors.surfaceContainerLow },
  feedBtn: { flex: 1, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  mainAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    shadowColor: '#8b4850',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 5,
  },
  levelChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Colors.surfaceContainerLow },
  levelChipOn: { backgroundColor: Colors.tertiaryFixed },
  diaper: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  counterBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  lochia: { flex: 1, alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: Colors.surfaceContainerLow },
  comfortBox: { padding: 14, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, gap: 10 },
  slider: { flexDirection: 'row', alignItems: 'center', height: 24 },
  sliderHit: { flex: 1, height: 24, justifyContent: 'center' },
  sliderSeg: { height: 8 },
  thumb: {
    position: 'absolute',
    right: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    borderWidth: 3,
    borderColor: '#fff',
    zIndex: 2,
  },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mood: { flexBasis: '45%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  noteBox: { padding: 12, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, gap: 8 },
  input: { minHeight: 64, fontFamily: Fonts.regular, fontSize: 13, color: Colors.onSurface, textAlignVertical: 'top', outlineStyle: 'none' },
  compassRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.tertiary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#76525c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 4,
  },
  netBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, borderRadius: Radius.full },
});
