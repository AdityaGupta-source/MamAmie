import React, { createContext, useContext, useMemo, useState } from 'react';

// Non-persisted, app-wide UI state (the night-feed amber overlay lives above every tab, and a question handed to Ask).
const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [amber, setAmber] = useState(false);
  // A question another screen wants Ask to send: { text, screenText }. Ask clears it when it sends.
  const [pendingAsk, setPendingAsk] = useState(null);
  const value = useMemo(() => ({ amber, setAmber, pendingAsk, setPendingAsk }), [amber, pendingAsk]);
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi must be used inside UiProvider');
  return ctx;
}
