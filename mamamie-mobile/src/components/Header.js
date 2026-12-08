import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Modal, Linking } from 'react-native';
import { Colors, Radius, Shadow } from '../constants/theme';
import { Icon, T, Logo, Avatar } from './ui';
import { useOnboarding } from '../stores/onboardingStore';
import { stagePillLabel } from '../services/pregnancyDating';
import { useDesktop, layout } from './layout';


// Real phone numbers in India. Tapping one opens the phone's dialler.
const SOS_OPTIONS = [
  { key: 'emergency', icon: 'emergency', title: 'Emergency services · 112', sub: 'Heavy bleeding, severe pain, fits, or trouble breathing', tel: '112', urgent: true },
  { key: 'ambulance', icon: 'local-hospital', title: 'Ambulance · 108', sub: 'Free ambulance to the nearest hospital in most states', tel: '108' },
  { key: 'support', icon: 'support-agent', title: 'Tele-MANAS · 14416', sub: 'Free, confidential mental health support, 24 hours', tel: '14416' },
];

// variant "main": logo + section subtitle + pregnancy pill + SOS + avatar
// variant "back": back arrow + logo + title + avatar (Quick Log)
// "Pregnancy · Week 24", "Postpartum · Week 3", "Planning" — the stage and week under the screen title.
function stageLine(profile) {
  return stagePillLabel(profile).replace(/ W(\d+)$/, ' · Week $1');
}

export default function Header({ section, variant = 'main', title, onBack, onProfile }) {
  const { profile } = useOnboarding();
  const [sosOpen, setSosOpen] = useState(false);
  const desktop = useDesktop();

  const closeSos = () => setSosOpen(false);
  const call = (tel) => Linking.openURL(`tel:${tel}`).catch(() => {});

  return (
    <>
      <View style={[styles.header, desktop && styles.desktopHeader]}>
        {variant === 'back' ? (
          <View style={styles.row}>
            <TouchableOpacity onPress={onBack} style={styles.backBtn} accessibilityLabel="Go back">
              <Icon name="arrow-back-ios-new" size={22} color={Colors.primary} />
            </TouchableOpacity>
            {!desktop && <Logo size={32} />}
            <T v={desktop ? 'headlineMd' : 'headlineSm'} style={{ marginLeft: 4 }}>{title}</T>
          </View>
        ) : (
          <TouchableOpacity style={[styles.row, { gap: 10 }]} onPress={onProfile} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`${title || section}. ${stageLine(profile)}. Open profile`}>
            {!desktop && <Logo size={40} />}
            <View style={{ flexShrink: 1 }}>
              <T v={desktop ? 'headlineMd' : 'headlineSm'} numberOfLines={1} style={{ lineHeight: desktop ? 30 : 22 }}>{section === 'Home' && !desktop ? 'MamAmie' : section}</T>
              <T v="labelSm" numberOfLines={1} color={Colors.primary} style={styles.semibold}>{stageLine(profile)}</T>
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.row}>
          {variant === 'main' && (
            <TouchableOpacity style={styles.sosBtn} activeOpacity={0.85} onPress={() => setSosOpen(true)} accessibilityRole="button" accessibilityLabel="SOS emergency help">
              <Icon name="emergency" size={16} color="#fff" />
              <T v="labelMd" color="#fff" style={styles.semibold}>SOS</T>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onProfile} accessibilityLabel="Open profile" style={styles.avatarRing}>
            <Avatar name={profile?.displayName} size={34} />
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={sosOpen} transparent animationType="fade" onRequestClose={closeSos}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, layout.narrowDialog]}>
            <View style={styles.sheetIcon}>
              <Icon name="emergency" size={28} color={Colors.error} />
            </View>
            <T v="headlineMd" style={{ textAlign: 'center' }}>Get help now</T>
            <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4, marginBottom: 16 }}>
              If you are in danger or very unwell, call now. You can also call your own doctor or hospital.
            </T>

            {SOS_OPTIONS.map((o) => (
              <TouchableOpacity
                key={o.key}
                style={[styles.option, o.urgent && { backgroundColor: Colors.errorContainer }]}
                onPress={() => call(o.tel)}
                activeOpacity={0.85}
                accessibilityRole="link"
                accessibilityLabel={`Call ${o.title}`}
              >
                <Icon name={o.icon} size={22} color={o.urgent ? Colors.onErrorContainer : Colors.primary} />
                <View style={{ flex: 1 }}>
                  <T v="labelLg" color={o.urgent ? Colors.onErrorContainer : Colors.onSurface}>{o.title}</T>
                  <T v="bodySm" color={Colors.onSurfaceVariant}>{o.sub}</T>
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.dismiss} onPress={closeSos}>
              <T v="labelLg" color={Colors.primary}>Close</T>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(180,106,114,0.12)',
    zIndex: 10,
  },
  desktopHeader: { paddingHorizontal: 40, paddingVertical: 16, backgroundColor: 'rgba(247,249,255,0.92)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  backBtn: { minWidth: 36, minHeight: 44, justifyContent: 'center', marginLeft: -6 },
  semibold: { fontFamily: 'PlusJakartaSans_600SemiBold' },
  sosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.error,
    flexShrink: 0,
    ...Shadow.sm,
  },
  avatarRing: { padding: 2, borderRadius: 22, borderWidth: 2, borderColor: Colors.primaryFixed },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,29,41,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    padding: 24,
    alignItems: 'stretch',
  },
  sheetIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.errorContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceContainerLow,
    marginBottom: 8,
  },
  dismiss: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
});
