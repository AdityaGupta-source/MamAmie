// Optional shortcut during onboarding: photograph or upload a medical report, read it on the phone,
// and suggest answers from it. The report itself is kept in the Medical Vault.
import React, { useState } from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet, Alert, NativeModules, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Colors, Fonts } from '../../constants/theme';
import { T, Icon } from '../../components/ui';
import { SecondaryButton, PrimaryButton } from '../../components/forms';
import { useVault, saveFileToVault } from '../../stores/vaultStore';
import { toggleChip, MULTIPLE_TYPES } from '../../models/onboarding';
import { extractProfileHints, hasHints, SAMPLE_ONBOARDING_REPORT } from '../../utils/reportProfileHints';
import { SectionCard } from './StepLayout';

const FIELD_LABELS = {
  medicalConditions: 'Health condition',
  previousComplications: 'Past complication',
  allergies: 'Allergy',
  medicationsAndSupplements: 'Medicine',
};

async function readText(uri) {
  // Required lazily: the native module isn't in Expo Go or on web, and must not crash the bundle there.
  // The JS wrapper loads everywhere, but only a native build has the module behind it.
  if (!NativeModules.TextRecognition) throw new Error('OCR_UNAVAILABLE');
  let TextRecognition;
  try {
    TextRecognition = require('@react-native-ml-kit/text-recognition').default;
  } catch {
    throw new Error('OCR_UNAVAILABLE');
  }
  const small = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1400 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
  const res = await TextRecognition.recognize(small.uri);
  return res?.text || '';
}

// Flattens hints into a reviewable list of { id, field, value, label }.
function toSuggestions(h) {
  const out = [];
  for (const field of Object.keys(FIELD_LABELS)) {
    for (const value of h[field]) out.push({ id: `${field}:${value}`, field, value, label: `${FIELD_LABELS[field]}: ${value}` });
  }
  if (h.multiplePregnancyType) {
    const title = MULTIPLE_TYPES.find((t) => t.key === h.multiplePregnancyType)?.title;
    out.push({ id: 'babies', field: 'multiplePregnancyType', value: h.multiplePregnancyType, label: `Expecting: ${title}` });
  }
  return out;
}

export default function ReportScanCard({ draft, set }) {
  const vault = useVault();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  const [note, setNote] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [picked, setPicked] = useState({});
  const [readings, setReadings] = useState([]);
  const [applied, setApplied] = useState(false);
  const [ocrMissing, setOcrMissing] = useState(false);

  function showHints(text) {
    const h = extractProfileHints(text);
    const list = toSuggestions(h);
    setSuggestions(list);
    setPicked(Object.fromEntries(list.map((s) => [s.id, true])));
    setReadings(h.readings);
    setApplied(false);
    setOcrMissing(false);
    setNote(hasHints(h) ? null : 'We read the report but found nothing to fill in. You can still answer below.');
  }

  async function keep({ uri, filename, mimeType }) {
    const file = await saveFileToVault({ sourceUri: uri, filename, mimeType });
    vault.addAttachment({ id: file.id, title: filename, filename, mimeType, localUri: file.localUri, sizeBytes: file.sizeBytes, category: 'report' });
    setSaved((n) => n + 1);
  }

  async function handleImage(asset) {
    setBusy(true);
    setNote(null);
    try {
      await keep({ uri: asset.uri, filename: asset.fileName || `Report ${new Date().toLocaleDateString()}.jpg`, mimeType: asset.mimeType || 'image/jpeg' });
      showHints(await readText(asset.uri));
    } catch (e) {
      setSuggestions([]);
      setOcrMissing(e?.message === 'OCR_UNAVAILABLE');
      setNote(
        e?.message === 'OCR_UNAVAILABLE'
          ? Platform.OS === 'web'
            ? 'Saved to your Medical Vault. Reading text from photos works only in the Android app, so please answer below.'
            : 'Saved to your Medical Vault. Reading text from photos needs the installed MamAmie app (not Expo Go).'
          : 'Saved to your Medical Vault, but we could not read it. Try a sharper, well-lit photo.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera access', 'Allow camera access to scan a report.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled && res.assets?.[0]) await handleImage(res.assets[0]);
  }

  async function pickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Photo access', 'Allow photo access to choose a report.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled && res.assets?.[0]) await handleImage(res.assets[0]);
  }

  async function pickPdf() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setBusy(true);
    try {
      await keep({ uri: a.uri, filename: a.name || 'Report.pdf', mimeType: 'application/pdf' });
      setSuggestions([]);
      setNote('PDF saved to your Medical Vault. To fill answers from it, scan a photo of the page instead.');
    } catch {
      setNote('Could not save that file. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    const patch = {};
    for (const s of suggestions) {
      if (!picked[s.id]) continue;
      if (s.field === 'multiplePregnancyType') {
        patch.multiplePregnancyType = s.value;
      } else {
        const list = patch[s.field] || draft[s.field] || [];
        patch[s.field] = list.includes(s.value) ? list : toggleChip(list, s.value);
      }
    }
    set(patch);
    setApplied(true);
  }

  const chosen = suggestions.filter((s) => picked[s.id]).length;

  return (
    <SectionCard title="Have medical reports?" subtitle={Platform.OS === 'web' ? 'Keep an ultrasound report, prescription or discharge summary in your Vault. Optional.' : 'Photograph an ultrasound report, prescription or discharge summary and we’ll suggest answers. Optional.'} icon="document-scanner">
      <View style={styles.row}>
        <SecondaryButton label="Take photo" icon="photo-camera" onPress={takePhoto} style={styles.btn} />
        <SecondaryButton label="Gallery" icon="photo-library" onPress={pickPhoto} style={styles.btn} />
        <SecondaryButton label="PDF" icon="picture-as-pdf" onPress={pickPdf} style={styles.btn} />
      </View>

      {busy ? (
        <View style={styles.status}>
          <ActivityIndicator color={Colors.primary} />
          <T v="bodySm" color={Colors.onSurfaceVariant}>{Platform.OS === 'web' ? 'Saving your report…' : 'Reading your report on this phone…'}</T>
        </View>
      ) : null}

      {note ? (
        <View style={styles.note}>
          <Icon name="info-outline" size={18} color={Colors.onSecondaryContainer} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="bodySm" color={Colors.onSecondaryContainer}>{note}</T>
            {ocrMissing && Platform.OS !== 'web' ? (
              <TouchableOpacity onPress={() => showHints(SAMPLE_ONBOARDING_REPORT)} accessibilityRole="button">
                <T v="labelMd" color={Colors.primary}>Try it with a sample report</T>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {suggestions.length ? (
        <View style={{ gap: 8 }}>
          <T v="labelLg" style={{ fontFamily: Fonts.semibold }}>Found in your report — tick what’s right</T>
          {suggestions.map((s) => (
            <TouchableOpacity
              key={s.id}
              style={styles.item}
              onPress={() => setPicked((p) => ({ ...p, [s.id]: !p[s.id] }))}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!picked[s.id] }}
            >
              <Icon name={picked[s.id] ? 'check-box' : 'check-box-outline-blank'} size={22} color={Colors.primary} />
              <T v="bodyMd" style={{ flex: 1 }}>{s.label}</T>
            </TouchableOpacity>
          ))}
          {readings.length ? <T v="bodySm" color={Colors.onSurfaceVariant}>Also read: {readings.join(' · ')}</T> : null}
          {applied ? (
            <View style={styles.status}>
              <Icon name="check-circle" size={18} color={Colors.primary} />
              <T v="bodySm" color={Colors.primary}>Added to your answers. You can change them below and on the next steps.</T>
            </View>
          ) : (
            <PrimaryButton label={`Add ${chosen} to my answers`} icon="check" onPress={apply} disabled={!chosen} />
          )}
        </View>
      ) : null}

      {saved ? <T v="bodySm" color={Colors.onSurfaceVariant}>{saved} report{saved > 1 ? 's' : ''} saved to your Medical Vault.</T> : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { flexGrow: 1, paddingHorizontal: 12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 16, backgroundColor: 'rgba(216,229,183,0.6)' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
});
