import { createPersistedStore } from './createPersistedStore';
import { newId } from '../services/ids';

export const ASSISTANT_DEFAULT = {
  messages: [],
};

const store = createPersistedStore('assistant', ASSISTANT_DEFAULT, (setState) => ({
  appendMessage(msg) {
    const record = {
      id: msg.id || newId('msg'),
      role: msg.role, // 'user' | 'assistant' | 'emergency'
      text: msg.text,
      source: msg.source || null,
      at: msg.at || Date.now(),
    };
    setState((st) => ({
      ...st,
      messages: [...(st.messages || []), record].slice(-60),
    }));
    return record;
  },
  clearHistory() {
    setState({ messages: [] });
  },
}));

export const AssistantProvider = store.Provider;
export const useAssistant = store.useStore;
