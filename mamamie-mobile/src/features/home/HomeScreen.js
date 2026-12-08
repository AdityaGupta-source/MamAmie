import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Colors, Fonts, Radius, Shadow } from '../../constants/theme';
import { usePersistentState } from '../../stores/usePersistentState';
import { useHydration } from '../../stores/hydrationStore';
import { Icon, T, Card, Pill, ProgressRing } from '../../components/ui';
import { useOnboarding } from '../../stores/onboardingStore';
import { pregnancyStatus, postpartumStatus, TRIMESTER_NAMES } from '../../services/pregnancyDating';
import { toDayKey, addDays, fromDayKey, formatDayKey, daysBetween } from '../../services/dayKey';
import { useJournal, nextCareEntry, useDayCheckpoints } from '../../stores/journalStore';
import { useSessions } from '../../stores/sessionsStore';
import Sheet from '../../components/Sheet';
import EntryEditorSheet from '../track/EntryEditorSheet';
import { KickCounterCard, ContractionTimerCard } from '../sessions/SessionCards';
import { formatMinutes } from '../../models/journal';
import JourneyCard from './JourneyCard';
import WeekInsightCard from './WeekInsightCard';
import { Columns, useDesktop, usePageStyle } from '../../components/layout';
import CycleCard from '../cycle/CycleCard';
import { NextStageCard, StageChangeSheet } from '../stage/StageChange';
import { STAGE_COPY, isShielded, pregnancyTools, stageOf } from '../../models/stages';

const article = require('../../../assets/images/article.jpg');

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Current Monday–Sunday week; days with something in the journal get a soft dot.
function weekStrip(todayKey, entriesByDay = {}) {
  const today = fromDayKey(todayKey);
  const monday = addDays(todayKey, -((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(monday, i);
    const d = fromDayKey(key);
    return { key, d: DOW[d.getDay()], n: d.getDate(), today: key === todayKey, dot: (entriesByDay[key] || []).length > 0 };
  });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return { eyebrow: 'MORNING SANCTUARY', hello: 'Good morning' };
  if (h < 17) return { eyebrow: 'AFTERNOON PAUSE', hello: 'Good afternoon' };
  return { eyebrow: 'EVENING REST', hello: 'Good evening' };
}

// "42 min ago" style label for a past timestamp.
function ago(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

// Tool tiles for the stage, filled from the sessions and the journal. `go` is a sheet key, or a
// screen when it starts with "/".
function buildTiles(stage, sessions, journal) {
  const kick = sessions.kickActive;
  const lastKick = sessions.kickSessions[0];
  const lastC = sessions.contractions[0];
  const lastSymptom = Object.keys(journal.entriesByDay)
    .sort()
    .reverse()
    .flatMap((k) => journal.entriesByDay[k].slice().reverse())
    .find((e) => e.category === 'symptom' && !e.session && !e.weight);
  const symptom = {
    icon: 'stethoscope', iconBg: Colors.secondaryFixed, iconColor: Colors.secondary, title: 'Symptom Log',
    sub: lastSymptom ? `${lastSymptom.title}${lastSymptom.symptom?.severity ? ` (${lastSymptom.symptom.severity})` : ''}` : 'Nothing logged',
    foot: '+ Log a symptom', footColor: Colors.primary, go: 'symptom',
  };
  const vault = {
    icon: 'document-scanner', iconBg: Colors.surfaceContainerHigh, iconColor: Colors.primary, title: 'Reports & scans',
    sub: 'Your medical folder', foot: 'Open the Vault', footColor: Colors.secondary, go: '/vault',
  };

  if (stage === 'planning') {
    return [
      { icon: 'event', iconBg: Colors.primaryFixed, iconColor: Colors.primary, title: 'Cycle tracker', sub: 'Period & fertile window', foot: 'Log your period', footColor: Colors.primary, go: 'cycle' },
      symptom,
      { icon: 'checklist', iconBg: Colors.tertiaryFixed, iconColor: Colors.tertiary, title: 'Preconception checklist', sub: 'Checkups, vitamins, vaccines', foot: 'Open checklist', footColor: Colors.secondary, go: '/circle' },
      vault,
    ];
  }
  if (stage === 'postpartum') {
    return [
      { icon: 'child-friendly', iconBg: Colors.tertiaryFixed, iconColor: Colors.tertiary, title: 'Feeding & diapers', sub: 'Feeds, nappies, vaccines', foot: 'Open baby care', footColor: Colors.primary, go: '/circle' },
      symptom,
      { icon: 'spa', iconBg: Colors.primaryFixed, iconColor: Colors.primary, title: 'Recovery check', sub: 'Bleeding & comfort', foot: 'Check in', footColor: Colors.secondary, go: '/circle' },
      vault,
    ];
  }
  if (stage === 'loss') {
    return [
      { icon: 'self-improvement', iconBg: Colors.tertiaryFixed, iconColor: Colors.tertiary, title: 'Gentle check-in', sub: 'How your heart feels', foot: 'Check in', footColor: Colors.primary, go: '/circle' },
      symptom,
      { icon: 'support-agent', iconBg: Colors.primaryFixed, iconColor: Colors.primary, title: 'Talk to someone', sub: 'Free, confidential support', foot: 'See helplines', footColor: Colors.secondary, go: '/circle' },
      vault,
    ];
  }
  return [
    {
      icon: 'footprint', iconBg: Colors.tertiaryFixed, iconColor: Colors.tertiary, title: 'Kick Counter',
      sub: kick ? `In progress • ${kick.count}/10` : lastKick ? `Last ${ago(lastKick.endedAt)}` : 'No sessions yet',
      foot: lastKick && !kick ? `${lastKick.count} kicks / ${Math.max(1, Math.round((lastKick.endedAt - lastKick.startedAt) / 60000))} min` : 'Tap to count',
      footColor: Colors.primary, go: 'kicks',
    },
    {
      icon: 'timer', iconBg: Colors.primaryFixed, iconColor: Colors.primary, title: 'Contraction Timer',
      sub: sessions.contractionStart ? 'Timing now…' : lastC ? `Last ${ago(lastC.startAt)}` : 'Resting mode',
      foot: lastC ? `${lastC.durationSec} s long` : 'Tap to time one', footColor: Colors.secondary, go: 'contraction',
    },
    symptom,
    vault,
  ];
}


function dueLabel(days) {
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export default function HomeScreen({ onNavigate, onEditProfile }) {
  const { profile } = useOnboarding();
  const todayKey = toDayKey();
  const preg = pregnancyStatus(profile, todayKey);
  const post = postpartumStatus(profile, todayKey);
  const greet = greeting();
  const name = profile?.displayName || 'Mama';

  let subtitle = 'Planning • gentle preparation';
  if (profile?.stage === 'pregnant') {
    subtitle = preg ? `Week ${preg.week} • Day ${preg.day} • ${TRIMESTER_NAMES[preg.trimester]}` : 'Pregnancy • add your due date';
  } else if (profile?.stage === 'postpartum') {
    subtitle = post ? `Week ${post.week} postpartum • Day ${post.days}` : 'Postpartum • gentle recovery';
  } else if (profile?.stage === 'loss') {
    subtitle = 'Taking each day gently';
  }

  const journal = useJournal();
  const days = weekStrip(todayKey, journal.entriesByDay);
  const routine = useDayCheckpoints(todayKey, preg?.week ?? null);
  const nextCare = nextCareEntry(journal, todayKey);
  const sessions = useSessions();
  const [sheet, setSheet] = useState(null); // 'kicks' | 'contraction' | 'symptom'
  const [moveTo, setMoveTo] = useState(null); // stage the user is switching to
  const stage = stageOf(profile);
  const copy = STAGE_COPY[stage];
  const triggerShield = isShielded(profile);
  const tools = pregnancyTools(profile, preg);
  const tiles = buildTiles(stage, sessions, journal).filter((t) => (t.go !== 'kicks' || tools.kicks) && (t.go !== 'contraction' || tools.contractions));
  // Early in pregnancy the movement tools aren't useful yet; offer the pregnancy guide and calendar.
  if (stage === 'pregnant' && tiles.length < 4) {
    tiles.unshift(
      { icon: 'event', iconBg: Colors.secondaryFixed, iconColor: Colors.secondary, title: 'Care calendar', sub: 'Scans, tests and visits', foot: 'Open Track', footColor: Colors.primary, go: '/track' },
      { icon: 'menu-book', iconBg: Colors.tertiaryFixed, iconColor: Colors.tertiary, title: 'Pregnancy guide', sub: 'Warning signs & birth prep', foot: 'Open guide', footColor: Colors.secondary, go: '/circle' }
    );
    tiles.splice(4);
  }
  const { state: hydration, log: logWater } = useHydration();
  const GOAL = hydration.target;
  const [bookmarked, setBookmarked] = usePersistentState('affirmation_saved', false);

  const addWater = (ml) => logWater(ml, ml === 250 ? 'Standard Mug' : 'Sports Tumbler');
  const pct = Math.round((hydration.intake / GOAL) * 100);
  const desktop = useDesktop();
  const page = usePageStyle();

  // Wide screens: one card with the week in seven equal columns. Phones: the scrolling chip row.
  const dateStrip = desktop ? (
    <View style={styles.weekCard}>
      <View style={styles.weekHead}>
        <T v="labelLg">This week</T>
        <T v="labelSm" color={Colors.onSurfaceVariant}>{formatDayKey(todayKey)}</T>
      </View>
      <View style={styles.weekRow}>
        {days.map((day) => {
          const past = day.key < todayKey;
          return (
            <View key={day.key} style={[styles.weekDay, day.today && styles.weekDayToday]} accessibilityLabel={formatDayKey(day.key)}>
              <T v="labelSm" color={day.today ? Colors.onPrimary : Colors.onSurfaceVariant} style={day.today && styles.bold}>{day.d}</T>
              <T v="headlineMd" color={day.today ? Colors.onPrimary : past ? Colors.outline : Colors.onSurface} style={[{ marginTop: 2 }, day.today && styles.bold]}>{day.n}</T>
              <View style={[styles.dateDot, { backgroundColor: day.today ? Colors.onPrimary : day.dot ? Colors.secondary : 'transparent' }]} />
            </View>
          );
        })}
      </View>
    </View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.dateStrip}>
      {days.map((day) => (
        <TouchableOpacity
          key={day.key}
          activeOpacity={0.8}
          style={[styles.dateChip, day.today && styles.dateChipToday]}
          accessibilityLabel={formatDayKey(day.key)}
        >
          <T v="labelSm" color={day.today ? Colors.onPrimary : Colors.onSurfaceVariant} style={day.today && styles.bold}>{day.d}</T>
          <T v="headlineSm" color={day.today ? Colors.onPrimary : Colors.onSurfaceVariant} style={[{ marginTop: 4 }, day.today && styles.bold]}>{day.n}</T>
          <View style={[styles.dateDot, { backgroundColor: day.today ? Colors.onPrimary : day.dot ? Colors.secondaryContainer : 'transparent' }]} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={[styles.scroll, page]} showsVerticalScrollIndicator={false}>
      {/* Greeting */}
      <View style={styles.greetRow}>
        <View style={{ flex: 1 }}>
          <T v="labelSm" color={Colors.primary} style={styles.eyebrow}>{greet.eyebrow}</T>
          <T v="headlineLg" style={{ marginTop: 2 }}>{greet.hello}, {name}</T>
          <T v="bodySm" color={Colors.onSurfaceVariant}>{subtitle}</T>
        </View>
      </View>

      {/* On desktop the week strip sits under the greeting; the cards follow in two columns. */}
      {desktop && dateStrip}

      <Columns>
        <JourneyCard profile={profile} preg={preg} post={post} onEditDates={onEditProfile} />
        <NextStageCard profile={profile} preg={preg} onPick={setMoveTo} />

        {!desktop && dateStrip}

        <WeekInsightCard profile={profile} preg={preg} post={post} shielded={triggerShield} />

        {/* Next visit or test from the calendar */}
        {nextCare ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => onNavigate?.('track')} accessibilityLabel={`Next: ${nextCare.title}`}>
            <Card padding={16} style={styles.rowBetween}>
              <View style={[styles.row8, { flex: 1 }]}>
                <View style={[styles.squircle, { backgroundColor: Colors.secondaryContainer }]}>
                  <Icon name={nextCare.category === 'test' ? 'biotech' : 'event'} size={22} color={Colors.onSecondaryContainer} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.row8}>
                    <Pill label={dueLabel(daysBetween(todayKey, nextCare.dayKey))} bg={Colors.secondaryFixed} color={Colors.onSecondaryFixed} style={{ paddingVertical: 2, paddingHorizontal: 8 }} />
                    <T v="labelSm" color={Colors.onSurfaceVariant}>
                      {formatDayKey(nextCare.dayKey, { short: true })}{nextCare.timeMinutes != null ? ` • ${formatMinutes(nextCare.timeMinutes)}` : ''}
                    </T>
                  </View>
                  <T v="labelLg" numberOfLines={1} style={{ marginTop: 2 }}>{nextCare.title}</T>
                  <T v="bodySm" color={Colors.onSurfaceVariant} numberOfLines={1}>
                    {nextCare.appointment?.clinicianOrClinic || (nextCare.category === 'test' ? 'Test or scan' : 'Care appointment')}
                  </T>
                </View>
              </View>
              <View style={styles.roundBtn}>
                <Icon name="chevron-right" size={20} color={Colors.primary} />
              </View>
            </Card>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity activeOpacity={0.85} onPress={() => onNavigate?.('track')}>
            <Card padding={16} style={styles.row8}>
              <View style={[styles.squircle, { backgroundColor: Colors.surfaceContainer }]}>
                <Icon name="event" size={22} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="labelLg">No upcoming visits</T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>Add appointments and tests in Track.</T>
              </View>
            </Card>
          </TouchableOpacity>
        )}

        {/* Care routine = today's daily checkpoints */}
        {routine.enabled && (
          <View>
            <View style={[styles.rowBetween, { marginBottom: 8 }]}>
              <T v="headlineSm">Today&apos;s Care Routine</T>
              {routine.habits.length > 0 && (
                <T v="labelSm" color={Colors.secondary} style={styles.bold}>{routine.done} of {routine.habits.length} Complete</T>
              )}
            </View>
            {routine.habits.length === 0 && (
              <TouchableOpacity onPress={() => onNavigate?.('track')}>
                <T v="bodySm" color={Colors.onSurfaceVariant}>No daily habits yet. Add some in Track.</T>
              </TouchableOpacity>
            )}
            {routine.habits.map((r) => {
              const isDone = !!routine.checks[r.id];
              return (
                <View key={r.id} style={styles.routineItem}>
                  <View style={[styles.row16, { flex: 1 }]}>
                    <TouchableOpacity
                      onPress={() => routine.toggle(r.id)}
                      style={[styles.check, { backgroundColor: isDone ? Colors.secondaryContainer : Colors.surfaceContainer }]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isDone }}
                      accessibilityLabel={r.title}
                    >
                      {isDone && <Icon name="check" size={20} color={Colors.onSecondaryContainer} />}
                    </TouchableOpacity>
                    <View style={{ flex: 1 }}>
                      <T v="labelLg" style={isDone && styles.struck}>{r.title}</T>
                      <T v="bodySm" color={isDone ? Colors.secondary : Colors.onSurfaceVariant} style={isDone && { fontFamily: Fonts.medium }}>
                        {isDone ? 'Completed today' : r.subtitle}
                      </T>
                    </View>
                  </View>
                  <Icon name={isDone ? 'verified' : r.icon || 'check-circle-outline'} size={20} color={isDone ? Colors.secondary : Colors.outlineVariant} />
                </View>
              );
            })}
          </View>
        )}

        {/* Hydration */}
        <Card>
          <View style={[styles.rowBetween, { marginBottom: 8 }]}>
            <View style={styles.row8}>
              <Icon name="water-drop" size={22} color={Colors.primary} />
              <T v="headlineSm">Hydration Balance</T>
            </View>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Daily Goal: {GOAL.toLocaleString()} mL</T>
          </View>
          <View style={styles.row16}>
            <ProgressRing size={96} stroke={8} progress={hydration.intake / GOAL} color={Colors.primary} track={Colors.surfaceContainer}>
              <T v="headlineSm" style={styles.bold}>{pct}%</T>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <View style={styles.baseline}>
                <T v="headlineLg">{hydration.intake.toLocaleString()}</T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>/ {GOAL.toLocaleString()} mL</T>
              </View>
              <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 2 }}>{copy.hydrationNote}</T>
              <View style={[styles.row8, { marginTop: 8 }]}>
                {[250, 500].map((ml) => (
                  <TouchableOpacity key={ml} style={styles.waterPill} onPress={() => addWater(ml)} activeOpacity={0.8}>
                    <T v="labelMd" color={Colors.primary}>+{ml} mL</T>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Card>

        {/* Active telemetry grid */}
        <View>
          <T v="headlineSm" style={{ marginBottom: 8 }}>{copy.toolsTitle}</T>
          <View style={styles.grid}>
            {tiles.map((t) => (
              <TouchableOpacity key={t.title} style={styles.tile} activeOpacity={0.85} onPress={() => (t.go.startsWith('/') ? onNavigate?.(t.go.slice(1)) : setSheet(t.go))}>
                <View style={[styles.tileIcon, { backgroundColor: t.iconBg }]}>
                  <Icon name={t.icon} size={22} color={t.iconColor} />
                </View>
                <T v="labelLg">{t.title}</T>
                <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 2 }} numberOfLines={1}>{t.sub}</T>
                <T v="labelSm" color={t.footColor} style={{ marginTop: 4, fontFamily: Fonts.semibold }}>{t.foot}</T>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Affirmation */}
        <Card>
          <View style={styles.rowBetween}>
            <View style={styles.row8}>
              <Icon name="format-quote" size={20} color={Colors.primary} />
              <T v="labelSm" color={Colors.primary} style={[styles.bold, styles.eyebrow]}>DAILY AFFIRMATION</T>
            </View>
            <TouchableOpacity onPress={() => setBookmarked((b) => !b)} accessibilityLabel="Bookmark quote" style={{ padding: 6, marginRight: -6 }}>
              <Icon name={bookmarked ? 'bookmark' : 'bookmark-border'} size={20} color={bookmarked ? Colors.primary : Colors.outline} />
            </TouchableOpacity>
          </View>
          <T v="headlineSm" style={{ fontFamily: Fonts.italic, marginTop: 12, lineHeight: 24 }}>
            {copy.affirmation}
          </T>
          <TouchableOpacity style={styles.article} activeOpacity={0.85}>
            {stage === 'pregnant' ? (
              <Image source={article} style={styles.articleImg} />
            ) : (
              <View style={[styles.articleImg, styles.articleIcon]}>
                <Icon name="menu-book" size={26} color={Colors.primary} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <T v="labelSm" color={Colors.primary} style={styles.bold}>{copy.article.tag}</T>
              <T v="labelLg" style={{ marginTop: 2 }}>{copy.article.title}</T>
              <T v="bodySm" color={Colors.onSurfaceVariant} numberOfLines={1} style={{ marginTop: 2 }}>
                {copy.article.sub}
              </T>
            </View>
          </TouchableOpacity>
        </Card>
      </Columns>
      {moveTo && <StageChangeSheet to={moveTo} onClose={() => setMoveTo(null)} />}
      <Sheet visible={sheet === 'cycle'} title="Your cycle" onClose={() => setSheet(null)}>
        <CycleCard flat />
      </Sheet>
      <Sheet visible={sheet === 'kicks'} title="Kick session" onClose={() => setSheet(null)}>
        <KickCounterCard flat />
      </Sheet>
      <Sheet visible={sheet === 'contraction'} title="Contractions" onClose={() => setSheet(null)}>
        <ContractionTimerCard flat />
      </Sheet>
      <EntryEditorSheet visible={sheet === 'symptom'} entry={null} preset={{ category: 'symptom' }} dayKey={todayKey} onClose={() => setSheet(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 24 },
  eyebrow: { letterSpacing: 1, fontFamily: Fonts.semibold },
  bold: { fontFamily: Fonts.bold },
  struck: { textDecorationLine: 'line-through', opacity: 0.7 },
  greetRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: -8 },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row16: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowTop16: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  rowGap6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  triRow: { flexDirection: 'row', gap: 4 },
  tri: { flex: 1, alignItems: 'center', padding: 8, borderRadius: Radius.sm },
  bleed: { marginHorizontal: -20, marginTop: -8 },
  dateStrip: { paddingHorizontal: 20, gap: 8, alignItems: 'center', paddingVertical: 6 },
  weekCard: { padding: 16, paddingBottom: 12, borderRadius: Radius.lg, backgroundColor: Colors.surfaceContainerLowest, gap: 10, ...Shadow.sm },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  weekRow: { flexDirection: 'row', gap: 6 },
  weekDay: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16 },
  weekDayToday: { backgroundColor: Colors.primary, ...Shadow.primary },
  dateChip: {
    width: 50,
    height: 72,
    borderRadius: 16,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.sm,
  },
  dateChipToday: { width: 52, height: 76, backgroundColor: Colors.primary, ...Shadow.primary },
  dateDot: { width: 6, height: 6, borderRadius: 3, marginTop: 4 },
  dot6: { width: 6, height: 6, borderRadius: 3 },
  circleIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  squircle: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  guideBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Shadow.sm,
  },
  guideBody: { marginTop: 8, padding: 16, borderRadius: 16, backgroundColor: Colors.surfaceContainerLowest },
  routineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surfaceContainerLowest,
    marginBottom: 4,
    ...Shadow.sm,
  },
  check: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  startBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, backgroundColor: Colors.primaryFixed },
  waterPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '48.6%',
    flexGrow: 1,
    flexBasis: '45%',
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Shadow.sm,
  },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  article: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surfaceContainerLow,
    marginTop: 16,
  },
  articleIcon: { backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  articleImg: { width: 64, height: 64, borderRadius: 12 },
});
