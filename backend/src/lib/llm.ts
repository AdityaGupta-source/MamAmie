import { config } from '../config.js';
import { callGemini, type GeminiContent } from './gemini.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const TIMEOUT_MS = 20_000;

export interface LlmCallOptions {
  systemInstruction?: string;
  // Gemini-shaped turns ("model" = assistant) so callers don't care which provider answers.
  contents: GeminiContent[];
  json?: boolean;
  temperature?: number;
}

export type LlmProvider = 'groq' | 'gemini';

const list = (s: string) =>
  s
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

function toGroqMessages(options: LlmCallOptions) {
  const messages: Array<Record<string, unknown>> = [];
  if (options.systemInstruction) messages.push({ role: 'system', content: options.systemInstruction });
  for (const turn of options.contents) {
    const role = turn.role === 'model' ? 'assistant' : 'user';
    const hasImage = turn.parts.some((p) => p.inlineData);
    if (!hasImage) {
      messages.push({ role, content: turn.parts.map((p) => p.text ?? '').join('\n') });
      continue;
    }
    messages.push({
      role,
      content: turn.parts.map((p) =>
        p.inlineData
          ? { type: 'image_url', image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` } }
          : { type: 'text', text: p.text ?? '' }
      ),
    });
  }
  return messages;
}

/**
 * Calls Groq's OpenAI-compatible chat API, trying each configured model in turn. A model that is
 * rate-limited, overloaded, retired or unknown (429/5xx/400/404) falls through to the next one.
 * Returns null if no key is set or every model fails. Never logs prompts or replies (health data).
 */
async function callGroq(options: LlmCallOptions): Promise<string | null> {
  if (!config.GROQ_API_KEY) return null;
  const hasImage = options.contents.some((c) => c.parts.some((p) => p.inlineData));
  const models = list(hasImage ? config.GROQ_VISION_MODELS : config.GROQ_MODELS);
  const messages = toGroqMessages(options);

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(GROQ_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.GROQ_API_KEY}` },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.4,
          ...(options.json ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: controller.signal,
      });
      if (res.status === 401 || res.status === 403) return null; // bad key: other models won't help
      if (!res.ok) continue;
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content;
      if (text?.trim()) return text;
    } catch {
      // Timeout or network failure -> next model
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/** Groq first, then Gemini. Returns the text and which provider produced it, or null. */
export async function callLLM(options: LlmCallOptions): Promise<{ text: string; provider: LlmProvider } | null> {
  const groq = await callGroq(options);
  if (groq) return { text: groq, provider: 'groq' };
  const gemini = await callGemini({
    systemInstruction: options.systemInstruction,
    contents: options.contents,
    responseMimeType: options.json ? 'application/json' : 'text/plain',
  });
  if (gemini) return { text: gemini, provider: 'gemini' };
  return null;
}

/** Parses a JSON reply, tolerating code fences or prose around the object. */
export function parseJsonReply<T = Record<string, unknown>>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(raw.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
}

export const llmConfigured = () => Boolean(config.GROQ_API_KEY || config.GEMINI_API_KEY);
