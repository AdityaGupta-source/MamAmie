// Where Supabase keeps the signed-in session. Phone: the OS keystore via expo-secure-store, split
// into chunks because one entry only holds about 2 KB. Web: browser storage (no keystore there).
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CHUNK = 600; // characters; stays under the limit even for 3-byte scripts

async function chunkCount(key) {
  return Number(await SecureStore.getItemAsync(key)) || 0;
}

const keystore = {
  async getItem(key) {
    const n = await chunkCount(key);
    if (!n) return null;
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${key}_${i}`)));
    return parts.some((p) => p == null) ? null : parts.join('');
  },
  async setItem(key, value) {
    await keystore.removeItem(key);
    const n = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${key}_${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(key, String(n)); // written last, so a half-saved session reads as none
  },
  async removeItem(key) {
    const n = await chunkCount(key);
    await SecureStore.deleteItemAsync(key);
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}_${i}`);
  },
};

export const authStorage = Platform.OS === 'web' ? AsyncStorage : keystore;
