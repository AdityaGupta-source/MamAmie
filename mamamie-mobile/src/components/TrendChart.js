// Line chart with real axes: y-axis values and grid, x-axis labels, a shaded typical-range band,
// optional limit lines and an optional second series (e.g. diastolic blood pressure).
// Draws in real pixels (measured width) so text is never stretched.
import React, { useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Polyline, Circle, Line, Text as SvgText } from 'react-native-svg';
import { Colors, Fonts } from '../constants/theme';
import { T } from './ui';

const AXIS_W = 40; // room for y-axis labels
const PAD_TOP = 14;
const PAD_RIGHT = 14;
const AXIS_H = 24; // room for x-axis labels

function niceStep(range, ticks) {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

function formatTick(v, step) {
  if (Math.abs(v) >= 1000) return `${Math.round(v / 100) / 10}k`;
  return step < 1 ? v.toFixed(1) : String(Math.round(v));
}

/**
 * points: [{ id, label, value, value2? }]
 * band: { min, max } typical range, shaded
 * limits: [{ value, label }] dashed lines (e.g. 140 and 90 for blood pressure)
 * series: [{ name, color }] legend names for value / value2
 */
export default function TrendChart({ points, unit, band, limits = [], series, height = 200 }) {
  const [width, setWidth] = useState(0);
  const has2 = points.some((p) => p.value2 != null);

  const scale = useMemo(() => {
    const vals = points.flatMap((p) => [p.value, p.value2]).filter((v) => v != null && !Number.isNaN(Number(v))).map(Number);
    if (band) vals.push(band.min, band.max);
    for (const l of limits) vals.push(l.value);
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (lo === hi) {
      lo -= 1;
      hi += 1;
    }
    const step = niceStep(hi - lo, 4);
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return { lo, hi, step, ticks };
  }, [points, band, limits]);

  const plotW = Math.max(0, width - AXIS_W - PAD_RIGHT);
  const plotH = height - PAD_TOP - AXIS_H;
  const y = (v) => PAD_TOP + plotH - ((v - scale.lo) / (scale.hi - scale.lo)) * plotH;
  const x = (i) => AXIS_W + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);

  // Fit x labels to the width: short labels ("Mon") need ~34px, dates ("16 Nov") ~48px.
  const longest = Math.max(...points.map((p) => String(p.label || '').length), 1);
  const maxLabels = Math.max(2, Math.floor(plotW / (longest <= 3 ? 34 : 48)));
  const every = Math.max(1, Math.ceil(points.length / maxLabels));
  const showLabel = (i) => i === points.length - 1 || (i % every === 0 && points.length - 1 - i >= every);
  const line = (key) => points.map((p, i) => (p[key] == null ? null : `${x(i).toFixed(1)},${y(Number(p[key])).toFixed(1)}`)).filter(Boolean).join(' ');
  const c1 = series?.[0]?.color || Colors.primary;
  const c2 = series?.[1]?.color || Colors.tertiary;
  const last = points[points.length - 1];

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && points.length > 0 ? (
          <Svg width={width} height={height}>
            {band ? (
              <Rect
                x={AXIS_W}
                y={y(Math.min(band.max, scale.hi))}
                width={plotW}
                height={Math.max(0, y(Math.max(band.min, scale.lo)) - y(Math.min(band.max, scale.hi)))}
                fill="rgba(168,181,138,0.22)"
              />
            ) : null}

            {/* y grid + labels */}
            {scale.ticks.map((t) => (
              <React.Fragment key={`t${t}`}>
                <Line x1={AXIS_W} x2={AXIS_W + plotW} y1={y(t)} y2={y(t)} stroke="rgba(45,58,71,0.08)" strokeWidth={1} />
                <SvgText x={AXIS_W - 6} y={y(t) + 4} fontSize={10} fill={Colors.onSurfaceVariant} textAnchor="end" fontFamily={Fonts.regular}>
                  {formatTick(t, scale.step)}
                </SvgText>
              </React.Fragment>
            ))}

            {/* axes */}
            <Line x1={AXIS_W} x2={AXIS_W} y1={PAD_TOP} y2={PAD_TOP + plotH} stroke="rgba(45,58,71,0.25)" strokeWidth={1} />
            <Line x1={AXIS_W} x2={AXIS_W + plotW} y1={PAD_TOP + plotH} y2={PAD_TOP + plotH} stroke="rgba(45,58,71,0.25)" strokeWidth={1} />

            {/* limit lines */}
            {limits.map((l) => (
              <React.Fragment key={`l${l.value}`}>
                <Line x1={AXIS_W} x2={AXIS_W + plotW} y1={y(l.value)} y2={y(l.value)} stroke={Colors.error} strokeWidth={1} strokeDasharray="5 4" opacity={0.7} />
                <SvgText x={AXIS_W + plotW} y={y(l.value) - 4} fontSize={9} fill={Colors.error} textAnchor="end" fontFamily={Fonts.medium}>
                  {l.label}
                </SvgText>
              </React.Fragment>
            ))}

            {/* x labels + ticks */}
            {points.map((p, i) =>
              showLabel(i) ? (
                <React.Fragment key={`x${p.id}`}>
                  <Line x1={x(i)} x2={x(i)} y1={PAD_TOP + plotH} y2={PAD_TOP + plotH + 4} stroke="rgba(45,58,71,0.25)" />
                  <SvgText
                    x={x(i)}
                    y={PAD_TOP + plotH + 17}
                    fontSize={10}
                    fill={i === points.length - 1 ? Colors.onSurface : Colors.onSurfaceVariant}
                    textAnchor={i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle'}
                    fontFamily={i === points.length - 1 ? Fonts.semibold : Fonts.regular}
                  >
                    {p.label}
                  </SvgText>
                </React.Fragment>
              ) : null
            )}

            {/* series */}
            {has2 && points.length > 1 ? <Polyline points={line('value2')} fill="none" stroke={c2} strokeWidth={2.5} strokeLinejoin="round" /> : null}
            {points.length > 1 ? <Polyline points={line('value')} fill="none" stroke={c1} strokeWidth={2.5} strokeLinejoin="round" /> : null}
            {points.map((p, i) => (
              <React.Fragment key={`d${p.id}`}>
                {p.value2 != null ? <Circle cx={x(i)} cy={y(Number(p.value2))} r={3.5} fill={Colors.surfaceContainerLowest} stroke={c2} strokeWidth={2} /> : null}
                <Circle cx={x(i)} cy={y(Number(p.value))} r={3.5} fill={Colors.surfaceContainerLowest} stroke={c1} strokeWidth={2} />
              </React.Fragment>
            ))}
          </Svg>
        ) : null}
      </View>

      <View style={styles.legend}>
        {(series || [{ name: unit, color: c1 }]).slice(0, has2 ? 2 : 1).map((s, i) => (
          <View key={s.name} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: i === 0 ? c1 : c2 }]} />
            <T v="labelSm" color={Colors.onSurfaceVariant}>{s.name}</T>
          </View>
        ))}
        {band ? (
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: 'rgba(168,181,138,0.5)', height: 10, borderRadius: 2 }]} />
            <T v="labelSm" color={Colors.onSurfaceVariant}>Typical range</T>
          </View>
        ) : null}
        {last ? (
          <T v="labelSm" color={Colors.onSurface} style={{ marginLeft: 'auto', fontFamily: Fonts.semibold }}>
            Latest {last.value}
            {last.value2 != null ? `/${last.value2}` : ''} {unit}
          </T>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 14, height: 3, borderRadius: 2 },
});
