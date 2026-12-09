// Builds the app for the browser into ../website/app, next to the landing page.
// WEB_BASE_URL: path it is served from (default /app; use /<repo>/app on GitHub Pages).
// EXPO_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY (from .env.local): needed for sign-in, sync and AI.
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const out = path.resolve(__dirname, '../../website/app');
const env = { ...process.env, WEB_BASE_URL: process.env.WEB_BASE_URL || '/app' };

fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --clear --output-dir "${out}"`, { stdio: 'inherit', env });

// A static host has no router, so give every screen its own copy of index.html (survives refresh).
for (const route of ['onboarding', 'auth', 'reset-password', 'edit-profile', 'track', 'log', 'vault', 'ask', 'circle', 'profile']) {
  fs.mkdirSync(path.join(out, route), { recursive: true });
  fs.copyFileSync(path.join(out, 'index.html'), path.join(out, route, 'index.html'));
}

if (!process.env.EXPO_PUBLIC_SUPABASE_URL && !fs.existsSync(path.resolve(__dirname, '../.env.local'))) {
  console.warn('\nNo Supabase settings found (.env.local): sign-in, sync and cloud AI are off in this build.');
}
