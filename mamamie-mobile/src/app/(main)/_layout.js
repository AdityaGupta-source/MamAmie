import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Slot, usePathname } from 'expo-router';
import Header from '../../components/Header';
import BottomNav from '../../components/BottomNav';
import { useUi } from '../../stores/uiStore';
import { goTab, KEY_FOR_PATH } from '../../services/navigation';
import { useScheduleSync } from '../../stores/useScheduleSync';
import QuickActionsSheet from '../../features/log/QuickActionsSheet';
import { useKeyboardTop } from '../../services/useKeyboard';
import SideNav from '../../components/SideNav';
import { useDesktop } from '../../components/layout';

const SECTION = {
  home: 'Home',
  track: 'Vital Track',
  vault: 'Medical Vault',
  ask: 'Ask MamAmie',
  circle: 'Care Circle',
};

// Sub-screens with a back-arrow header instead of the main header.
const BACK_TITLES = { log: 'Hydration', profile: 'Your Profile' };

// Shared chrome for every in-app screen: Stitch header, the current route, and the bottom nav.
export default function MainLayout() {
  const pathname = usePathname();
  const current = KEY_FOR_PATH[pathname] || 'home';
  const { amber } = useUi();
  useScheduleSync();
  const [quickOpen, setQuickOpen] = useState(false);
  // The tab bar would sit between the content and the keyboard while typing, so hide it then.
  const keyboardOpen = useKeyboardTop() != null;
  const desktop = useDesktop();

  // Remember the last main tab so back-arrow screens return to it.
  const lastTab = useRef('home');
  useEffect(() => {
    if (!BACK_TITLES[current]) lastTab.current = current;
  }, [current]);

  const header = BACK_TITLES[current] ? (
    <Header variant="back" title={BACK_TITLES[current]} onBack={() => goTab(lastTab.current)} onProfile={() => goTab('profile')} />
  ) : (
    <Header section={SECTION[current]} onProfile={() => goTab('profile')} />
  );

  // Wide browser windows get a website layout: sidebar on the left, the page beside it.
  if (desktop) {
    return (
      <View style={[styles.root, styles.desktop]}>
        <SideNav current={current} onChange={goTab} onQuickLog={() => setQuickOpen(true)} />
        <View style={styles.content}>
          {header}
          <View style={styles.content}>
            <Slot />
          </View>
        </View>
        <QuickActionsSheet visible={quickOpen} onClose={() => setQuickOpen(false)} onOpenHydration={() => goTab('log')} />
        {amber && <View pointerEvents="none" style={styles.amber} />}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <View style={styles.content}>
        <Slot />
      </View>
      {!keyboardOpen && <BottomNav current={current} onChange={(key) => (key === 'log' ? setQuickOpen(true) : goTab(key))} />}
      <QuickActionsSheet visible={quickOpen} onClose={() => setQuickOpen(false)} onOpenHydration={() => goTab('log')} />
      {amber && <View pointerEvents="none" style={styles.amber} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
  desktop: { flexDirection: 'row' },
  amber: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(245,158,11,0.15)' },
});
