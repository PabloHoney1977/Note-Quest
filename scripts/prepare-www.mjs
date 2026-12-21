/* Build the Capacitor web bundle (www/). No bundler for the app itself — this just stages the
 * static files, bundles the native RevenueCat bridge, and injects it into the native index.html.
 * The GitHub Pages build serves the repo root directly and never sees www/ or native.js. */
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const WWW = 'www';
rmSync(WWW, { recursive: true, force: true });
mkdirSync(WWW, { recursive: true });

for (const f of ['index.html', 'app.js', 'sw.js', 'manifest.json']) cpSync(f, `${WWW}/${f}`);
for (const d of ['icons', 'vendor']) if (existsSync(d)) cpSync(d, `${WWW}/${d}`, { recursive: true });

// Bundle the native-only bridge. The RevenueCat keys are embedded from the env (set in Codemagic's
// "revenuecat" group): RC_IOS_KEY (`appl_…`) and RC_ANDROID_KEY (`goog_…`). NATIVE_PLATFORM says which
// app this build is for; the iOS workflow doesn't set it, so it defaults to ios.
const platform = process.env.NATIVE_PLATFORM || 'ios';
const keys = { ios: process.env.RC_IOS_KEY || '', android: process.env.RC_ANDROID_KEY || '' };
if (!(platform in keys)) { console.error(`NATIVE_PLATFORM must be ios or android, not "${platform}".`); process.exit(1); }
const keyVar = platform === 'android' ? 'RC_ANDROID_KEY' : 'RC_IOS_KEY';
const key = keys[platform];
const want = platform === 'android' ? 'goog_' : 'appl_';
// A CI (release) build without the key would ship an app whose purchases can't work — fail loudly.
if (!key && process.env.CI) { console.error(`${keyVar} is not set — refusing to build the ${platform} app without in-app purchases.`); process.exit(1); }
// The other store's key in the wrong slot also means no purchases, so catch the mix-up here.
if (key && !key.startsWith(want)) { console.error(`${keyVar} should start with "${want}" — is it the other store's key?`); process.exit(1); }
await build({
  entryPoints: ['native/rc-bridge.mjs'],
  bundle: true,
  format: 'iife',
  outfile: `${WWW}/native.js`,
  define: { RC_IOS_KEY: JSON.stringify(keys.ios), RC_ANDROID_KEY: JSON.stringify(keys.android) },
  logLevel: 'warning',
});

// Load native.js before app.js — only in the Capacitor copy of index.html.
const idx = `${WWW}/index.html`;
let html = readFileSync(idx, 'utf8');
if (!html.includes('native.js')) {
  html = html.replace('<script src="app.js"></script>', '<script src="native.js"></script>\n  <script src="app.js"></script>');
  writeFileSync(idx, html);
}

console.log(`www/ ready for ${platform}` + (key ? ' (RevenueCat key embedded)' : ` — no ${keyVar} set; store purchases will no-op`));
