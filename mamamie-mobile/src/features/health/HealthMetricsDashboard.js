import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { PrimaryButton } from '../../components/forms';
import Sheet from '../../components/Sheet';
import ScanReportModal from '../../components/ScanReportModal';
import { useHealth } from '../../stores/healthStore';
import TrendChart from '../../components/TrendChart';
import { HEALTH_METRICS, chartLabel } from '../../services/healthMetrics';
import { toDayKey, formatDayKey, addDays } from '../../services/dayKey';

const SOURCE_LABEL = { manual: 'Logged', ocr: 'Scanned', healthConnect: 'Smartwatch' };

function Stat({ label, value, unit, source }) {
  const has = value != null && value !== '';
  return (
    <View style={styles.statCard}>
      <View style={styles.rowBetween}>
        <T v="labelSm" color={Colors.onSurfaceVariant}>{label}</T>
        {has && <Pill label={SOURCE_LABEL[source] || 'Logged'} bg={Colors.secondaryContainer} color={Colors.onSecondaryContainer} />}
      </View>
      {has ? (
        <T v="headlineMd">
          {value} <T v="labelSm" color={Colors.onSurfaceVariant}>{unit}</T>
        </T>
      ) : (
        <T v="bodySm" color={Colors.onSurfaceVariant}>Not logged yet</T>
      )}
    </View>
  );
}

const RANGES = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
];

export default function HealthMetricsDashboard({ dayKey }) {
  const anchorDay = dayKey || toDayKey();
  const health = useHealth();

  const [range, setRange] = useState('week');
  const [selectedMetric, setSelectedMetric] = useState('bp');
  const [manualOpen, setManualOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);

  const [sysInput, setSysInput] = useState('');
  const [diaInput, setDiaInput] = useState('');
  const [valInput, setValInput] = useState('');

  const metricInfo = useMemo(
    () => HEALTH_METRICS.find((m) => m.key === selectedMetric) || HEALTH_METRICS[0],
    [selectedMetric]
  );

  const manualReadings = health.readingsFor(selectedMetric);
  const wearableDays = health.state.wearableDays;

  // Only the user's own data: logged or scanned readings, plus daily smartwatch totals for sleep and steps.
  const chartPoints = useMemo(() => {
    const span = range === 'day' ? 1 : range === 'week' ? 7 : 30;
    const start = addDays(anchorDay, -(span - 1));
    const inWindow = (k) => k >= start && k <= anchorDay;
    const points = manualReadings
      .filter((r) => inWindow(r.dayKey))
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey) || (a.createdAt || 0) - (b.createdAt || 0))
      .map((r) => ({
        id: r.id,
        dayKey: r.dayKey,
        label: range === 'day' && r.createdAt ? new Date(r.createdAt).toTimeString().slice(0, 5) : chartLabel(r.dayKey, range === 'month' ? 'month' : 'week'),
        value: r.systolic ?? r.value ?? 0,
        value2: selectedMetric === 'bp' ? r.diastolic : null,
      }));
    if ((selectedMetric === 'sleep' || selectedMetric === 'steps') && range !== 'day') {
      const field = selectedMetric === 'sleep' ? 'sleepMinutes' : 'steps';
      const logged = new Set(points.map((p) => p.dayKey));
      for (const [dayKey, d] of Object.entries(wearableDays || {})) {
        if (!inWindow(dayKey) || logged.has(dayKey) || d?.[field] == null) continue;
        const value = field === 'sleepMinutes' ? Math.round((d.sleepMinutes / 60) * 10) / 10 : d.steps;
        points.push({ id: `hc-${dayKey}`, dayKey, label: chartLabel(dayKey, range), value, value2: null });
      }
      points.sort((a, b) => a.dayKey.localeCompare(b.dayKey));
    }
    return points;
  }, [manualReadings, wearableDays, range, selectedMetric, anchorDay]);

  // Latest value for a stat card, from readings or the smartwatch.
  const latestWearable = (field) => {
    const day = Object.keys(wearableDays || {}).sort().reverse().find((k) => wearableDays[k]?.[field] != null);
    return day ? wearableDays[day][field] : null;
  };
  const sleepHrs = health.latestFor('sleep')?.value ?? (latestWearable('sleepMinutes') != null ? Math.round((latestWearable('sleepMinutes') / 60) * 10) / 10 : null);
  const latestSpo2 = health.latestFor('spo2');

  const num = (v) => (v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : null);
  const canSave = selectedMetric === 'bp' ? num(sysInput) != null && num(diaInput) != null : num(valInput) != null;

  const handleSaveManual = () => {
    if (!canSave) return;
    if (selectedMetric === 'bp') {
      health.addReading({
        metric: 'bp',
        systolic: sysInput,
        diastolic: diaInput,
        source: 'manual',
        dayKey: anchorDay,
      });
    } else {
      health.addReading({
        metric: selectedMetric,
        value: valInput,
        unit: metricInfo.unit,
        source: 'manual',
        dayKey: anchorDay,
      });
    }
    setSysInput('');
    setDiaInput('');
    setValInput('');
    setManualOpen(false);
  };

  const handleApplyOcr = (scanned) => {
    if (scanned.systolic && scanned.diastolic) {
      health.addReading({
        metric: 'bp',
        systolic: scanned.systolic,
        diastolic: scanned.diastolic,
        source: 'ocr',
        dayKey: anchorDay,
      });
    }
    if (scanned.heartRate) {
      health.addReading({
        metric: 'hr',
        value: scanned.heartRate,
        unit: 'bpm',
        source: 'ocr',
        dayKey: anchorDay,
      });
    }
  };

  const latestBp = health.latestFor('bp');
  const latestHr = health.latestFor('hr');

  return (
    <View style={styles.wrap}>
      {/* Medical Safety Banner */}
      <View style={styles.safetyBanner}>
        <Icon name="health-and-safety" size={18} color={Colors.primary} />
        <T v="bodySm" color={Colors.onSurfaceVariant} style={{ flex: 1 }}>
          Only your own readings appear here: log them, scan a BP monitor, or connect a smartwatch. Wearables can’t diagnose conditions such as preeclampsia.
        </T>
      </View>

      {/* Action Buttons */}
      <View style={styles.row8}>
        <TouchableOpacity style={styles.primaryPill} onPress={() => setManualOpen(true)} activeOpacity={0.85}>
          <Icon name="add" size={18} color={Colors.onPrimary} />
          <T v="labelMd" color={Colors.onPrimary}>Log Reading</T>
        </TouchableOpacity>
        <TouchableOpacity style={styles.softPill} onPress={() => setOcrOpen(true)} activeOpacity={0.85}>
          <Icon name="document-scanner" size={18} color={Colors.primary} />
          <T v="labelMd" color={Colors.primary}>Scan BP (OCR)</T>
        </TouchableOpacity>
      </View>

      {/* Metric Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {HEALTH_METRICS.map((m) => {
          const active = m.key === selectedMetric;
          return (
            <TouchableOpacity
              key={m.key}
              style={[styles.metricChip, active && styles.metricChipActive]}
              onPress={() => setSelectedMetric(m.key)}
            >
              <Icon name={m.icon} size={15} color={active ? Colors.onPrimary : Colors.onSurfaceVariant} />
              <T v="labelSm" color={active ? Colors.onPrimary : Colors.onSurfaceVariant}>{m.label}</T>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Chart Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <T v="headlineSm">{metricInfo.label}</T>
            <T v="bodySm" color={Colors.onSurfaceVariant}>{metricInfo.refBand}</T>
          </View>
          <Pill
            label={`${chartPoints.length} reading${chartPoints.length === 1 ? '' : 's'}`}
            bg={chartPoints.length ? Colors.secondaryContainer : Colors.surfaceContainerLow}
            color={chartPoints.length ? Colors.onSecondaryContainer : Colors.onSurfaceVariant}
          />
        </View>

        {/* Range Switcher */}
        <View style={styles.rangeRow}>
          {RANGES.map((r) => {
            const active = r.key === range;
            return (
              <TouchableOpacity
                key={r.key}
                style={[styles.rangeBtn, active && styles.rangeBtnActive]}
                onPress={() => setRange(r.key)}
              >
                <T v="labelSm" color={active ? Colors.onPrimary : Colors.onSurfaceVariant}>{r.label}</T>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* SVG Trend Chart with Non-Diagnostic Reference Band */}
        <View style={styles.chartBox}>
          <T v="labelSm" color={Colors.onSurfaceVariant}>{metricInfo.unit}</T>
          {chartPoints.length ? (
            <TrendChart
              points={chartPoints}
              unit={metricInfo.unit}
              band={metricInfo.band}
              limits={metricInfo.limits}
              series={metricInfo.series ? [{ name: metricInfo.series[0], color: Colors.primary }, { name: metricInfo.series[1], color: Colors.secondary }] : [{ name: metricInfo.label, color: Colors.primary }]}
            />
          ) : (
            <View style={styles.emptyChart}>
              <Icon name={metricInfo.icon} size={26} color={Colors.outline} />
              <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
                No {metricInfo.label.toLowerCase()} readings in this period yet. Tap “Log Reading” to add one.
              </T>
            </View>
          )}
        </View>
      </View>

      {/* Latest values: only what the user logged, scanned or synced. */}
      <View style={styles.grid}>
        <Stat label="Blood Pressure" value={latestBp ? `${latestBp.systolic}/${latestBp.diastolic}` : null} unit="mmHg" source={latestBp?.source} />
        <Stat label="Resting HR" value={latestHr?.value ?? latestWearable('restingHr')} unit="bpm" source={latestHr?.source || (latestWearable('restingHr') != null ? 'healthConnect' : null)} />
        <Stat label="SpO2" value={latestSpo2?.value} unit="%" source={latestSpo2?.source} />
        <Stat label="Sleep" value={sleepHrs} unit="hrs" source={health.latestFor('sleep')?.source || (sleepHrs != null ? 'healthConnect' : null)} />
      </View>

      {/* Manual Readings History */}
      <View style={styles.card}>
        <T v="headlineSm">Your {metricInfo.label} Readings ({manualReadings.length})</T>
        {manualReadings.length === 0 ? (
          <T v="bodySm" color={Colors.onSurfaceVariant}>
            No readings saved yet. Tap “Log Reading” or “Scan BP (OCR)” to record yours.
          </T>
        ) : (
          manualReadings.slice(0, 8).map((r) => (
            <View key={r.id} style={styles.readingRow}>
              <View style={{ flex: 1 }}>
                <T v="labelLg">
                  {r.metric === 'bp' ? `${r.systolic}/${r.diastolic} mmHg` : `${r.value} ${r.unit}`}
                </T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>
                  {formatDayKey(r.dayKey)} • {SOURCE_LABEL[r.source] || 'Manual'}
                </T>
              </View>
              <TouchableOpacity onPress={() => health.deleteReading(r.id)} hitSlop={8}>
                <Icon name="delete-outline" size={20} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      {/* Manual Entry Sheet */}
      <Sheet visible={manualOpen} title={`Log ${metricInfo.label}`} onClose={() => setManualOpen(false)}>
        {selectedMetric === 'bp' ? (
          <View style={styles.row8}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Systolic (top)"
              keyboardType="numeric"
              value={sysInput}
              onChangeText={setSysInput}
            />
            <T v="headlineSm">/</T>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Diastolic (bottom)"
              keyboardType="numeric"
              value={diaInput}
              onChangeText={setDiaInput}
            />
          </View>
        ) : (
          <TextInput
            style={styles.input}
            placeholder={`Enter ${metricInfo.label} (${metricInfo.unit})`}
            keyboardType="decimal-pad"
            value={valInput}
            onChangeText={setValInput}
          />
        )}
        <PrimaryButton label="Save Reading" onPress={handleSaveManual} disabled={!canSave} />
      </Sheet>

      <ScanReportModal visible={ocrOpen} onClose={() => setOcrOpen(false)} onApplyVitals={handleApplyOcr} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  emptyChart: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 16 },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.primaryFixed,
    padding: 14,
    borderRadius: Radius.lg,
  },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  primaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: Radius.full,
    gap: 6,
  },
  softPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryFixed,
    paddingVertical: 12,
    borderRadius: Radius.full,
    gap: 6,
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceContainerLowest,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  metricChipActive: { backgroundColor: Colors.primary },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 18,
    gap: 12,
  },
  rangeRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.full,
    padding: 3,
  },
  rangeBtn: { flex: 1, paddingVertical: 6, borderRadius: Radius.full, alignItems: 'center' },
  rangeBtnActive: { backgroundColor: Colors.primary },
  chartBox: { gap: 6 },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48%',
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 14,
    gap: 8,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainerLow,
  },
  input: {
    height: 46,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: Colors.onSurface,
  },
});
