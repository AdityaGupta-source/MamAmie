import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  StyleSheet,
} from 'react-native';
import { useScreenSize } from '../../components/layout';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { Icon, T } from '../../components/ui';
import { useOnboarding } from '../../stores/onboardingStore';
import { useFood } from '../../stores/foodStore';
import { useAssistant } from '../../stores/assistantStore';
import { useUi } from '../../stores/uiStore';
import { pregnancyStatus } from '../../services/pregnancyDating';
import { toDayKey } from '../../services/dayKey';
import { emergencyMessageFor } from '../../services/safetyScreening';
import { askMaternalAssistant, ASK_DISCLAIMER } from '../../services/gemini';
import { useKeyboardTop } from '../../services/useKeyboard';
import { isShielded, stageOf } from '../../models/stages';

function suggestedQuestionsFor(preg, stage) {
  if (stage === 'planning') {
    return [
      'How long before trying should I start folic acid?',
      'Which tests should I have before trying to conceive?',
      'How can I work out my fertile window?',
    ];
  }
  if (stage === 'loss') {
    return [
      'What is normal bleeding after a miscarriage, and when should I worry?',
      'How can I look after my body while I recover?',
      'How do I cope with grief on hard days?',
    ];
  }
  if (stage === 'postpartum') {
    return [
      'What gentle foods support postpartum recovery and energy?',
      'Which postpartum warning signs mean I should call my doctor?',
      'How can I protect my sleep during night feeds?',
    ];
  }
  const tri = preg?.trimester;
  if (tri === 1) {
    return [
      'What helps ease morning sickness and keep fluids down?',
      'Why is folate important in the first trimester?',
      'Which foods should I avoid during early pregnancy?',
    ];
  }
  if (tri === 3) {
    return [
      'How do I tell Braxton Hicks apart from real labor contractions?',
      'What are healthy iron-rich snacks for the third trimester?',
      'How should I monitor baby movements each day?',
    ];
  }
  return [
    'What are good iron and calcium pairings for pregnancy?',
    'How can I relieve lower back or round ligament discomfort?',
    'What should I prepare for my upcoming glucose screening?',
  ];
}

const ESCALATE = {
  title: 'When to Escalate Immediately',
  icon: 'health-and-safety',
};

const CLINICAL_INSIGHTS = {
  planning: [
    { title: 'Folic Acid Early', body: 'Taking 400 mcg daily from at least a month before conceiving lowers the risk of spine and brain conditions.', icon: 'medication' },
    { title: 'Iron + Vitamin C Pairing', body: 'Pairing plant iron (spinach, lentils) with lemon or citrus boosts absorption, building stores before pregnancy.', icon: 'restaurant' },
    { ...ESCALATE, body: 'Very painful or very heavy periods, or none at all for three months, are worth checking with a doctor.' },
  ],
  pregnant: [
    { title: 'Hydration & Braxton Hicks', body: 'Mild dehydration can trigger harmless practice contractions. Aim for steady sips across the day.', icon: 'water-drop' },
    { title: 'Iron + Vitamin C Pairing', body: 'Pairing plant iron (spinach, lentils) with lemon or citrus boosts absorption naturally.', icon: 'restaurant' },
    { ...ESCALATE, body: 'Sudden severe headache with blurred vision, heavy bleeding, or reduced baby movement always warrant an immediate call.' },
  ],
  postpartum: [
    { title: 'Rest Is Recovery', body: 'Short naps while your baby sleeps help healing and mood more than catching up on chores.', icon: 'bedtime' },
    { title: 'Feeding & Fluids', body: 'Breastfeeding raises your fluid needs. Keep water within reach at every feed.', icon: 'water-drop' },
    { ...ESCALATE, body: 'Heavy bleeding, fever, a painful red breast or wound, or low mood lasting over two weeks need a doctor.' },
  ],
  loss: [
    { title: 'Gentle Nourishment', body: 'Iron-rich foods like lentils, greens and dates help your body recover after bleeding.', icon: 'restaurant' },
    { title: 'Grief Comes in Waves', body: 'Hard days can return without warning, even weeks later. That is normal, and help is always allowed.', icon: 'favorite-border' },
    { ...ESCALATE, body: 'Bleeding that soaks a pad in an hour, fever, or severe pain needs a doctor straight away.' },
  ],
};

// Lightweight markdown-ish renderer for **bold** segments and bullet lines.
function RichText({ text, color }) {
  const lines = String(text || '').split('\n');
  return (
    <View style={{ gap: 4 }}>
      {lines.map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <T key={i} v="bodyMd" color={color} style={{ lineHeight: 20 }}>
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <T key={j} v="bodyMd" color={color} style={{ fontFamily: Fonts.bold }}>
                  {part.slice(2, -2)}
                </T>
              ) : (
                part
              )
            )}
          </T>
        );
      })}
    </View>
  );
}

export default function AskScreen() {
  const [tab, setTab] = useState('chat'); // 'chat' | 'guidance'
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const wide = useScreenSize() !== 'phone';
  const scrollRef = useRef(null);

  // Keep the question box above the keyboard. Apps draw edge-to-edge on Android now, so the window
  // no longer shrinks for the keyboard (checked on a device); iOS never did. Pad the screen by however
  // much the keyboard covers it. If a device does resize, the measured bottom moves up and this is 0.
  const rootRef = useRef(null);
  const [rootBottom, setRootBottom] = useState(null);
  const keyboardTop = useKeyboardTop();
  const keyboardInset = keyboardTop != null && rootBottom != null ? Math.max(0, rootBottom - keyboardTop) : 0;
  const measureRoot = () => rootRef.current?.measureInWindow?.((x, y, w, h) => setRootBottom(y + h));
  useEffect(() => {
    if (keyboardTop != null) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [keyboardTop]);

  const { profile } = useOnboarding();
  const food = useFood();
  const assistant = useAssistant();
  const todayKey = toDayKey();
  const preg = useMemo(() => pregnancyStatus(profile, todayKey), [profile, todayKey]);
  const todayTotals = useMemo(() => food.totalsForDay(todayKey), [food, todayKey]);
  const suggested = useMemo(() => suggestedQuestionsFor(preg, profile?.stage), [preg, profile?.stage]);

  // `screenText` is the part the user wrote, when the question also carries text read from a report.
  const sendQuestion = async (rawQuestion, screenText) => {
    const q = (rawQuestion ?? input).trim();
    if (!q || sending) return;

    setInput('');
    setTab('chat');
    assistant.appendMessage({ role: 'user', text: q });

    // 1. On-device safety screen FIRST — before any AI call.
    const emergency = emergencyMessageFor(screenText ?? q);
    if (emergency) {
      assistant.appendMessage({ role: 'emergency', text: emergency, source: 'safety-screen' });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      return;
    }

    // 2. Call backend /ai/chat (or Gemini / offline fallback).
    setSending(true);
    try {
      const history = [...(assistant.state.messages || []), { role: 'user', text: q }].filter(
        (m) => m.role === 'user' || m.role === 'assistant'
      );
      const res = await askMaternalAssistant({
        messages: history,
        contextSnapshot: {
          stage: profile?.stage,
          gestationalWeek: preg?.week ?? null,
          trimester: preg?.trimester ?? null,
          dietaryPreference: profile?.dietaryPreference,
          conditions: profile?.medicalConditions || [],
          todayCalories: todayTotals?.energyKcal || 0,
          triggerShield: isShielded(profile),
        },
      });
      assistant.appendMessage({ role: 'assistant', text: res.reply, source: res.source });
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Another screen (the Vault's "Explain") handed over a question: send it once the chat has loaded.
  const { pendingAsk, setPendingAsk } = useUi();
  const sendRef = useRef(null);
  useEffect(() => {
    sendRef.current = sendQuestion;
  });
  const chatReady = assistant.loaded && food.loaded;
  useEffect(() => {
    if (!pendingAsk || !chatReady) return;
    setPendingAsk(null);
    sendRef.current(pendingAsk.text, pendingAsk.screenText);
  }, [pendingAsk, chatReady, setPendingAsk]);

  const messages = assistant.state.messages || [];

  return (
    <View ref={rootRef} onLayout={measureRoot} style={[styles.root, wide && styles.wide, { paddingBottom: keyboardInset }]}>
      {/* Segmented Toggle */}
      <View style={styles.segmentWrap}>
        {[
          { key: 'chat', label: 'Ask Chat' },
          { key: 'guidance', label: 'Guidance' },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setTab(t.key)}
              activeOpacity={0.85}
            >
              <T v="labelMd" color={active ? Colors.onPrimary : Colors.onSurfaceVariant} style={{ fontFamily: Fonts.semibold }}>
                {t.label}
              </T>
            </TouchableOpacity>
          );
        })}
      </View>

      {tab === 'guidance' ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.disclaimerCard}>
            <Icon name="info-outline" size={18} color={Colors.primary} />
            <T v="bodySm" color={Colors.onSurfaceVariant} style={{ flex: 1 }}>
              {ASK_DISCLAIMER}
            </T>
          </View>

          <View style={styles.card}>
            <T v="headlineSm">Suggested Questions</T>
            <T v="bodySm" color={Colors.onSurfaceVariant}>
              {preg ? `Tailored for Week ${preg.week} • Trimester ${preg.trimester}` : 'Tap any question to start a chat'}
            </T>
            <View style={{ gap: 8, marginTop: 6 }}>
              {suggested.map((q) => (
                <TouchableOpacity key={q} style={styles.questionChip} onPress={() => sendQuestion(q)} activeOpacity={0.8}>
                  <T v="bodySm" color={Colors.primary} style={{ flex: 1, fontFamily: Fonts.medium }}>{q}</T>
                  <Icon name="arrow-forward" size={16} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <T v="labelSm" color={Colors.onSurfaceVariant} style={{ letterSpacing: 1, marginTop: 4 }}>
            CLINICAL INSIGHTS
          </T>
          {CLINICAL_INSIGHTS[stageOf(profile)].map((c) => (
            <View key={c.title} style={styles.card}>
              <View style={styles.row8}>
                <View style={styles.insightIcon}>
                  <Icon name={c.icon} size={18} color={Colors.primary} />
                </View>
                <T v="labelLg" style={{ flex: 1 }}>{c.title}</T>
              </View>
              <T v="bodySm" color={Colors.onSurfaceVariant}>{c.body}</T>
            </View>
          ))}
        </ScrollView>
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.chatScroll}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.insightIcon}>
                  <Icon name="auto-awesome" size={24} color={Colors.primary} />
                </View>
                <T v="headlineSm" style={{ textAlign: 'center', marginTop: 8 }}>Ask MamAmie</T>
                <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
                  Ask about nutrition, symptoms, or upcoming appointments. Urgent symptoms are screened on-device right away.
                </T>
                <View style={{ width: '100%', gap: 8, marginTop: 14 }}>
                  {suggested.slice(0, 2).map((q) => (
                    <TouchableOpacity key={q} style={styles.questionChip} onPress={() => sendQuestion(q)}>
                      <T v="bodySm" color={Colors.primary} style={{ flex: 1 }}>{q}</T>
                      <Icon name="north-east" size={14} color={Colors.primary} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((m) => {
                if (m.role === 'emergency') {
                  return (
                    <View key={m.id} style={styles.emergencyCard}>
                      <View style={styles.row8}>
                        <Icon name="warning" size={20} color={Colors.error} />
                        <T v="labelLg" color={Colors.error}>Urgent Assessment Recommended</T>
                      </View>
                      <T v="bodySm" color={Colors.onSurface} style={{ lineHeight: 19 }}>{m.text}</T>
                      <TouchableOpacity
                        style={styles.call112Btn}
                        onPress={() => Linking.openURL('tel:112').catch(() => {})}
                        activeOpacity={0.85}
                      >
                        <Icon name="call" size={16} color="#FFFFFF" />
                        <T v="labelMd" color="#FFFFFF">Call Emergency (112)</T>
                      </TouchableOpacity>
                    </View>
                  );
                }

                const isUser = m.role === 'user';
                return (
                  <View key={m.id} style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
                    <RichText text={m.text} color={isUser ? Colors.onPrimary : Colors.onSurface} />
                  </View>
                );
              })
            )}

            {sending && (
              <View style={[styles.bubble, styles.botBubble, styles.row8]}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <T v="bodySm" color={Colors.onSurfaceVariant}>Thinking carefully…</T>
              </View>
            )}

            {messages.length > 0 && (
              <TouchableOpacity style={styles.clearBtn} onPress={assistant.clearHistory}>
                <T v="labelSm" color={Colors.onSurfaceVariant}>Clear conversation</T>
              </TouchableOpacity>
            )}
          </ScrollView>

          {/* Bottom Composer */}
          <View style={[styles.composer, keyboardTop != null && { paddingBottom: 10 }]}>
            <TextInput
              style={styles.input}
              placeholder="Ask a pregnancy or postpartum question…"
              placeholderTextColor={Colors.onSurfaceVariant}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || sending) && { opacity: 0.45 }]}
              disabled={!input.trim() || sending}
              onPress={() => sendQuestion()}
              activeOpacity={0.85}
            >
              <Icon name="arrow-upward" size={20} color={Colors.onPrimary} />
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // A chat reads best in one column, so wide screens get a centred conversation.
  wide: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingTop: 16 },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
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
  scroll: { paddingHorizontal: 20, paddingBottom: 110, gap: 14 },
  chatScroll: { paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
  disclaimerCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.primaryFixed,
    padding: 14,
    borderRadius: Radius.lg,
  },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.md,
    padding: 18,
    gap: 8,
  },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  insightIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primaryFixed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  questionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceContainerLow,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.lg,
  },
  emptyCard: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.md,
    padding: 20,
    alignItems: 'center',
  },
  bubble: {
    maxWidth: '88%',
    padding: 14,
    borderRadius: Radius.md,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 6,
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.surfaceContainerLowest,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: Colors.surfaceContainerHigh,
  },
  emergencyCard: {
    backgroundColor: Colors.errorContainer,
    borderRadius: Radius.md,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  call112Btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.error,
    paddingVertical: 11,
    borderRadius: Radius.full,
  },
  clearBtn: { alignSelf: 'center', paddingVertical: 6 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceContainerHigh,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    textAlignVertical: 'center',
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.onSurface,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
