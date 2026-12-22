// "Explain this report": reads the photo on the phone, lets the user check and trim the text, and only
// then hands it to Ask. PDFs, and any file in the browser, can't be read, so she can type the values.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Colors, Fonts, Radius } from '../../constants/theme';
import { T } from '../../components/ui';
import { PrimaryButton } from '../../components/forms';
import Sheet from '../../components/Sheet';
import { useAuth } from '../../stores/authStore';
import { useUi } from '../../stores/uiStore';
import { goTab } from '../../services/navigation';
import { readReportText } from '../../services/reportText';
import { MAX_REPORT_CHARS, buildReportQuestion } from '../../services/reportQuestion';

export default function ExplainReportSheet({ title, attachment, onClose }) {
  const auth = useAuth();
  const { setPendingAsk } = useUi();
  const canRead = !!attachment?.localUri && !!attachment.mimeType?.startsWith('image/');
  const [reading, setReading] = useState(canRead);
  const [readText, setReadText] = useState('');
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (!canRead) return undefined;
    let live = true;
    readReportText(attachment.localUri)
      .catch(() => '')
      .then((text) => {
        if (!live) return;
        const clean = text.trim().slice(0, MAX_REPORT_CHARS);
        setReadText(clean);
        setDetails(clean);
        setReading(false);
      });
    return () => {
      live = false;
    };
  }, [canRead, attachment?.localUri]);

  const ask = () => {
    setPendingAsk(buildReportQuestion({ title, details, readText }));
    onClose();
    goTab('ask');
  };

  const signIn = () => {
    onClose();
    router.push('/auth');
  };

  return (
    <Sheet
      visible
      title="Explain this report"
      onClose={onClose}
      footer={
        auth.isSignedIn ? (
          <PrimaryButton label="Ask MamAmie" icon="auto-awesome" disabled={reading} onPress={ask} />
        ) : (
          <>
            <T v="bodySm" color={Colors.onSurfaceVariant}>AI answers need a free account.</T>
            <PrimaryButton label="Sign in or create account" icon="arrow-forward" onPress={signIn} />
          </>
        )
      }
    >
      <T v="labelLg">{title}</T>
      {reading ? (
        <View style={styles.reading}>
          <ActivityIndicator color={Colors.primary} />
          <T v="bodySm" color={Colors.onSurfaceVariant}>Reading your report on this device…</T>
        </View>
      ) : (
        <>
          <T v="bodySm" color={Colors.onSurfaceVariant}>
            {readText
              ? 'We read this from your photo. Check it against the report, and remove your name or anything else you want to keep private.'
              : 'MamAmie can’t read this file by itself. Type the results you want explained, or leave this empty for general guidance.'}
          </T>
          <TextInput
            value={details}
            onChangeText={setDetails}
            multiline
            maxLength={MAX_REPORT_CHARS}
            placeholder="e.g. Haemoglobin 10.8 g/dL (normal 11–14)"
            placeholderTextColor="rgba(83,67,68,0.6)"
            style={styles.input}
            accessibilityLabel="Report details"
          />
          <T v="labelSm" color={Colors.onSurfaceVariant}>Only this text and the report’s title are sent to the AI, not the file.</T>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  reading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16 },
  input: { minHeight: 140, padding: 14, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerLow, color: Colors.onSurface, textAlignVertical: 'top', fontFamily: Fonts.regular, fontSize: 14 },
});
