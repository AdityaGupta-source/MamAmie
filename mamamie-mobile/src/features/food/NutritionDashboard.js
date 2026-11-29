import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T, Pill } from '../../components/ui';
import { useFood } from '../../stores/foodStore';
import { PREGNANCY_RDA } from '../../services/gemini';
import FoodScannerModal from './FoodScannerModal';

const RDA_BARS = [
  { key: 'energyKcal', label: 'Calories', unit: 'kcal', target: PREGNANCY_RDA.energyKcal, color: Colors.primary },
  { key: 'proteinG', label: 'Protein', unit: 'g', target: PREGNANCY_RDA.proteinG, color: Colors.secondary },
  { key: 'ironMg', label: 'Iron', unit: 'mg', target: PREGNANCY_RDA.ironMg, color: Colors.primaryContainer },
  { key: 'folateMcg', label: 'Folate', unit: 'mcg', target: PREGNANCY_RDA.folateMcg, color: Colors.tertiary },
  { key: 'calciumMg', label: 'Calcium', unit: 'mg', target: PREGNANCY_RDA.calciumMg, color: Colors.secondary },
  { key: 'dhaMg', label: 'DHA', unit: 'mg', target: PREGNANCY_RDA.dhaMg, color: Colors.primary },
];

export default function NutritionDashboard({ dayKey }) {
  const food = useFood();
  const [scannerOpen, setScannerOpen] = useState(false);

  const meals = food.mealsForDay(dayKey);
  const totals = food.totalsForDay(dayKey);

  return (
    <View style={styles.wrap}>
      {/* Pregnancy RDA Daily Progress Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <T v="headlineSm">Daily Pregnancy Nutrition</T>
            <T v="bodySm" color={Colors.onSurfaceVariant}>
              Targets based on Pregnancy RDA • Estimate
            </T>
          </View>
          <TouchableOpacity style={styles.scanBtn} onPress={() => setScannerOpen(true)} activeOpacity={0.85}>
            <Icon name="photo-camera" size={16} color={Colors.onPrimary} />
            <T v="labelSm" color={Colors.onPrimary} style={{ fontFamily: Fonts.semibold }}>Scan Meal</T>
          </TouchableOpacity>
        </View>

        <View style={styles.bars}>
          {RDA_BARS.map((b) => {
            const val = Number(totals[b.key] || 0);
            const pct = Math.min(100, Math.round((val / b.target) * 100));
            return (
              <View key={b.key} style={styles.barRow}>
                <View style={styles.rowBetween}>
                  <T v="labelSm" style={{ fontFamily: Fonts.semibold }}>{b.label}</T>
                  <T v="labelSm" color={Colors.onSurfaceVariant}>
                    {b.key === 'ironMg' ? val.toFixed(1) : Math.round(val)} / {b.target} {b.unit}
                  </T>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${pct}%`, backgroundColor: b.color }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Meals Logged for Selected Day */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <T v="headlineSm">Meals ({meals.length})</T>
          <Pill label="AI / Offline" bg={Colors.surfaceContainerLow} color={Colors.onSurfaceVariant} />
        </View>

        {meals.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="restaurant" size={24} color={Colors.onSurfaceVariant} />
            <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 6 }}>
              No meals logged for this day yet. Tap “Scan Meal” to analyze a photo or try a sample meal.
            </T>
          </View>
        ) : (
          meals.map((m) => (
            <View key={m.id} style={styles.mealRow}>
              <View style={{ flex: 1 }}>
                <T v="labelLg">{m.title}</T>
                <T v="bodySm" color={Colors.onSurfaceVariant}>
                  {Math.round(m.totals?.energyKcal || 0)} kcal • {Math.round(m.totals?.proteinG || 0)}g protein • {Number(m.totals?.ironMg || 0).toFixed(1)}mg iron
                </T>
              </View>
              <TouchableOpacity onPress={() => food.deleteMeal(m.id)} hitSlop={8}>
                <Icon name="delete-outline" size={20} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      <FoodScannerModal visible={scannerOpen} onClose={() => setScannerOpen(false)} dayKey={dayKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 20,
    gap: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.full,
    gap: 6,
  },
  bars: { gap: 10 },
  barRow: { gap: 4 },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.surfaceContainerLow,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4 },
  empty: { alignItems: 'center', paddingVertical: 16, paddingHorizontal: 12 },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainerLow,
    gap: 10,
  },
});
