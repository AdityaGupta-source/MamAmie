import React, { useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Columns, useDesktop, usePageStyle } from '../../components/layout';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { useVault, saveFileToVault, uploadAttachmentToServer } from '../../stores/vaultStore';
import { useJournal } from '../../stores/journalStore';
import { useAuth } from '../../stores/authStore';
import { useSync } from '../../stores/syncStore';
import { makeEntry, minutesNow, doseStatusTitle } from '../../models/journal';
import { toDayKey, formatDayKey } from '../../services/dayKey';
import { openVaultFile, useVaultUri } from '../../services/vaultFiles';
import ExplainReportSheet from './ExplainReportSheet';
import { newId } from '../../services/ids';

const TABS = [
  { key: 'reports', label: 'Reports & Docs' },
  { key: 'photos', label: 'Photos' },
  { key: 'medications', label: 'Medications' },
];

function formatBytes(bytes) {
  if (!bytes) return 'Local file';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Thumb({ localUri }) {
  const uri = useVaultUri(localUri);
  return uri ? <Image source={{ uri }} style={styles.thumb} /> : <View style={styles.thumb} />;
}

export default function VaultScreen() {
  const page = usePageStyle();
  const desktop = useDesktop();
  const [tab, setTab] = useState('reports');
  const vault = useVault();
  const journal = useJournal();
  const auth = useAuth();
  const sync = useSync();
  const [explaining, setExplaining] = useState(null); // { title, attachment? } while the sheet is open
  const todayKey = toDayKey();

  const handleAddedFile = async ({ sourceUri, filename, mimeType, category }) => {
    const saved = await saveFileToVault({ sourceUri, filename, mimeType });
    const rec = vault.addAttachment({
      id: saved.id,
      title: filename,
      filename,
      mimeType,
      localUri: saved.localUri,
      sizeBytes: saved.sizeBytes,
      category,
      dayKey: todayKey,
    });

    journal.upsertEntry(
      makeEntry({
        title: filename,
        category: category === 'photo' ? 'photo' : 'test',
        dayKey: todayKey,
        timeMinutes: minutesNow(),
        attachments: [rec.id],
      })
    );

    if (auth.isSignedIn && sync.enabled) {
      uploadAttachmentToServer(rec).then((remoteId) => {
        if (remoteId) vault.markUploaded(rec.id, remoteId);
      });
    }
  };

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to add scans or photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const asset = res.assets[0];
    await handleAddedFile({
      sourceUri: asset.uri,
      filename: asset.fileName || `${newId('scan')}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
      category: tab === 'photos' ? 'photo' : 'report',
    });
  };

  const pickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const asset = res.assets[0];
    await handleAddedFile({
      sourceUri: asset.uri,
      filename: asset.name || `${newId('report')}.pdf`,
      mimeType: asset.mimeType || 'application/pdf',
      category: 'report',
    });
  };

  const openFile = (att) =>
    openVaultFile(att.localUri, att.mimeType).catch((e) => Alert.alert('Could not open this file', e?.message || 'Please try again.'));

  const filteredAttachments = useMemo(
    () =>
      (vault.state.attachments || []).filter((a) =>
        tab === 'photos' ? a.category === 'photo' : a.category !== 'photo'
      ),
    [vault.state.attachments, tab]
  );

  const journalReports = useMemo(
    () =>
      (journal.state.entries || []).filter(
        (e) => (tab === 'photos' ? e.category === 'photo' : e.category === 'test') && !(e.attachments || []).length
      ),
    [journal.state.entries, tab]
  );

  const schedules = journal.state.medicationSchedules || [];
  const doseLogs = journal.state.doseLogs || [];
  const takenCount = doseLogs.filter((l) => l.status === 'taken').length;
  const adherencePct = doseLogs.length ? Math.round((takenCount / doseLogs.length) * 100) : null;

  return (
    <ScrollView contentContainerStyle={[styles.scroll, page]} showsVerticalScrollIndicator={false}>
      {/* Segmented Filter */}
      <View style={[styles.segmentWrap, desktop && styles.narrow]}>
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setTab(t.key)}
              activeOpacity={0.85}
            >
              <T
                v="labelSm"
                color={active ? Colors.onPrimary : Colors.onSurfaceVariant}
                style={{ fontFamily: Fonts.semibold }}
              >
                {t.label}
              </T>
            </TouchableOpacity>
          );
        })}
      </View>

      {tab === 'medications' ? (
        <View style={styles.section}>
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View>
                <T v="headlineSm">Medication & Supplements</T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>
                  {adherencePct != null ? `${adherencePct}% adherence across ${doseLogs.length} logged doses` : 'No doses logged yet'}
                </T>
              </View>
              <Pill
                label={`${schedules.length} active`}
                bg={Colors.secondaryContainer}
                color={Colors.onSecondaryContainer}
              />
            </View>

            {schedules.length === 0 ? (
              <View style={styles.empty}>
                <Icon name="medication" size={26} color={Colors.onSurfaceVariant} />
                <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 6 }}>
                  Add medications from the + Quick Log button or Track calendar to monitor adherence here.
                </T>
              </View>
            ) : (
              schedules.map((s) => {
                const todayLog = (journal.doseLogsByDay[todayKey] || []).find((l) => l.medicationId === s.id);
                return (
                  <View key={s.id} style={styles.medRow}>
                    <View style={{ flex: 1 }}>
                      <T v="labelLg">{s.name}</T>
                      <T v="bodySm" color={Colors.onSurfaceVariant}>
                        {[s.dose, s.instructions].filter(Boolean).join(' • ') || 'Daily schedule'}
                      </T>
                      {todayLog && (
                        <T v="labelSm" color={Colors.secondary} style={{ marginTop: 2 }}>
                          Today: {doseStatusTitle(todayLog.status)}
                        </T>
                      )}
                    </View>
                    <View style={styles.row8}>
                      <TouchableOpacity
                        style={styles.doseBtn}
                        onPress={() => journal.logDose({ medicationId: s.id, timeMinutes: null }, 'taken', todayKey)}
                      >
                        <T v="labelSm" color={Colors.onSecondaryContainer}>Taken</T>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.doseBtn, { backgroundColor: Colors.surfaceContainerLow }]}
                        onPress={() => journal.logDose({ medicationId: s.id, timeMinutes: null }, 'skipped', todayKey)}
                      >
                        <T v="labelSm" color={Colors.onSurfaceVariant}>Skip</T>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          {/* Upload Action Row */}
          <View style={[styles.row8, desktop && styles.narrow]}>
            <TouchableOpacity style={styles.primaryPill} onPress={pickPhoto} activeOpacity={0.85}>
              <Icon name="photo-library" size={18} color={Colors.onPrimary} />
              <T v="labelMd" color={Colors.onPrimary}>Upload Photo</T>
            </TouchableOpacity>
            <TouchableOpacity style={styles.softPill} onPress={pickDocument} activeOpacity={0.85}>
              <Icon name="upload-file" size={18} color={Colors.primary} />
              <T v="labelMd" color={Colors.primary}>Pick PDF / Doc</T>
            </TouchableOpacity>
          </View>

          {filteredAttachments.length === 0 && journalReports.length === 0 ? (
            <View style={[styles.card, styles.empty]}>
              <View style={styles.emptyIcon}>
                <Icon name="folder-special" size={28} color={Colors.primary} />
              </View>
              <T v="headlineSm" style={{ marginTop: 8 }}>Your {tab === 'photos' ? 'Photo' : 'Medical'} Vault</T>
              <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                Store ultrasound photos, blood test PDFs, and prescriptions securely on your device.
              </T>
            </View>
          ) : (
            <Columns gap={14}>
              {filteredAttachments.map((att) => (
                <View key={att.id} style={styles.card}>
                  <View style={styles.row12}>
                    <TouchableOpacity style={[styles.row12, { flex: 1 }]} onPress={() => openFile(att)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Open ${att.title}`}>
                    {att.mimeType?.startsWith('image/') && att.localUri ? (
                      <Thumb localUri={att.localUri} />
                    ) : (
                      <View style={styles.docIcon}>
                        <Icon name="description" size={24} color={Colors.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <T v="labelLg" numberOfLines={1}>{att.title}</T>
                      <T v="bodySm" color={Colors.onSurfaceVariant}>
                        {formatDayKey(att.dayKey)} • {formatBytes(att.sizeBytes)}
                      </T>
                      <View style={[styles.row8, { marginTop: 4 }]}>
                        <Pill
                          label={att.remoteId ? 'Backed up' : 'On device'}
                          bg={att.remoteId ? Colors.secondaryContainer : Colors.surfaceContainerLow}
                          color={att.remoteId ? Colors.onSecondaryContainer : Colors.onSurfaceVariant}
                        />
                        <T v="labelSm" color={Colors.primary}>Tap to open</T>
                      </View>
                    </View>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => vault.removeAttachment(att)} hitSlop={8} accessibilityLabel={`Delete ${att.title}`}>
                      <Icon name="delete-outline" size={20} color={Colors.onSurfaceVariant} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.explainBtn}
                    onPress={() => setExplaining({ title: att.title, attachment: att })}
                    activeOpacity={0.8}
                  >
                    <Icon name="auto-awesome" size={16} color={Colors.primary} />
                    <T v="labelSm" color={Colors.primary} style={{ fontFamily: Fonts.semibold }}>
                      Explain this report in Ask
                    </T>
                  </TouchableOpacity>
                </View>
              ))}

              {journalReports.map((e) => (
                <View key={e.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <T v="labelLg">{e.title}</T>
                      <T v="bodySm" color={Colors.onSurfaceVariant}>
                        {formatDayKey(e.dayKey)} • From Track journal
                      </T>
                    </View>
                    <TouchableOpacity style={styles.explainChip} onPress={() => setExplaining({ title: e.title })}>
                      <T v="labelSm" color={Colors.primary}>Explain</T>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </Columns>
          )}
        </View>
      )}
      {explaining && <ExplainReportSheet title={explaining.title} attachment={explaining.attachment} onClose={() => setExplaining(null)} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingBottom: 110, gap: 14 },
  narrow: { width: '100%', maxWidth: 560 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.full,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.full,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: Colors.primary },
  section: { gap: 12 },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 18,
    gap: 12,
  },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row12: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  primaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: Radius.full,
    gap: 8,
  },
  softPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryFixed,
    paddingVertical: 13,
    borderRadius: Radius.full,
    gap: 8,
  },
  empty: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 14 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryFixed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumb: { width: 54, height: 54, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerLow },
  docIcon: {
    width: 54,
    height: 54,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryFixed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  explainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primaryFixed,
    paddingVertical: 10,
    borderRadius: Radius.full,
  },
  explainChip: {
    backgroundColor: Colors.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainerLow,
    gap: 10,
  },
  doseBtn: {
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
});
