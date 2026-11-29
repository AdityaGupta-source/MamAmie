import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

// Top edge of the on-screen keyboard in window coordinates, or null when it is hidden.
// Android apps draw edge-to-edge now, so the window no longer shrinks for the keyboard;
// screens with a text box at the bottom must move it up themselves.
export function useKeyboardTop() {
  const [top, setTop] = useState(null);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => setTop(e.endCoordinates.screenY));
    const hide = Keyboard.addListener(hideEvt, () => setTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return top;
}
