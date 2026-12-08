import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Fonts, Radius, Shadow } from '../../constants/theme';
import { KickCounterCard, ContractionTimerCard } from '../sessions/SessionCards';
import { Icon, T } from '../../components/ui';
import { useOnboarding } from '../../stores/onboardingStore';
import { useJournal, timelineFor, upcomingFrom, weightHistory } from '../../stores/journalStore';
import { useHealth } from '../../stores/healthStore';
import { pregnancyStatus } from '../../services/pregnancyDating';
import { detectMissed, reviseAllMissed } from '../../services/clinicalSchedule';
import { toDayKey, formatDayKey, addDays } from '../../services/dayKey';
import CalendarCard from './CalendarCard';
import { DayTimeline, UpcomingCard, MissedBanner } from './DayTimeline';
import { MoodCard, CheckpointsCard, DayWeightCard } from './DayTrackers';
import EntryEditorSheet from './EntryEditorSheet';
import EntryDetailSheet from './EntryDetailSheet';
import NutritionDashboard from '../food/NutritionDashboard';
import HealthMetricsDashboard from '../health/HealthMetricsDashboard';
import TrendChart from '../../components/TrendChart';
import { chartLabel } from '../../services/healthMetrics';
import ExercisePlanCard from '../exercise/ExercisePlanCard';
import { Columns, usePageStyle } from '../../components/layout';
import CycleCard from '../cycle/CycleCard';
import { OVERVIEW_SECTIONS, TRACK_MODES, isShielded, pregnancyTools, stageOf } from '../../models/stages';


const MODES = [
  { key: 'overview', label: 'Overview' },
  { key: 'cycle', label: 'Cycle' },
  { key: 'vitals', label: 'Vitals' },
  { key: 'kicks', label: 'Fetal Movement', live: true },
  { key: 'nutrition', label: 'Nutrition & Water' },
  { key: 'exercise', label: 'Exercise' },
  { key: 'contractions', label: 'Contractions' },
];


export default function TrackScreen({ onNavigate }) {
  const [mode, setMode] = useState('overview');
  const [bpInfoOpen, setBpInfoOpen] = useState(false);

  const { profile } = useOnboarding();
  const journal = useJournal();
  const health = useHealth();
  const todayKey = toDayKey();
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const page = usePageStyle();
  const [editor, setEditor] = useState(null); // { entry, preset } while the editor is open
  const [detailId, setDetailId] = useState(null);
  // Each stage gets its own tabs; the Trigger Shield also hides baby-movement tabs in pregnancy.
  const stage = stageOf(profile);
  const triggerShield = isShielded(profile);
  const tools = pregnancyTools(profile, pregnancyStatus(profile, todayKey));
  const visibleModes = MODES.filter(
    (m) => TRACK_MODES[stage].includes(m.key) && !(m.key === 'kicks' && !tools.kicks) && !(m.key === 'contractions' && !tools.contractions)
  );
  // A stage change can remove the open tab.
  const activeMode = visibleModes.some((m) => m.key === mode) ? mode : 'overview';

  const preg = pregnancyStatus(profile, selectedKey);
  const timeline = useMemo(() => timelineFor(journal, selectedKey), [journal, selectedKey]);
  const upcoming = useMemo(() => upcomingFrom(journal, todayKey), [journal, todayKey]);
  const missed = useMemo(() => detectMissed(journal.state.entries, todayKey), [journal.state.entries, todayKey]);
  const openEntry = (e) => {
    setSelectedKey(e.dayKey);
    setDetailId(e.id);
  };

  const sections = activeMode === 'overview' ? OVERVIEW_SECTIONS[stage] : SECTIONS[activeMode];
  const show = (section) => !!sections?.includes(section) && !(section === 'kicks' && !tools.kicks);

  return (
    <ScrollView contentContainerStyle={[styles.scroll, page]} showsVerticalScrollIndicator={false}>
      {/* Mode tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.modeBar}>
          {visibleModes.map((m) => {
            const active = m.key === activeMode;
            return (
              <TouchableOpacity key={m.key} onPress={() => setMode(m.key)} style={[styles.modeTab, active && styles.modeTabActive]} activeOpacity={0.8}>
                {m.live && <View style={[styles.dot6, { backgroundColor: Colors.secondary }]} />}
                <T v="labelMd" color={active ? Colors.onPrimary : Colors.onSurfaceVariant} style={{ fontFamily: Fonts.medium }}>{m.label}</T>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <Columns gap={16}>
        <CalendarCard
          selectedKey={selectedKey}
          onSelect={setSelectedKey}
          dayCategories={journal.dayCategories}
          weekPill={triggerShield ? null : preg ? `Week ${preg.week}` : null}
        />

        {activeMode === 'overview' && (
          <>
            <MissedBanner missed={missed} onOpen={openEntry} onReviseAll={() => journal.upsertEntries(reviseAllMissed(missed, todayKey))} />
            <DayTimeline dayKey={selectedKey} items={timeline} onOpen={setDetailId} onAdd={() => setEditor({ entry: null })} />
            <MoodCard dayKey={selectedKey} />
            <CheckpointsCard dayKey={selectedKey} week={preg?.week ?? null} />
            <DayWeightCard dayKey={selectedKey} />
            <UpcomingCard entries={upcoming} onOpen={openEntry} />
          </>
        )}

        {/* Cycle (planning) */}
        {show('cycle') && <CycleCard />}

        {/* Kick count */}
        {show('kicks') && <KickCounterCard />}

        {/* Contractions (own tab only) */}
        {activeMode === 'contractions' && <ContractionTimerCard />}

        {/* Nutrition & Water (Phase 6) */}
        {activeMode === 'nutrition' && <NutritionDashboard dayKey={selectedKey} />}

        {/* Personalised movement plan */}
        {activeMode === 'exercise' && <ExercisePlanCard />}

        {/* Health Metrics (Phase 9) */}
        {activeMode === 'vitals' && <HealthMetricsDashboard dayKey={selectedKey} />}

        {/* Blood pressure: the user's own readings only */}
        {show('bp') && <BpCard readings={health.readingsFor('bp')} latestHr={health.latestFor('hr')} infoOpen={bpInfoOpen} onToggleInfo={() => setBpInfoOpen((v) => !v)} onLog={() => setMode('vitals')} />}

        {/* Weight */}
        {show('weight') && (
          <VitalsWeightCard
            history={weightHistory(journal)}
            unit={journal.state.weightUnit}
            onLog={() => {
              setSelectedKey(todayKey);
              setMode('overview');
            }}
          />
        )}

        {/* Sleep, from a logged reading or the smartwatch; hidden until there is any */}
        {show('sleep') && <SleepCard health={health} />}

        {/* Quick entry */}
        {show('quick') && (
          <View>
            <View style={[styles.rowBetween, { marginBottom: 4, paddingHorizontal: 4 }]}>
              <T v="labelSm" color={Colors.onSurfaceVariant} style={{ fontFamily: Fonts.semibold, letterSpacing: 1 }}>QUICK TELEMETRY ENTRY</T>
              </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 4, paddingVertical: 4 }}>
              {[
                ['healing', '+ Symptoms', { category: 'symptom' }],
                ['water-drop', '+ Blood Glucose', { category: 'test', title: 'Blood glucose check' }],
                ['mood', '+ Journal note', { category: 'journal' }],
                ['local-drink', '+ Water 250ml', null, 'log'],
              ].map(([icon, label, preset, go]) => (
                <TouchableOpacity key={label} style={styles.chip} onPress={() => (go ? onNavigate?.(go) : setEditor({ entry: null, preset }))} activeOpacity={0.8}>
                  <Icon name={icon} size={18} color={Colors.primary} />
                  <T v="labelMd" style={{ fontFamily: Fonts.medium }}>{label}</T>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </Columns>

      <EntryEditorSheet visible={!!editor} entry={editor?.entry || null} preset={editor?.preset} dayKey={selectedKey} onClose={() => setEditor(null)} />
      <EntryDetailSheet
        entryId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(entry) => {
          setDetailId(null);
          setEditor({ entry });
        }}
      />
    </ScrollView>
  );
}

// Plain-language guide shown from the blood pressure card's info button.
const BP_INFO = [
  ['What the numbers mean', 'The top number (systolic) is the pressure when your heart beats; the bottom (diastolic) is between beats. Heart rate is beats per minute.'],
  ['Healthy in pregnancy', 'Below 140/90 is the usual target. Many people sit around 110–120 over 70–80. A resting heart rate 10–20 beats higher than before pregnancy is common.'],
  ['How to measure', 'Sit for 5 minutes with your back supported and feet flat, arm at heart level. No caffeine or exercise for 30 minutes before. Measure at the same time each day.'],
  ['Call your doctor', '140/90 or higher on two readings 15 minutes apart, or a sudden rise from your usual numbers.'],
  ['Get urgent help (112)', '160/110 or higher, or any high reading with a bad headache, blurred vision, pain under the ribs or sudden swelling of the face or hands.'],
];

function BpInfo() {
  return (
    <View style={styles.bpInfo}>
      {BP_INFO.map(([title, body], i) => (
        <View key={title} style={{ gap: 2 }}>
          <T v="labelLg" color={i === BP_INFO.length - 1 ? Colors.error : Colors.onSurface} style={{ fontFamily: Fonts.semibold }}>{title}</T>
          <T v="bodySm" color={Colors.onSurfaceVariant}>{body}</T>
        </View>
      ))}
      <T v="labelSm" color={Colors.onSurfaceVariant}>General guidance, not a diagnosis. Your doctor may set different targets for you.</T>
    </View>
  );
}

// Overview cards come from OVERVIEW_SECTIONS for the stage.
const SECTIONS = {
  cycle: ['cycle'],
  vitals: ['weight'],
  kicks: ['kicks'],
  nutrition: ['weight', 'quick'],
  contractions: [],
};

// Weight trend from journal entries (Track > Vitals). No target band: a healthy gain depends on
// pre-pregnancy BMI, which MamAmie doesn't collect.
function VitalsWeightCard({ history, unit, onLog }) {
  const fmt = (kg) => (unit === 'lbs' ? (kg * 2.20462).toFixed(1) : kg.toFixed(1));
  const last = history[history.length - 1];
  const first = history[0];
  const change = last && first && last.dayKey !== first.dayKey ? last.kg - first.kg : null;
  const recent = history.slice(-8);
  const min = Math.min(...recent.map((h) => h.kg));
  const max = Math.max(...recent.map((h) => h.kg));
  return (
    <View style={styles.card16}>
      <View style={styles.rowBetween}>
        <View style={styles.row6}>
          <Icon name="scale" size={18} color={Colors.primary} />
          <T v="labelMd" color={Colors.onSurfaceVariant}>Maternal Weight</T>
        </View>
        <TouchableOpacity onPress={onLog} hitSlop={6}>
          <T v="labelSm" color={Colors.primary} style={{ fontFamily: Fonts.semibold }}>{last ? 'Log again' : 'Log weight'}</T>
        </TouchableOpacity>
      </View>
      {!last ? (
        <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 8 }}>
          No weight logged yet. Add one from the day view to start your trend.
        </T>
      ) : (
        <>
          <View style={[styles.baseline, { marginTop: 8 }]}>
            <T v="headlineLg">{change != null ? `${change >= 0 ? '+' : '−'}${fmt(Math.abs(change))}` : fmt(last.kg)}</T>
            <T v="bodyMd">{unit}</T>
            <T v="labelSm" color={Colors.onSurfaceVariant} style={{ marginLeft: 4 }}>
              {change != null ? `since ${formatDayKey(first.dayKey, { short: true })}` : `on ${formatDayKey(last.dayKey, { short: true })}`}
            </T>
          </View>
          {recent.length > 1 && (
            <View style={styles.weightBars}>
              {recent.map((h) => (
                <View key={h.dayKey} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={[styles.weightBar, { height: 12 + (max > min ? ((h.kg - min) / (max - min)) * 36 : 18) }]} />
                  <T v="labelSm" color={Colors.onSurfaceVariant} style={{ fontSize: 9 }}>{`${h.dayKey.slice(8)}/${h.dayKey.slice(5, 7)}`}</T>
                </View>
              ))}
            </View>
          )}
          <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 8 }}>
            Latest {fmt(last.kg)} {unit} on {formatDayKey(last.dayKey, { short: true })}. Ask your clinician what gain is right for you.
          </T>
        </>
      )}
    </View>
  );
}

function BpCard({ readings, latestHr, infoOpen, onToggleInfo, onLog }) {
  const latest = readings[0];
  const start = addDays(toDayKey(), -6);
  const week = readings
    .filter((r) => r.dayKey >= start)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey) || (a.createdAt || 0) - (b.createdAt || 0))
    .map((r) => ({ id: r.id, label: chartLabel(r.dayKey, 'week'), value: r.systolic, value2: r.diastolic }));
  const high = latest && (latest.systolic >= 140 || latest.diastolic >= 90);

  return (
    <View style={[styles.card16, { padding: 24, gap: 16 }]}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <View style={styles.row6}>
            <Icon name="monitor-heart" size={20} color={Colors.primary} />
            <T v="headlineSm">Blood Pressure & Heart Rate</T>
          </View>
          <T v="bodySm" color={Colors.onSurfaceVariant}>
            {latest ? `Last reading ${formatDayKey(latest.dayKey, { short: true })}` : 'No readings yet'}
          </T>
        </View>
        <TouchableOpacity
          style={[styles.infoBtn, infoOpen && { backgroundColor: Colors.primaryFixed }]}
          onPress={onToggleInfo}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="About blood pressure"
          accessibilityState={{ expanded: infoOpen }}
        >
          <Icon name={infoOpen ? 'close' : 'info-outline'} size={18} color={infoOpen ? Colors.primary : Colors.onSurfaceVariant} />
        </TouchableOpacity>
      </View>
      {infoOpen && <BpInfo />}

      {latest ? (
        <>
          <View style={styles.row8}>
            <View style={styles.metric}>
              <T v="labelSm" color={Colors.onSurfaceVariant}>Systolic / Diastolic</T>
              <View style={[styles.baseline, { marginTop: 2 }]}>
                <T v="headlineLg">{latest.systolic}/{latest.diastolic}</T>
                <T v="labelSm" color={Colors.onSurfaceVariant}>mmHg</T>
              </View>
              <View style={[styles.row6, { marginTop: 4 }]}>
                <Icon name={high ? 'warning' : 'check-circle'} size={14} color={high ? Colors.error : Colors.secondary} />
                <T v="labelSm" color={high ? Colors.error : Colors.secondary} style={{ fontFamily: Fonts.semibold }}>{high ? 'High: talk to your doctor' : 'Below 140/90'}</T>
              </View>
            </View>
            <View style={styles.metric}>
              <T v="labelSm" color={Colors.onSurfaceVariant}>Heart rate</T>
              <View style={[styles.baseline, { marginTop: 2 }]}>
                <T v="headlineLg">{latestHr?.value ?? '—'}</T>
                <T v="labelSm" color={Colors.onSurfaceVariant}>bpm</T>
              </View>
            </View>
          </View>
          {week.length > 0 && (
            <View style={{ gap: 4 }}>
              <T v="labelSm" color={Colors.onSurfaceVariant}>Your readings this week</T>
              <TrendChart
                points={week}
                unit="mmHg"
                height={170}
                limits={[{ value: 140, label: '140 limit' }, { value: 90, label: '90 limit' }]}
                series={[{ name: 'Systolic (top)', color: Colors.primary }, { name: 'Diastolic (bottom)', color: Colors.secondary }]}
              />
            </View>
          )}
        </>
      ) : (
        <T v="bodySm" color={Colors.onSurfaceVariant}>
          Log a reading from a home monitor or your clinic to start your trend.
        </T>
      )}
      <TouchableOpacity style={styles.pdfBtn} onPress={onLog} activeOpacity={0.85}>
        <Icon name="add" size={18} color={Colors.onPrimary} />
        <T v="labelMd" color={Colors.onPrimary}>Log a reading</T>
      </TouchableOpacity>
    </View>
  );
}

function SleepCard({ health }) {
  const logged = health.latestFor('sleep');
  const days = health.state.wearableDays || {};
  const lastDay = Object.keys(days).sort().reverse().find((k) => days[k]?.sleepMinutes != null);
  const minutes = logged ? Math.round(logged.value * 60) : lastDay ? days[lastDay].sleepMinutes : null;
  if (minutes == null) return null;
  const dayKey = logged ? logged.dayKey : lastDay;
  return (
    <View style={styles.card16}>
      <View style={styles.rowBetween}>
        <View style={styles.row6}>
          <Icon name="bedtime" size={18} color={Colors.primary} />
          <T v="labelMd" color={Colors.onSurfaceVariant}>Sleep</T>
        </View>
        <T v="labelSm" color={Colors.onSurfaceVariant}>{logged ? 'Logged' : 'Smartwatch'} • {formatDayKey(dayKey, { short: true })}</T>
      </View>
      <View style={[styles.baseline, { marginTop: 8 }]}>
        <T v="headlineLg">{Math.floor(minutes / 60)}h {String(minutes % 60).padStart(2, '0')}m</T>
      </View>
      <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 4 }}>7–9 hours is a healthy target for most adults.</T>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, gap: 16 },
  row2: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  row6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  dot6: { width: 6, height: 6, borderRadius: 3 },
  modeBar: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.full, backgroundColor: Colors.surfaceContainerHigh },
  modeTab: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 7, borderRadius: Radius.full },
  modeTabActive: { backgroundColor: Colors.primary, ...Shadow.sm },
  card16: { backgroundColor: Colors.surfaceContainerLowest, borderRadius: 16, padding: 16, ...Shadow.sm },
  weekRow: { flexDirection: 'row', gap: 4 },
  weekDay: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  weekDayToday: { backgroundColor: Colors.primary, transform: [{ scale: 1.05 }], ...Shadow.sm },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 12 },
  bpInfo: { gap: 10, padding: 14, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  infoBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  metric: { flex: 1, padding: 8, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  chart: { height: 112, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, padding: 8, justifyContent: 'center' },
  weightBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 12, height: 64 },
  weightBar: { width: '70%', borderRadius: 4, backgroundColor: Colors.secondaryContainer },
  pdfBtn: {
    minHeight: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceContainerLowest,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...Shadow.sm,
  },
});
