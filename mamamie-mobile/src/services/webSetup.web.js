// Browser-only setup, imported once by the root layout.
import { Alert } from 'react-native';

// react-native-web ships Alert.alert as an empty function, so every message would silently vanish.
// Map it to the browser dialogs: one button is a notice; otherwise each action is offered in turn.
Alert.alert = (title, message, buttons) => {
  const text = [title, message].filter(Boolean).join('\n\n');
  if (!buttons || buttons.length < 2) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  const cancel = buttons.find((b) => b.style === 'cancel');
  const action = buttons.filter((b) => b !== cancel).find((b) => window.confirm(`${text}\n\nOK = ${b.text}`));
  (action || cancel)?.onPress?.();
};

// The layout adapts to the window in components/layout.js (sidebar, wide pages, centred dialogs).
// <Columns> flows its cards into two balanced columns on desktop; CSS columns do that best, and
// React Native styles cannot express them, so they live here.
const style = document.createElement('style');
style.textContent = `
  [data-columns="two"] { display: block !important; column-count: 2; column-gap: 24px; }
  [data-columns="two"] > * { break-inside: avoid; margin-bottom: 24px; }
`;
document.head.appendChild(style);
