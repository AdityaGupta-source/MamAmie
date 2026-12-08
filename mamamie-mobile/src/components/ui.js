import React from 'react';
import { Text, View, StyleSheet, Image } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { Colors, Type, Radius, Shadow } from '../constants/theme';

// Material Symbols names from the Stitch HTML that live in the community set instead.
const COMMUNITY = {
  footprint: 'foot-print',
  stethoscope: 'stethoscope',
  'water-bottle': 'bottle-soda-classic',
};

export function Icon({ name, size = 20, color = Colors.onSurface, style }) {
  if (COMMUNITY[name]) {
    return <MaterialCommunityIcons name={COMMUNITY[name]} size={size} color={color} style={style} />;
  }
  return <MaterialIcons name={name} size={size} color={color} style={style} />;
}

// Typed text: <T v="headlineSm" color={...}>
export function T({ v = 'bodyMd', color = Colors.onSurface, style, children, ...rest }) {
  return (
    <Text style={[Type[v], { color }, style]} {...rest}>
      {children}
    </Text>
  );
}

export function Card({ style, children, radius = Radius.lg, padding = 24 }) {
  return (
    <View style={[styles.card, { borderRadius: radius, padding }, style]}>{children}</View>
  );
}

export function Pill({ label, bg, color, icon, dot, style, textVariant = 'labelSm' }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon ? <Icon name={icon} size={14} color={color} /> : null}
      <T v={textVariant} color={color} style={{ fontFamily: Type.labelMd.fontFamily }}>
        {label}
      </T>
    </View>
  );
}

export function ProgressRing({ size = 120, stroke = 10, progress = 0.6, color = Colors.primary, track = Colors.surfaceContainerLow, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

// MamAmie mark, redrawn from the Stitch design (mother silhouette with a sage dot).
const LOGO = require('../../assets/images/logo.png');

// MamAmie logo (mother bear holding her cub), the same artwork as the iOS app icon.
export function Logo({ size = 32 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(180,106,114,0.18)' }}>
      <Image source={LOGO} style={{ width: size, height: size }} resizeMode="cover" accessibilityLabel="MamAmie logo" />
    </View>
  );
}

// The user's initial in a soft circle. Neutral for every stage (no stock photo of a pregnancy).
export function Avatar({ name, size = 36 }) {
  const initial = (name || '').trim().charAt(0).toUpperCase() || 'M';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[Type.labelLg, { color: Colors.primary, fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5) }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    ...Shadow.card,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
