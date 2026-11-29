import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

// Top edge of the on-screen keyboard in window coordinates (same frame as measureInWindow), or null when it is hidden.
// Android apps draw edge-to-edge now, so the window no longer shrinks for the keyboard;
// screens with a text box at the bottom must move it up themselves.
export function useKeyboardTop() {
  const [top, setTop] = useState(null);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    // screenY is in screen coordinates, but measureInWindow is in window coordinates, which on Android
    // leave out the status bar. Measure from the window's bottom edge instead, which both share.
    const show = Keyboard.addListener(showEvt, (e) =>
      setTop(Platform.OS === 'android' ? Dimensions.get('window').height - e.endCoordinates.height : e.endCoordinates.screenY)
    );
    const hide = Keyboard.addListener(hideEvt, () => setTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return top;
}
