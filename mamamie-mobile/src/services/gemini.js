// Phase 6: Maternal Food & Nutrition AI Service.
// Prefers the signed-in Supabase `ai` function, falls back to
// direct Gemini API (when EXPO_PUBLIC_GEMINI_API_KEY is set for demo), and finally
// falls back to deterministic rule-based maternal nutrition estimates offline.
import { api, hasSession } from './api';

const CANDIDATE_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
const TIMEOUT_MS = 12000;

export const PREGNANCY_RDA = {
  energyKcal: 2200,
  proteinG: 75,
  ironMg: 27,
  folateMcg: 600,
  calciumMg: 1000,
  vitaminDMcg: 15,
  fibreG: 28,
  dhaMg: 250,
  cholineMg: 450,
  vitaminCMg: 85,
};

export const SAMPLE_MEALS = [
  {
    id: 'sample_spinach_dal',
    label: 'Spinach Dal',
    description: 'Spinach & yellow lentil dal with 1 bowl brown rice and lemon wedge',
    nutrients: {
      energyKcal: 460,
      proteinG: 21,
      carbohydrateG: 72,
      fatG: 8,
      fibreG: 12,
      ironMg: 6.4,
      folateMcg: 215,
      calciumMg: 145,
      vitaminDMcg: 0,
      vitaminCMg: 34,
      sodiumMg: 380,
      dhaMg: 0,
      cholineMg: 62,
    },
    strengths: ['Rich in plant iron, natural folate, and vitamin C from lemon to boost iron absorption'],
    missing: [
      { nutrient: 'DHA', priority: 'Moderate', whyBabyNeedsIt: 'Supports fetal brain, nervous system, and eye development.' },
      { nutrient: 'Calcium', priority: 'Moderate', whyBabyNeedsIt: 'Builds baby’s bones and teeth while protecting maternal bone density.' },
    ],
  },
  {
    id: 'sample_salmon_quinoa',
    label: 'Salmon Quinoa',
    description: 'Well-cooked grilled salmon, quinoa, steamed broccoli, and avocado',
    nutrients: {
      energyKcal: 590,
      proteinG: 38,
      carbohydrateG: 44,
      fatG: 26,
      fibreG: 9,
      ironMg: 4.1,
      folateMcg: 165,
      calciumMg: 120,
      vitaminDMcg: 11.5,
      vitaminCMg: 68,
      sodiumMg: 410,
      dhaMg: 1100,
      cholineMg: 150,
    },
    strengths: ['Excellent source of DHA, Vitamin D, complete protein, and choline'],
    missing: [
      { nutrient: 'Iron', priority: 'High', whyBabyNeedsIt: 'Supports increased maternal blood volume and oxygen transport to baby.' },
    ],
  },
  {
    id: 'sample_yogurt_berries',
    label: 'Yogurt Berries',
    description: 'Pasteurized Greek yogurt with blueberries, chia seeds, and walnuts',
    nutrients: {
      energyKcal: 340,
      proteinG: 19,
      carbohydrateG: 28,
      fatG: 16,
      fibreG: 7,
      ironMg: 1.8,
      folateMcg: 48,
      calciumMg: 290,
      vitaminDMcg: 2.0,
      vitaminCMg: 22,
      sodiumMg: 95,
      dhaMg: 60,
      cholineMg: 55,
    },
    strengths: ['Strong calcium, probiotics, and gentle protein for digestion'],
    missing: [
      { nutrient: 'Folate', priority: 'High', whyBabyNeedsIt: 'Essential for neural tube health and rapid cell division.' },
    ],
  },
];

function suggestedFoodsFor(dietaryPreference) {
  if (dietaryPreference === 'vegan') {
    return ['Spinach & lentil dal with lemon', 'Algal DHA supplement + walnuts', 'Fortified soy milk & tofu'];
  }
  if (dietaryPreference === 'vegetarian' || dietaryPreference === 'eggetarian') {
    return ['Spinach & lentil dal with lemon', 'Pasteurized Greek yogurt & chia seeds', 'Fortified milk or paneer'];
  }
  return ['Spinach & lentil dal', 'Well-cooked salmon or sardines', 'Pasteurized yogurt with berries'];
}

export function buildRuleBasedFoodAnalysis({ description, dietaryPreference, sampleId }) {
  const sample = SAMPLE_MEALS.find((m) => m.id === sampleId)
    || SAMPLE_MEALS.find((m) => description && m.label.toLowerCase().includes(description.toLowerCase().trim()));

  if (sample) {
    return {
      source: 'offline',
      items: [{ name: sample.label, portion: '1 serving', safeForPregnancy: true, ...sample.nutrients }],
      totals: sample.nutrients,
      rdaTargets: PREGNANCY_RDA,
      gapInsight: {
        strengths: sample.strengths,
        missingNutrients: sample.missing,
        suggestedFoods: suggestedFoodsFor(dietaryPreference),
      },
      disclaimer: 'Estimate — review it',
    };
  }

  const label = description?.trim() || 'Scanned Home Meal';
  const totals = {
    energyKcal: 460,
    proteinG: 19,
    carbohydrateG: 56,
    fatG: 15,
    fibreG: 8,
    ironMg: 4.2,
    folateMcg: 135,
    calciumMg: 195,
    vitaminDMcg: 2.0,
    vitaminCMg: 26,
    sodiumMg: 390,
    dhaMg: 35,
    cholineMg: 85,
  };

  return {
    source: 'offline',
    items: [{ name: label, portion: '1 serving (estimated)', safeForPregnancy: true, ...totals }],
    totals,
    rdaTargets: PREGNANCY_RDA,
    gapInsight: {
      strengths: ['Balanced energy and fibre to support steady blood sugar'],
      missingNutrients: [
        { nutrient: 'Iron & Folate', priority: 'High', whyBabyNeedsIt: 'Supports maternal blood volume and fetal neural development.' },
        { nutrient: 'DHA', priority: 'Moderate', whyBabyNeedsIt: 'Supports fetal brain and eye development.' },
      ],
      suggestedFoods: suggestedFoodsFor(dietaryPreference),
    },
    disclaimer: 'Estimate — review it',
  };
}

async function callDirectGemini({ imageBase64, mimeType, description, dietaryPreference }) {
  const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) return null;

  const parts = [
    {
      text: `Analyze this meal for an expectant or postpartum mother (dietary preference: ${dietaryPreference || 'unspecified'}).${description ? ` Description: ${description}` : ''} Return strict JSON matching: { "items": [{ "name": string, "portion": string, "safeForPregnancy": boolean, "energyKcal": number, "proteinG": number, "carbohydrateG": number, "fatG": number, "fibreG": number, "ironMg": number, "folateMcg": number, "calciumMg": number, "vitaminDMcg": number, "vitaminCMg": number, "sodiumMg": number, "dhaMg": number, "cholineMg": number }], "totals": { ...same 13 numeric keys }, "gapInsight": { "strengths": string[], "missingNutrients": [{ "nutrient": string, "priority": "Moderate"|"High", "whyBabyNeedsIt": string }], "suggestedFoods": string[] } }.`,
    },
  ];
  if (imageBase64) parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });

  const body = {
    systemInstruction: {
      parts: [{ text: 'You are a maternal nutrition assistant. Estimate macro and pregnancy micronutrients conservatively. Output valid JSON only.' }],
    },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json' },
  };

  for (const model of CANDIDATE_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        }
      );
      if (res.status === 429 || res.status === 503) continue;
      if (!res.ok) return null;
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return {
          source: 'ai',
          ...JSON.parse(text),
          rdaTargets: PREGNANCY_RDA,
          disclaimer: 'Estimate — review it',
        };
      }
    } catch {
      // Fall through to next model or offline fallback
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function analyzeFoodMeal({ imageBase64, mimeType = 'image/jpeg', description, dietaryPreference, sampleId }) {
  // 1. Prefer authenticated backend so API keys remain server-side
  if (!sampleId && (await hasSession())) {
    try {
      const res = await api.foodAnalyze({
        ...(imageBase64 ? { imageBase64, mimeType } : {}),
        ...(description ? { description } : {}),
        ...(dietaryPreference ? { dietaryPreference } : {}),
      });
      if (res?.totals) return res;
    } catch {
      // Offline or server unavailable -> try direct Gemini / rule-based fallback
    }
  }

  // 2. Direct Gemini key fallback (demo mode)
  if (!sampleId) {
    const direct = await callDirectGemini({ imageBase64, mimeType, description, dietaryPreference });
    if (direct?.totals) return direct;
  }

  // 3. Offline rule-based estimate
  return buildRuleBasedFoodAnalysis({ description, dietaryPreference, sampleId });
}

export const ASK_DISCLAIMER =
  'Note: This information is for educational maternal support only and is not a medical diagnosis. Please consult your OB-GYN or midwife for personal medical advice.';

export async function askMaternalAssistant({ messages, contextSnapshot }) {
  const recentTurns = (messages || []).slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    text: m.text,
  }));

  // 1. Prefer authenticated backend so API keys remain server-side
  if (await hasSession()) {
    try {
      const res = await api.chat({
        messages: recentTurns,
        ...(contextSnapshot ? { contextSnapshot } : {}),
      });
      if (res?.reply) return res;
    } catch {
      // Offline or server unavailable -> fall through
    }
  }

  // 2. Direct Gemini key fallback (demo mode)
  const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (key) {
    const contextLines = [];
    if (contextSnapshot?.stage) contextLines.push(`Stage: ${contextSnapshot.stage}`);
    if (contextSnapshot?.stage === 'loss') contextLines.push('The user recently had a pregnancy loss. Be gentle and unhurried; focus on her recovery and feelings.');
    if (contextSnapshot?.gestationalWeek != null) contextLines.push(`Week: ${contextSnapshot.gestationalWeek}`);
    if (contextSnapshot?.trimester != null) contextLines.push(`Trimester: ${contextSnapshot.trimester}`);
    if (contextSnapshot?.dietaryPreference) contextLines.push(`Diet: ${contextSnapshot.dietaryPreference}`);
    if (contextSnapshot?.todayCalories != null) contextLines.push(`Today logged nutrition: ${Math.round(contextSnapshot.todayCalories)} kcal`);
    if (contextSnapshot?.triggerShield) contextLines.push('Trigger Shield is ON: avoid pregnancy milestones, baby-size comparisons, or fetal kick prompts.');

    const systemInstruction = [
      'You are MamAmie, a warm, calm, evidence-grounded maternal wellness companion.',
      'Never diagnose, prescribe, or calculate medication doses.',
      'If the user describes red-flag symptoms (severe bleeding, chest pain, trouble breathing, vision changes with severe headache, reduced fetal movement, or self-harm), urge immediate emergency medical care (112 / OB triage).',
      contextLines.length ? `User context: ${contextLines.join(' | ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const contents = recentTurns.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    for (const model of CANDIDATE_MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents,
            }),
            signal: controller.signal,
          }
        );
        if (res.status === 429 || res.status === 503) continue;
        if (!res.ok) break;
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            source: 'ai',
            reply: `${text.trim()}\n\n${ASK_DISCLAIMER}`,
            disclaimer: ASK_DISCLAIMER,
          };
        }
      } catch {
        // Fall through
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // 3. Offline fallback
  const babyMovement = contextSnapshot?.stage === 'pregnant' && !contextSnapshot?.triggerShield ? ', or reduced baby movement' : '';
  return {
    source: 'offline',
    reply: `I am currently offline or unable to reach the assistant service. If you have any urgent symptoms (heavy bleeding, severe headache with vision changes, chest pain, trouble breathing${babyMovement}), please contact your doctor, midwife, or emergency services (112) right away.\n\n${ASK_DISCLAIMER}`,
    disclaimer: ASK_DISCLAIMER,
  };
}
