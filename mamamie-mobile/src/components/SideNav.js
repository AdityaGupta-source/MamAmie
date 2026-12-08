// Desktop web navigation: replaces the phone's bottom tab bar on wide screens.
import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Colors, Fonts, Radius, Shadow } from '../constants/theme';
import { Icon, T, Logo, Avatar } from './ui';
import { useOnboarding } from '../stores/onboardingStore';
import { stagePillLabel } from '../services/pregnancyDating';

const ITEMS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'track', label: 'Track', icon: 'insights' },
  { key: 'vault', label: 'Vault', icon: 'folder-special' },
  { key: 'ask', label: 'Ask', icon: 'auto-awesome' },
  { key: 'circle', label: 'Circle', icon: 'favorite' },
];

// On the website the app is served from /app; link back to the home page there.
function websiteHref() {
  if (Platform.OS !== 'web') return null;
  return window.location.pathname.match(/^(.*\/)app(\/|$)/)?.[1] || null;
}

export default function SideNav({ current, onChange, onQuickLog }) {
  const { profile } = useOnboarding();
  const home = websiteHref();

  return (
    <View style={styles.nav} accessibilityRole="navigation">
      <TouchableOpacity style={styles.brand} onPress={() => onChange('home')} accessibilityLabel="MamAmie home">
        <Logo size={40} />
        <T v="headlineSm" style={{ fontFamily: Fonts.bold }}>MamAmie</T>
      </TouchableOpacity>

      <TouchableOpacity style={styles.quick} onPress={onQuickLog} activeOpacity={0.85} accessibilityLabel="Quick log">
        <Icon name="add" size={22} color={Colors.onPrimary} />
        <T v="labelLg" color={Colors.onPrimary}>Quick log</T>
      </TouchableOpacity>

      <View style={{ gap: 4 }}>
        {ITEMS.map((item) => {
          const active = current === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.item, active && styles.itemActive]}
              onPress={() => onChange(item.key)}
              activeOpacity={0.8}
              accessibilityRole="link"
              accessibilityState={{ selected: active }}
            >
              <Icon name={item.icon} size={22} color={active ? Colors.primary : Colors.onSurfaceVariant} />
              <T v="labelLg" color={active ? Colors.primary : Colors.onSurface} style={active && { fontFamily: Fonts.bold }}>
                {item.label}
              </T>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />

      {home && (
        <TouchableOpacity style={styles.item} onPress={() => window.location.assign(home)} accessibilityRole="link">
          <Icon name="language" size={20} color={Colors.onSurfaceVariant} />
          <T v="labelMd" color={Colors.onSurfaceVariant}>MamAmie website</T>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.profile, current === 'profile' && styles.itemActive]}
        onPress={() => onChange('profile')}
        activeOpacity={0.85}
        accessibilityLabel="Open profile"
      >
        <Avatar name={profile?.displayName} size={40} />
        <View style={{ flex: 1 }}>
          <T v="labelLg" numberOfLines={1}>{profile?.displayName || 'Your profile'}</T>
          <T v="labelSm" color={Colors.primary} numberOfLines={1}>{stagePillLabel(profile)}</T>
        </View>
        <Icon name="settings" size={18} color={Colors.onSurfaceVariant} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    width: 264,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 18,
    gap: 18,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRightWidth: 1,
    borderRightColor: 'rgba(180,106,114,0.12)',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, marginBottom: 6 },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    ...Shadow.primary,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, height: 48, borderRadius: 16 },
  itemActive: { backgroundColor: Colors.primaryFixed },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 20, backgroundColor: Colors.surfaceContainerLow },
});
