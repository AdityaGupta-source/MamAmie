// Responsive helpers for the web version. Phones (and the native app) keep the mobile layout.
//   desktop (web, ≥ 1024 px): sidebar, wide pages, cards in two columns, centred dialogs
//   tablet  (web, 700–1023 px): mobile layout in a centred column
import React from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

export const DESKTOP_MIN = 1024;
const TABLET_MIN = 700;

export function useScreenSize() {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web') return 'phone';
  if (width >= DESKTOP_MIN) return 'desktop';
  if (width >= TABLET_MIN) return 'tablet';
  return 'phone';
}

export const useDesktop = () => useScreenSize() === 'desktop';

// Extra contentContainerStyle for a screen's main ScrollView: keeps lines readable on wide screens.
export function usePageStyle() {
  const size = useScreenSize();
  if (size === 'desktop') return layout.desktopPage;
  if (size === 'tablet') return layout.tabletPage;
  return null;
}

// A list of cards: stacked on phones; on desktop they flow into two balanced columns
// (CSS columns, set up in services/webSetup.web.js).
export function Columns({ children, gap = 24, style }) {
  const desktop = useDesktop();
  if (!desktop) return <View style={[{ gap }, style]}>{children}</View>;
  return <View dataSet={{ columns: 'two' }} style={style}>{children}</View>;
}

// Bottom sheets become centred dialogs on desktop.
export function useDialogStyles() {
  const desktop = useDesktop();
  return desktop ? { overlay: layout.dialogOverlay, sheet: layout.dialogSheet } : { overlay: null, sheet: null };
}

export const layout = StyleSheet.create({
  desktopPage: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 40, paddingTop: 28, paddingBottom: 64 },
  tabletPage: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  dialogOverlay: { justifyContent: 'center', alignItems: 'center', padding: 32 },
  dialogSheet: { width: '100%', maxWidth: 560, borderRadius: 32 },
  // For dialogs that are already centred: keep them dialog-sized on wide screens.
  narrowDialog: { width: '100%', maxWidth: 480, alignSelf: 'center' },
});
