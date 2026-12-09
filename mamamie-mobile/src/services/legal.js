// The website, and its privacy policy and terms pages. On the web app they open from the same site.
import { Linking, Platform } from 'react-native';

export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || 'https://mamamie.vercel.app';

// The site root this web app is served under ("" on the phone).
function webRoot() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const base = window.location.pathname.match(/^(.*?)\/app(\/|$)/)?.[1];
  return base != null ? `${window.location.origin}${base}` : null;
}

export function legalUrl(kind) {
  return `${webRoot() ?? SITE_URL}/${kind === 'terms' ? 'terms' : 'privacy'}.html`;
}

export function openLegalPage(kind) {
  const url = legalUrl(kind);
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url).catch(() => {});
}
