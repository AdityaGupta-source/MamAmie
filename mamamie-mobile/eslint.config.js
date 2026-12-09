// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Unit tests run in Jest, which provides describe/test/expect.
    files: ['**/__tests__/**/*.js'],
    languageOptions: { globals: globals.jest },
  },
]);
