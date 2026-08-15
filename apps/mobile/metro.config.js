const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

const config = getDefaultConfig(__dirname);

// withUniwindConfig must remain the OUTERMOST wrapper in this file.
module.exports = withUniwindConfig(config, {
  // relative path to global.css (from project root) — also the Tailwind scan root
  cssEntryFile: './global.css',
  // auto-generated theme typings; placed in app/ so TS picks it up automatically
  dtsFile: './app/uniwind-types.d.ts',
  // map Tailwind rem sizing to a px base (RN has no rem unit)
  polyfills: { rem: 14 },
});
