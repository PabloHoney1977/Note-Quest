/* Guards for the Android (Google Play) build, added 2026-12-21.
 * Android can't be compiled in the cloud session that set it up, so the first real build happens on
 * Codemagic. These checks catch the cheap-to-make, slow-to-discover mistakes before that build runs:
 * a changed id, an unsigned or unnumbered bundle, the wrong RevenueCat key, an advertising-ID
 * permission in a children's app, and the back button closing the app from inside a sheet. */
const test = require('node:test');
const assert = require('node:assert');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');
const { load } = require('./harness.cjs');

const root = join(__dirname, '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const cap = JSON.parse(read('capacitor.config.json'));
const gradle = read('android/app/build.gradle');
const manifest = read('android/app/src/main/AndroidManifest.xml');

const ANDROID = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' } };
const IOS = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } };

test('the Android app uses the same permanent id and name as the iPhone app', () => {
  assert.strictEqual(cap.appId, 'com.pablohoney.notequest');
  assert.match(gradle, /applicationId "com\.pablohoney\.notequest"/,
    'the Play package name can never change after the first upload');
  assert.match(gradle, /namespace = "com\.pablohoney\.notequest"/);
  const strings = read('android/app/src/main/res/values/strings.xml');
  assert.match(strings, new RegExp(`<string name="app_name">${cap.appName}</string>`));
  assert.match(strings, new RegExp(`<string name="title_activity_main">${cap.appName}</string>`));
});

test('release bundles are signed by Codemagic and numbered so Play accepts each upload', () => {
  assert.match(gradle, /versionCode System\.getenv\("BUILD_NUMBER"\)/,
    'Play refuses an upload whose versionCode is not higher than the last one');
  assert.match(gradle, /versionName appVersion/);
  assert.match(gradle, /JsonSlurper\(\)\.parse\(file\('\.\.\/\.\.\/package\.json'\)\)\.version/,
    'the version people see must come from package.json, like the iOS build');
  for (const v of ['CM_KEYSTORE_PATH', 'CM_KEYSTORE_PASSWORD', 'CM_KEY_ALIAS', 'CM_KEY_PASSWORD']) {
    assert.ok(gradle.includes(`System.getenv("${v}")`), `build.gradle must read ${v}`);
  }
  assert.match(gradle, /signingConfig signingConfigs\.release/);
});

test("a children's app never asks for the advertising ID", () => {
  // Google Play Families policy. A library can add this permission on its own; the manifest strips it.
  assert.match(manifest, /com\.google\.android\.gms\.permission\.AD_ID" tools:node="remove"/);
  assert.match(manifest, /xmlns:tools="http:\/\/schemas\.android\.com\/tools"/);
  // The only permission the app itself needs is the internet (for the store).
  const asked = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"\s*\/>/g)].map(m => m[1]);
  assert.deepStrictEqual(asked, ['android.permission.INTERNET']);
});

test('the practice reminder: plugin wired in, its icon present, and no exact-alarm permission', () => {
  assert.match(manifest, /android\.permission\.SCHEDULE_EXACT_ALARM" tools:node="remove"/);
  assert.match(read('native/rc-bridge.mjs'), /window\.LocalNotifications = LocalNotifications/);
  assert.match(read('android/app/capacitor.build.gradle'), /capacitor-local-notifications/);
  const icon = cap.plugins.LocalNotifications.smallIcon;
  assert.ok(existsSync(join(root, `android/app/src/main/res/drawable/${icon}.xml`)), 'without it Android shows a generic icon');
});

test('the Capacitor Android library matches the core library it runs with', () => {
  const pkg = JSON.parse(read('package.json'));
  const major = (v) => +String(v).replace(/^[^\d]*/, '').split('.')[0];
  assert.ok(pkg.dependencies['@capacitor/android'], '@capacitor/android must be a dependency');
  assert.ok(pkg.dependencies['@capacitor/app'], '@capacitor/app is needed for the back button');
  assert.strictEqual(major(pkg.dependencies['@capacitor/android']), major(pkg.dependencies['@capacitor/core']));
});

test('the launcher icon is a real adaptive icon, not the Capacitor placeholder', () => {
  const res = 'android/app/src/main/res';
  const xml = read(`${res}/mipmap-anydpi-v26/ic_launcher.xml`);
  assert.match(xml, /@mipmap\/ic_launcher_foreground/);
  assert.match(xml, /@mipmap\/ic_launcher_background/);
  assert.doesNotMatch(xml, /inset/, 'an inset shrinks the character a second time (it was tiny)');
  for (const dpi of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground', 'ic_launcher_background']) {
      assert.ok(existsSync(join(root, res, `mipmap-${dpi}`, `${f}.png`)), `missing mipmap-${dpi}/${f}.png`);
    }
  }
  // xxxhdpi layers are the full 108dp canvas: 108 × 4 = 432 px.
  const png = readFileSync(join(root, res, 'mipmap-xxxhdpi', 'ic_launcher_foreground.png'));
  assert.strictEqual(png.readUInt32BE(16), 432);
});

/* ── Codemagic ── */
test('Codemagic builds a signed Android bundle with the Google Play key, after the tests', () => {
  const ci = read('codemagic.yaml');
  const i = ci.indexOf('android-release:');
  assert.ok(i !== -1, 'codemagic.yaml needs an android-release workflow');
  const wf = ci.slice(i);
  assert.match(wf, /android_signing:\s*\n\s*- note_garden_upload_keystore/);
  assert.match(wf, /- revenuecat\b/, 'RC_ANDROID_KEY lives in the revenuecat group');
  assert.match(wf, /NATIVE_PLATFORM: android/);
  assert.match(wf, /java: 21/);
  assert.match(wf, /npx cap sync android/);
  assert.match(wf, /\.\/gradlew bundleRelease/);
  assert.match(wf, /\*\.aab/, 'the .aab must be kept as an artifact for the first manual upload');
  const t = wf.indexOf('script: npm test'), b = wf.indexOf('script: npm run build');
  assert.ok(t !== -1 && b !== -1 && t < b, 'tests must run before the Android build');
});

/* ── RevenueCat key: each store has its own, and the build must embed the right one ── */
function prepare(env) {
  const clean = { ...process.env };
  for (const k of ['CI', 'NATIVE_PLATFORM', 'RC_IOS_KEY', 'RC_ANDROID_KEY']) delete clean[k];
  return spawnSync(process.execPath, ['scripts/prepare-www.mjs'], { cwd: root, env: { ...clean, ...env }, encoding: 'utf8' });
}

test('an Android release build refuses to ship without the Google Play key', () => {
  const r = prepare({ CI: '1', NATIVE_PLATFORM: 'android', RC_IOS_KEY: 'appl_x' });
  assert.notStrictEqual(r.status, 0, 'a release with no store key would have a dead Unlock button');
  assert.match(r.stderr, /RC_ANDROID_KEY/);
});

test("the build refuses the other store's key", () => {
  const r = prepare({ NATIVE_PLATFORM: 'android', RC_ANDROID_KEY: 'appl_wrongstore' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /goog_/);
});

test('the Android build embeds the Google Play key, and the bridge picks it on Android', () => {
  const r = prepare({ NATIVE_PLATFORM: 'android', RC_ANDROID_KEY: 'goog_testkey123' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(read('www/native.js').includes('goog_testkey123'));
  const bridge = read('native/rc-bridge.mjs');
  assert.match(bridge, /getPlatform\(\) === 'android' \? ANDROID_KEY : IOS_KEY/);
  assert.match(bridge, /window\.CapApp = App/, 'app.js needs @capacitor/app for the back button');
  // Leave www/ as a plain build so nothing test-only lingers.
  prepare({});
});

/* ── App behaviour on Android ── */
test('the free-Pro gift for v1.0 App Store buyers stays on iOS', () => {
  const none = { entitlements: { active: {} } };
  const early = { ...none, originalPurchaseDate: '2026-11-28T15:04:00Z', originalApplicationVersion: '7' };
  const ios = load(IOS), android = load(ANDROID);
  assert.strictEqual(ios.IS_ANDROID, false);
  assert.strictEqual(android.IS_ANDROID, true);
  assert.strictEqual(ios.IAP._entitled(early), true, 'iPhone buyers of the paid v1.0 keep their Pro');
  assert.strictEqual(android.IAP._entitled(early), false, 'nobody ever paid for the Android download');
  assert.strictEqual(android.IAP._entitled({ entitlements: { active: { pro: {} } } }), true,
    'buying Pro on Android unlocks it');
});

test('Android back closes the newest sheet first, and only leaves the app when nothing is open', () => {
  const calls = [];
  let listener = null;
  const capApp = { addListener: (n, f) => { if (n === 'backButton') listener = f; },
    minimizeApp: () => calls.push('minimize') };
  const app = load({ ...ANDROID, CapApp: capApp });
  assert.ok(listener, 'the back-button listener must be registered on Android');
  app.backStack.push(() => calls.push('sheet'), () => calls.push('gate'));
  listener();
  assert.deepStrictEqual(calls, ['gate'], 'back closes the parental gate on top, not the sheet under it');
  app.backStack.length = 0;
  listener();
  assert.deepStrictEqual(calls, ['gate', 'minimize']);
  // Not on iPhone: there is no back button there.
  let iosListener = null;
  load({ ...IOS, CapApp: { addListener: (n, f) => { iosListener = f; } } });
  assert.strictEqual(iosListener, null);
});

test('every sheet and popup registers with the back button', () => {
  const appjs = read('app.js');
  for (const c of ['ParentalGate', 'UpgradeSheet', 'GrownUpsSheet', 'ReadyModal', 'LearnSheet', 'WorkshopModal', 'WorkshopSheet']) {
    const m = appjs.match(new RegExp(`function ${c}\\([^)]*\\)\\{([\\s\\S]{0,400})`));
    assert.ok(m, `${c} not found`);
    assert.match(m[1], /useBackClose\(/, `${c} must call useBackClose, or back quits the app from inside it`);
  }
});

test('the web paywall no longer says Pro is only in the iOS app', () => {
  const appjs = read('app.js');
  assert.doesNotMatch(appjs, /Coming to the App Store/);
  assert.match(appjs, /iPhone, iPad and Android app/);
});
