// Record and play voice journal notes (expo-audio, bundled in Expo Go).
import React, { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Alert, Linking, Platform } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  useAudioPlayer,
  useAudioPlayerStatus,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { Colors, Radius } from '../../constants/theme';
import { Icon, T } from '../../components/ui';
import { MAX_VOICE_NOTE_MS, formatDuration, voiceNoteUri, voiceNoteExists } from '../../services/voiceNotes';

// Big mic button → live timer + stop. Calls onRecorded({ uri, durationMs }) with the cache file,
// and onRecordingChange(bool) so the parent can block saving mid-recording.
export function VoiceRecorder({ onRecorded, onRecordingChange }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [starting, setStarting] = useState(false);
  const stopping = useRef(false);
  const recording = state.isRecording;

  useEffect(() => {
    onRecordingChange?.(recording);
  }, [recording, onRecordingChange]);

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    const durationMs = recorder.getStatus().durationMillis || state.durationMillis;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      if (recorder.uri) onRecorded({ uri: recorder.uri, durationMs });
    } catch {
      Alert.alert('Recording failed', 'The voice note could not be saved. Please try again.');
    } finally {
      stopping.current = false;
    }
  };

  // Stop at the length limit.
  useEffect(() => {
    if (recording && state.durationMillis >= MAX_VOICE_NOTE_MS) stop();
  });

  const start = async () => {
    setStarting(true);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted && Platform.OS === 'web') {
        Alert.alert('Microphone access needed', 'Allow the microphone for this site in your browser, then try again.');
        return;
      }
      if (!perm.granted) {
        Alert.alert('Microphone access needed', 'Allow MamAmie to use the microphone to record voice notes.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('Recording unavailable', 'The microphone could not be started. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <View style={styles.recBox}>
      <TouchableOpacity
        onPress={recording ? stop : start}
        disabled={starting}
        style={[styles.micBtn, recording && styles.micBtnOn]}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Start recording a voice note'}
      >
        <Icon name={recording ? 'stop' : 'mic'} size={32} color={Colors.onPrimary} />
      </TouchableOpacity>
      {recording ? (
        <>
          <View style={styles.row6}>
            <View style={styles.liveDot} />
            <T v="headlineSm">{formatDuration(state.durationMillis)}</T>
          </View>
          <T v="bodySm" color={Colors.onSurfaceVariant}>Recording… tap to stop</T>
        </>
      ) : (
        <>
          <T v="labelLg">Tap to record</T>
          <T v="bodySm" color={Colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
            Speak freely. Your voice note stays private {Platform.OS === 'web' ? 'in this browser' : 'on this phone'}, up to {MAX_VOICE_NOTE_MS / 60000} minutes.
          </T>
        </>
      )}
    </View>
  );
}

// Play / pause with a progress bar. Remount with key={uri} when the file changes.
export function VoiceNotePlayer({ uri, durationMs }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration * 1000 : durationMs || 0;
  const pos = Math.min(status.currentTime * 1000, total);
  const progress = total > 0 ? pos / total : 0;

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    if (status.didJustFinish || (total > 0 && pos >= total - 150)) await player.seekTo(0);
    player.play();
  };

  return (
    <View style={styles.player}>
      <TouchableOpacity onPress={toggle} style={styles.playBtn} accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause voice note' : 'Play voice note'}>
        <Icon name={status.playing ? 'pause' : 'play-arrow'} size={26} color={Colors.onPrimary} />
      </TouchableOpacity>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <View style={styles.rowBetween}>
          <T v="labelSm" color={Colors.onSurfaceVariant}>{formatDuration(pos)}</T>
          <T v="labelSm" color={Colors.onSurfaceVariant}>{formatDuration(total)}</T>
        </View>
      </View>
    </View>
  );
}

// Player for a note already saved on an entry; explains when the file is not on this phone
// (entries sync between phones, recordings do not).
export function SavedVoiceNote({ note }) {
  const [exists, setExists] = useState(null);
  useEffect(() => {
    let live = true;
    voiceNoteExists(note).then((ok) => live && setExists(ok));
    return () => {
      live = false;
    };
  }, [note]);

  if (exists === null) return null;
  if (!exists) {
    return (
      <View style={[styles.player, { gap: 8 }]}>
        <Icon name="mic-off" size={20} color={Colors.onSurfaceVariant} />
        <T v="bodySm" color={Colors.onSurfaceVariant} style={{ flex: 1 }}>
          This voice note ({formatDuration(note.durationMs)}) was recorded on another phone and is only stored there.
        </T>
      </View>
    );
  }
  const uri = voiceNoteUri(note);
  return <VoiceNotePlayer key={uri} uri={uri} durationMs={note.durationMs} />;
}

const styles = StyleSheet.create({
  row6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recBox: { alignItems: 'center', gap: 6, padding: 20, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  micBtn: {
    width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary, marginBottom: 6,
    shadowColor: Colors.primary, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  micBtnOn: { backgroundColor: Colors.error, shadowColor: Colors.error },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.error },
  player: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow },
  playBtn: { width: 44, height: 44, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.surfaceContainer, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: Colors.primary },
});
