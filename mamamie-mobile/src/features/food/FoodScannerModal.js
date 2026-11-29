import React, { useState } from 'react';
import {
  Modal,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { PrimaryButton } from '../../components/forms';
import { useOnboarding } from '../../stores/onboardingStore';
import { useFood } from '../../stores/foodStore';
import { useJournal } from '../../stores/journalStore';
import { makeEntry, minutesNow } from '../../models/journal';
import { toDayKey } from '../../services/dayKey';
import { analyzeFoodMeal, SAMPLE_MEALS } from '../../services/gemini';

export default function FoodScannerModal({ visible, onClose, dayKey }) {
  const targetDay = dayKey || toDayKey();
  const { profile } = useOnboarding();
  const food = useFood();
  const journal = useJournal();

  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [checkpointToast, setCheckpointToast] = useState(false);

  const dietaryPreference = profile?.dietaryPreference;

  const runAnalysis = async ({ imageBase64, mimeType, desc, sampleId }) => {
    setLoading(true);
    setCheckpointToast(false);
    try {
      const res = await analyzeFoodMeal({
        imageBase64,
        mimeType,
        description: desc,
        dietaryPreference,
        sampleId,
      });
      setAnalysis(res);
    } catch {
      Alert.alert('Analysis Unavailable', 'Could not analyze this meal right now.');
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async (useCamera) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', `Please allow ${useCamera ? 'camera' : 'photo library'} access to scan meals.`);
      return;
    }
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    const manipulated = await ImageManipulator.manipulateAsync(
      res.assets[0].uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    setImageUri(manipulated.uri);
    await runAnalysis({ imageBase64: manipulated.base64, mimeType: 'image/jpeg', desc: description });
  };

  const handleSaveMeal = () => {
    if (!analysis) return;
    const title = analysis.items?.[0]?.name || description.trim() || 'Scanned Meal';
    const meal = food.addMeal({
      dayKey: targetDay,
      title,
      items: analysis.items,
      totals: analysis.totals,
      gapInsight: analysis.gapInsight,
      source: analysis.source,
    });
    journal.upsertEntry(
      makeEntry({
        title,
        category: 'food',
        dayKey: targetDay,
        timeMinutes: minutesNow(),
        notes: `${Math.round(analysis.totals?.energyKcal || 0)} kcal • ${Math.round(analysis.totals?.proteinG || 0)}g protein • ${analysis.disclaimer || 'Estimate'}`,
        food: { mealId: meal.id, totals: analysis.totals },
      })
    );
    setAnalysis(null);
    setDescription('');
    setImageUri(null);
    onClose();
  };

  const handleAddCheckpoints = () => {
    const suggestions = analysis?.gapInsight?.suggestedFoods || [];
    for (const s of suggestions.slice(0, 2)) {
      journal.addHabit({
        title: s,
        subtitle: 'Nutrition recommendation',
        icon: 'restaurant',
      });
    }
    setCheckpointToast(true);
  };

  const totals = analysis?.totals;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose} activeOpacity={0.75}>
            <Icon name="chevron-left" size={24} color={Colors.onSurface} />
          </TouchableOpacity>
          <T v="headlineSm">Food & Nutrition Scanner</T>
          <Pill label="Estimate" bg={Colors.secondaryContainer} color={Colors.onSecondaryContainer} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Scanner Card */}
          <View style={styles.card}>
            <View style={styles.previewBox}>
              {loading ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={Colors.primary} />
                  <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 10 }}>
                    Analyzing maternal nutrients…
                  </T>
                </View>
              ) : imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="cover" />
              ) : (
                <View style={styles.centerBox}>
                  <View style={styles.scanIcon}>
                    <Icon name="restaurant" size={28} color={Colors.primary} />
                  </View>
                  <T v="labelLg">Snap a meal or describe it</T>
                  <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                    Estimates calories, protein, iron, folate, calcium & DHA
                  </T>
                </View>
              )}
            </View>

            <View style={styles.row8}>
              <TouchableOpacity style={styles.primaryPill} onPress={() => pickImage(true)} activeOpacity={0.85}>
                <Icon name="photo-camera" size={18} color={Colors.onPrimary} />
                <T v="labelMd" color={Colors.onPrimary}>Scan Photo</T>
              </TouchableOpacity>
              <TouchableOpacity style={styles.softPill} onPress={() => pickImage(false)} activeOpacity={0.85}>
                <Icon name="photo-library" size={18} color={Colors.primary} />
                <T v="labelMd" color={Colors.primary}>Gallery</T>
              </TouchableOpacity>
            </View>

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Or describe your meal (e.g. spinach dal & rice)…"
                placeholderTextColor={Colors.onSurfaceVariant}
                value={description}
                onChangeText={setDescription}
              />
              <TouchableOpacity
                style={[styles.goBtn, !description.trim() && { opacity: 0.45 }]}
                disabled={!description.trim() || loading}
                onPress={() => runAnalysis({ desc: description })}
              >
                <Icon name="arrow-forward" size={18} color={Colors.onPrimary} />
              </TouchableOpacity>
            </View>

            <T v="labelSm" color={Colors.onSurfaceVariant} style={{ marginTop: 12, marginBottom: 6 }}>
              TRY A SAMPLE MEAL
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {SAMPLE_MEALS.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.sampleChip}
                  onPress={() => {
                    setDescription(s.description);
                    setImageUri(null);
                    runAnalysis({ desc: s.description, sampleId: s.id });
                  }}
                >
                  <T v="labelSm" color={Colors.primary} style={{ fontFamily: Fonts.semibold }}>{s.label}</T>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Analysis Result Card */}
          {analysis && totals && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <T v="headlineSm">{analysis.items?.[0]?.name || 'Meal Breakdown'}</T>
                  <T v="bodySm" color={Colors.onSurfaceVariant}>
                    {analysis.disclaimer || 'Estimate — review it'}
                  </T>
                </View>
                <Pill
                  label={analysis.items?.[0]?.safeForPregnancy === false ? 'Review safety' : 'Pregnancy-friendly'}
                  icon="check-circle"
                  bg={Colors.secondaryContainer}
                  color={Colors.onSecondaryContainer}
                />
              </View>

              <View style={styles.macroGrid}>
                {[
                  ['Calories', `${Math.round(totals.energyKcal || 0)} kcal`],
                  ['Protein', `${Math.round(totals.proteinG || 0)} g`],
                  ['Iron', `${Number(totals.ironMg || 0).toFixed(1)} mg`],
                  ['Folate', `${Math.round(totals.folateMcg || 0)} mcg`],
                  ['Calcium', `${Math.round(totals.calciumMg || 0)} mg`],
                  ['DHA', `${Math.round(totals.dhaMg || 0)} mg`],
                ].map(([label, val]) => (
                  <View key={label} style={styles.macroCell}>
                    <T v="labelSm" color={Colors.onSurfaceVariant}>{label}</T>
                    <T v="labelLg" style={{ marginTop: 2 }}>{val}</T>
                  </View>
                ))}
              </View>

              {analysis.gapInsight?.missingNutrients?.length > 0 && (
                <View style={styles.gapBox}>
                  <T v="labelMd" style={{ marginBottom: 6 }}>Pregnancy Nutrient Gap Insight</T>
                  {analysis.gapInsight.missingNutrients.map((m, idx) => (
                    <View key={idx} style={styles.gapItem}>
                      <View style={styles.rowBetween}>
                        <T v="labelSm" color={Colors.primary} style={{ fontFamily: Fonts.semibold }}>
                          {m.nutrient}
                        </T>
                        <T v="labelSm" color={Colors.onSurfaceVariant}>{m.priority} priority</T>
                      </View>
                      <T v="bodySm" color={Colors.onSurfaceVariant} style={{ marginTop: 2 }}>
                        {m.whyBabyNeedsIt}
                      </T>
                    </View>
                  ))}
                </View>
              )}

              {analysis.gapInsight?.suggestedFoods?.length > 0 && (
                <View style={{ marginTop: 10 }}>
                  <T v="labelSm" color={Colors.onSurfaceVariant}>SUGGESTED PAIRINGS</T>
                  <T v="bodySm" style={{ marginTop: 4 }}>
                    {analysis.gapInsight.suggestedFoods.join(' • ')}
                  </T>
                  <TouchableOpacity style={styles.checkpointBtn} onPress={handleAddCheckpoints}>
                    <Icon name={checkpointToast ? 'check' : 'add-task'} size={16} color={Colors.secondary} />
                    <T v="labelSm" color={Colors.secondary} style={{ fontFamily: Fonts.semibold }}>
                      {checkpointToast ? 'Added to Today’s Checkpoints' : 'Add recommendations to checkpoints'}
                    </T>
                  </TouchableOpacity>
                </View>
              )}

              <View style={{ marginTop: 16 }}>
                <PrimaryButton label="Add to Today’s Meals" onPress={handleSaveMeal} />
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceContainerLowest,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16 },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 18,
    gap: 12,
  },
  previewBox: {
    height: 160,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceContainerLow,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImg: { width: '100%', height: '100%' },
  centerBox: { alignItems: 'center', paddingHorizontal: 20 },
  scanIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primaryFixed,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  row8: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  primaryPill: {
    flex: 1.3,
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
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.onSurface,
  },
  goBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sampleChip: {
    backgroundColor: Colors.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  macroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  macroCell: {
    width: '31%',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.md,
    padding: 10,
  },
  gapBox: {
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.lg,
    padding: 12,
    gap: 8,
  },
  gapItem: { paddingTop: 4 },
  checkpointBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
});
