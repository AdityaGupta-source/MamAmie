import React, { useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import Svg, { Rect, Polyline, Circle, Line } from 'react-native-svg';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { PrimaryButton } from '../../components/forms';
import Sheet from '../../components/Sheet';
import ScanReportModal from '../../components/ScanReportModal';
import { useHealth } from '../../stores/healthStore';
import { HEALTH_METRICS, getDemoSeries } from '../../services/mockHealthData';
import { toDayKey, formatDayKey } from '../../services/dayKey';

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

  const [sysInput, setSysInput] = useState('118');
  const [diaInput, setDiaInput] = useState('76');
  const [valInput, setValInput] = useState('74');

  const metricInfo = useMemo(
    () => HEALTH_METRICS.find((m) => m.key === selectedMetric) || HEALTH_METRICS[0],
    [selectedMetric]
  );

  const manualReadings = health.readingsFor(selectedMetric);
  const demoPoints = useMemo(
    () => getDemoSeries(selectedMetric, range, anchorDay),
    [selectedMetric, range, anchorDay]
  );

  // Combine demo series with latest manual points (manual points stay clearly labeled; never mixed silently)
  const chartPoints = useMemo(() => {
    if (manualReadings.length >= 2) {
      return manualReadings
        .slice(0, 7)
        .reverse()
        .map((r) => ({
          id: r.id,
          label: formatDayKey(r.dayKey).split(',')[0],
          value: r.systolic ?? r.value ?? 0,
          isDemo: false,
        }));
    }
    return demoPoints;
  }, [manualReadings, demoPoints]);

  const values = chartPoints.map((p) => Number(p.value || 0));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);
  const W = 290;
  const H = 110;
  const padY = 16;

  const coords = chartPoints.map((p, idx) => {
    const x = chartPoints.length === 1 ? W / 2 : (idx / (chartPoints.length - 1)) * (W - 24) + 12;
    const y = H - padY - ((Number(p.value) - minVal) / span) * (H - padY * 2);
    return { ...p, x, y };
  });
  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const handleSaveManual = () => {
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
          Wearables don’t monitor fetal heart rate or diagnose preeclampsia. Demo values are shown until you log manual readings.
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
            label={manualReadings.length >= 2 ? 'Manual' : 'Demo'}
            bg={manualReadings.length >= 2 ? Colors.secondaryContainer : Colors.surfaceContainerLow}
            color={manualReadings.length >= 2 ? Colors.onSecondaryContainer : Colors.onSurfaceVariant}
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
          <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
            <Rect x={0} y={padY + 10} width={W} height={H - (padY + 10) * 2} rx={8} fill="rgba(168, 181, 138, 0.16)" />
            <Line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke="rgba(45, 58, 71, 0.08)" strokeDasharray="4 4" />
            {coords.length > 1 && (
              <Polyline fill="none" stroke={Colors.primary} strokeWidth="2.5" points={polylinePoints} />
            )}
            {coords.map((c) => (
              <Circle key={c.id} cx={c.x} cy={c.y} r="4" fill={c.isDemo ? Colors.tertiary : Colors.primary} />
            ))}
          </Svg>
          <View style={styles.axisRow}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>{chartPoints[0]?.label}</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>{chartPoints[Math.floor(chartPoints.length / 2)]?.label}</T>
            <T v="labelSm" color={Colors.onSurfaceVariant}>{chartPoints[chartPoints.length - 1]?.label}</T>
          </View>
        </View>
      </View>

      {/* Stat Cards Grid */}
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <View style={styles.rowBetween}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Blood Pressure</T>
            <Pill
              label={latestBp ? (latestBp.source === 'ocr' ? 'OCR' : 'Manual') : 'Demo'}
              bg={latestBp ? Colors.secondaryContainer : Colors.surfaceContainerLow}
              color={latestBp ? Colors.onSecondaryContainer : Colors.onSurfaceVariant}
            />
          </View>
          <T v="headlineMd">
            {latestBp ? `${latestBp.systolic}/${latestBp.diastolic}` : '118/76'} <T v="labelSm" color={Colors.onSurfaceVariant}>mmHg</T>
          </T>
        </View>

        <View style={styles.statCard}>
          <View style={styles.rowBetween}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Resting HR</T>
            <Pill
              label={latestHr ? 'Manual' : 'Demo'}
              bg={latestHr ? Colors.secondaryContainer : Colors.surfaceContainerLow}
              color={latestHr ? Colors.onSecondaryContainer : Colors.onSurfaceVariant}
            />
          </View>
          <T v="headlineMd">
            {latestHr ? latestHr.value : '74'} <T v="labelSm" color={Colors.onSurfaceVariant}>bpm</T>
          </T>
        </View>

        <View style={styles.statCard}>
          <View style={styles.rowBetween}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>SpO2</T>
            <Pill label="Demo" bg={Colors.surfaceContainerLow} color={Colors.onSurfaceVariant} />
          </View>
          <T v="headlineMd">98 <T v="labelSm" color={Colors.onSurfaceVariant}>%</T></T>
        </View>

        <View style={styles.statCard}>
          <View style={styles.rowBetween}>
            <T v="labelSm" color={Colors.onSurfaceVariant}>Sleep</T>
            <Pill label="Demo" bg={Colors.surfaceContainerLow} color={Colors.onSurfaceVariant} />
          </View>
          <T v="headlineMd">7.7 <T v="labelSm" color={Colors.onSurfaceVariant}>hrs</T></T>
        </View>
      </View>

      {/* Manual Readings History */}
      <View style={styles.card}>
        <T v="headlineSm">Manual {metricInfo.label} Readings ({manualReadings.length})</T>
        {manualReadings.length === 0 ? (
          <T v="bodySm" color={Colors.onSurfaceVariant}>
            No manual readings saved yet. Tap “Log Reading” or “Scan BP (OCR)” to record yours.
          </T>
        ) : (
          manualReadings.slice(0, 8).map((r) => (
            <View key={r.id} style={styles.readingRow}>
              <View style={{ flex: 1 }}>
                <T v="labelLg">
                  {r.metric === 'bp' ? `${r.systolic}/${r.diastolic} mmHg` : `${r.value} ${r.unit}`}
                </T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>
                  {formatDayKey(r.dayKey)} • {r.source === 'ocr' ? 'OCR Scan' : 'Manual'}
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
              placeholder="Systolic (118)"
              keyboardType="numeric"
              value={sysInput}
              onChangeText={setSysInput}
            />
            <T v="headlineSm">/</T>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Diastolic (76)"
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
        <PrimaryButton label="Save Reading" onPress={handleSaveManual} />
      </Sheet>

      <ScanReportModal visible={ocrOpen} onClose={() => setOcrOpen(false)} onApplyVitals={handleApplyOcr} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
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
