// Reads the text in a photo of a report, on the phone. Nothing is uploaded.
import { NativeModules } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

// Throws Error('OCR_UNAVAILABLE') in Expo Go and the browser.
export async function readReportText(uri) {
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
