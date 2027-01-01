/* Static guards on the two mistakes that are expensive to ship.
 * Both were paid for once already on Jazz Guitar Lab (see its CLAUDE.md): the public web build gave
 * the whole Pro product away for free, and a failed script left a blank page that reads as a broken
 * app to App Review. These are source-level checks on purpose — they fail loudly if a future edit
 * reintroduces either, without needing a browser. */
const test = require('node:test');
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { load } = require('./harness.cjs');

const root = join(__dirname, '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const appjs = read('app.js');
const html = read('index.html');

/* ── Pro must not leak on the public web build ── */
test('the dev unlock is opt-in behind ?dev=1, not the default', () => {
  assert.match(appjs, /IS_DEV/, 'IS_DEV flag must exist');
  assert.match(appjs, /dev=1/, 'the unlock must be gated on an explicit ?dev=1 opt-in');
  assert.match(appjs, /nq-dev/, 'the opt-in should persist under the nq- prefix');
});

test('purchase() and restore() fail closed with no store and no dev flag', () => {
  for (const method of ['purchase', 'restore']) {
    // Grab the method body up to the following `try {`.
    const m = appjs.match(new RegExp(`async ${method}\\(\\)\\{([\\s\\S]*?)try \\{`));
    assert.ok(m, `${method}() should be found`);
    const body = m[1];
    assert.match(body, /if \(!IS_DEV\) return \{ ok:false/,
      `${method}() must refuse to unlock without the dev flag — otherwise the public ` +
      'GitHub Pages build hands out all of Pro for free');
    // The unconditional `_set(true)` that caused the leak must not sit outside a dev guard.
    const setTrue = body.indexOf('_set(true)');
    if (setTrue !== -1) {
      assert.ok(body.lastIndexOf('IS_DEV', setTrue) !== -1,
        `${method}(): _set(true) must come after an IS_DEV guard`);
    }
  }
});

test('native builds never take a local-unlock path', () => {
  for (const method of ['purchase', 'restore']) {
    const m = appjs.match(new RegExp(`async ${method}\\(\\)\\{([\\s\\S]*?)try \\{`));
    assert.match(m[1], /if \(IS_NATIVE\) return \{ ok:false \}/,
      `${method}() must fail closed on native when the store is unavailable`);
  }
});

test('IS_DEV is forced off on native', () => {
  const m = appjs.match(/const IS_DEV = \(\(\) => \{([\s\S]*?)\}\)\(\);/);
  assert.ok(m, 'IS_DEV should be a guarded IIFE');
  assert.match(m[1], /if \(IS_NATIVE\) return false/,
    'a native build must never honour the dev unlock');
});

/* ── The app must never boot to a blank page ── */
test('#root is not empty before React mounts', () => {
  assert.doesNotMatch(html, /<div id="root"><\/div>/,
    'an empty #root renders as a blank page if a script fails');
  assert.match(html, /id="nq-boot"/, 'a boot placeholder must be present');
  assert.match(html, /id="nq-boot-reload"/, 'the failure state needs a Reload button');
});

test('the boot watchdog is registered before the scripts it guards', () => {
  const watchdog = html.indexOf('__nqBootFail');
  const react = html.indexOf('vendor/react.production.min.js');
  const app = html.indexOf('src="app.js"');
  assert.ok(watchdog !== -1 && react !== -1 && app !== -1);
  assert.ok(watchdog < react, 'the watchdog must load before React so it catches its failure');
  assert.ok(watchdog < app, 'the watchdog must load before app.js');
  assert.match(html, /addEventListener\('error'/, 'it must listen for script errors');
  assert.match(html, /setTimeout/, 'it needs a timeout so a silent hang still surfaces');
});

test('the watchdog cannot wipe an app that already mounted', () => {
  assert.match(html, /window\.__nqMounted/, 'the watchdog must check a mounted flag');
  assert.match(appjs, /window\.__nqMounted = true/, 'app.js must set the mounted flag');
});

test('the mount is wrapped so a throw shows the friendly state, not a blank page', () => {
  const m = appjs.match(/try \{[\s\S]*ReactDOM\.createRoot[\s\S]*?\} catch \(err\) \{([\s\S]*?)\}/);
  assert.ok(m, 'the ReactDOM mount must sit inside try/catch');
  assert.match(m[1], /__nqBootFail/, 'the catch must surface the boot-failure UI');
});

/* ── No third-party requests: required for offline boot AND for the Kids Category ── */
test('React is vendored locally, with no remote script tags', () => {
  assert.match(html, /vendor\/react\.production\.min\.js/);
  assert.match(html, /vendor\/react-dom\.production\.min\.js/);
  const remote = html.match(/<script[^>]+src=["'](https?:)?\/\/[^"']+/g);
  assert.strictEqual(remote, null,
    `no remote <script> allowed — it breaks offline boot and sends requests to third parties: ${remote}`);
});

test('app.js makes no network requests at all', () => {
  for (const pattern of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /new WebSocket/]) {
    assert.doesNotMatch(appjs, pattern,
      `${pattern} in app.js — Kids Category apps must not send data to third parties`);
  }
});

test('every link out of the app is behind the parental gate', () => {
  const opens = appjs.match(/window\.open\(/g) || [];
  assert.strictEqual(opens.length, 2, 'two outbound links: the footer (privacy/support) and the rating link');
  // The footer's sits inside a ParentalGate onPass handler.
  assert.match(appjs, /ParentalGate,\{ onPass:\(\)=>\{ window\.open\(/,
    'external links must open only after the parental gate passes');
  // The rating link (and a Buy button with no gate of its own) is on the grown-ups page...
  const page = appjs.slice(appjs.indexOf('function GrownUpsSheet('), appjs.indexOf('function Footer('));
  assert.match(page, /window\.open\(RATE_URL/);
  // ...so that page must only ever open from a gate: the footer's, or the upgrade sheet's.
  assert.strictEqual((appjs.match(/setGrown\(true\)/g) || []).length, 2, 'a new way in needs its own gate');
  assert.match(appjs, /ParentalGate,\{ onPass:\(\)=>\{ setGate\(false\); onGrownUps\(\); \}/);
  assert.match(appjs, /busy \|\| setGate\(\(\)=>onGrownUps\)/);
  assert.strictEqual((appjs.match(/\bonGrownUps\b/g) || []).length, 6, 'onGrownUps is used somewhere new: is it gated?');
  // And the upgrade sheet kids can open still sends buy/restore through the gate.
  assert.match(appjs, /StoreButtons,\{ store, guard:\(fn\)=>setGate\(\(\)=>fn\) \}/);
});

test('the rating link points at this app in the right store, and is absent on the web', () => {
  const on = (p) => load({ Capacitor: { isNativePlatform: () => true, getPlatform: () => p, Plugins: {} } }).RATE_URL;
  assert.strictEqual(load().RATE_URL, '');
  assert.match(on('ios'), /^https:\/\/apps\.apple\.com\/app\/id6826598589\?action=write-review$/);
  assert.match(on('android'), /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.pablohoney\.notequest$/);
});

test('no analytics anywhere: the Kids Category forbids it outright', () => {
  // Guideline 1.3 — no third-party analytics, and no device info to third parties. This is a
  // standing constraint for this app, so track() must be an unconditional no-op.
  assert.match(appjs, /const track = \(_ev, _props\) => \{\};/,
    'track() must be a permanent no-op, not conditional');
  for (const f of ['app.js', 'index.html']) {
    assert.doesNotMatch(read(f), /posthog/i,
      `${f}: no analytics SDK or key may appear — Kids Category apps may not include analytics`);
  }
});

/* ── IAP identifiers: these must match App Store Connect / RevenueCat character for character ── */
test('the product id is this app\'s own, not the one Archtone already owns', () => {
  const A = load();
  // Product IDs are unique across the whole developer account, and Jazz Guitar Lab / Archtone
  // already registered `pro_unlock`, so Note Quest's is namespaced.
  assert.match(appjs, /PRODUCT: 'note_quest_pro_unlock'/,
    "the product id must be 'note_quest_pro_unlock' — 'pro_unlock' belongs to Archtone");
  assert.strictEqual(A.IAP.PRODUCT, 'note_quest_pro_unlock');
  // The entitlement is a different thing and IS shared-shaped across apps: RevenueCat fixes
  // entitlement identifiers at creation and app.js hardcodes this one.
  assert.strictEqual(A.IAP.ENTITLEMENT, 'pro');
});

test('the docs quote the same product id the code uses', () => {
  const id = appjs.match(/PRODUCT: '([^']+)'/)[1];
  for (const f of ['STORE.md', 'codemagic.yaml']) {
    const text = read(f);
    // A bare `pro_unlock` is only legitimate where the text is talking about the sibling app, which
    // really does own that id. Anywhere else it means a doc drifted away from the code.
    const aboutSibling = (line) => /Archtone|Jazz Guitar|14\.99/.test(line);
    const stray = text.split('\n').filter((line) =>
      /(^|[^_a-z])pro_unlock/.test(line) && !line.includes(id) && !aboutSibling(line));
    assert.deepStrictEqual(stray, [],
      `${f} still says 'pro_unlock' where it means '${id}'`);
  }
});

test('the RevenueCat plugin is new enough for this Capacitor major', () => {
  // @revenuecat/purchases-capacitor v11 pins capacitor-swift-pm 7.x, which cannot resolve against
  // Capacitor 8 — the iOS build dies at "Could not resolve package dependencies" during the SPM
  // step, long after npm install has happily succeeded. Archtone lost builds to this; v13+ declares
  // a `@capacitor/core >=8` peer. Keep the two majors in step.
  const deps = JSON.parse(read('package.json')).dependencies;
  const major = (range) => parseInt(String(range).replace(/^[^0-9]*/, ''), 10);
  const cap = major(deps['@capacitor/core']);
  const rc = major(deps['@revenuecat/purchases-capacitor']);
  assert.ok(cap >= 8, `unexpected Capacitor major ${cap} — revisit this pairing`);
  assert.ok(rc >= 13,
    `@revenuecat/purchases-capacitor v${rc} cannot resolve SPM against Capacitor ${cap}; needs >=13`);
  assert.strictEqual(major(deps['@capacitor/ios']), cap, '@capacitor/ios must match @capacitor/core');
});

/* ── Store metadata consistency ── */
test('the bundle id matches between capacitor config and CI', () => {
  const appId = JSON.parse(read('capacitor.config.json')).appId;
  assert.match(appId, /^[a-z0-9.]+$/, 'bundle ids are lowercase dotted');
  assert.ok(read('codemagic.yaml').includes(appId),
    `codemagic.yaml BUNDLE_ID must match capacitor.config.json appId (${appId})`);
});

test('the legal name has no comma, matching the WI Articles', () => {
  for (const f of ['app.js', 'STORE.md']) {
    assert.doesNotMatch(read(f), /Highland Music, LLC/,
      `${f}: the exact legal name is "Highland Music LLC" — no comma`);
  }
});

/* ── CI config: each of these was a real failure on the sibling app ── */
test('the iOS build targets the Xcode project, not a workspace', () => {
  const ci = read('codemagic.yaml');
  // Capacitor 8 uses Swift Package Manager: there is no Podfile and no .xcworkspace.
  assert.doesNotMatch(ci, /xcworkspace/,
    'SPM projects have no .xcworkspace — xcodebuild must target ios/App/App.xcodeproj');
  assert.doesNotMatch(ci, /^\s*cocoapods:/m,
    'this is an SPM project; a cocoapods key makes Codemagic look for a Podfile that does not exist');
  assert.match(ci, /--project ios\/App\/App\.xcodeproj/, 'build-ipa must use --project');
  assert.match(ci, /-resolvePackageDependencies/,
    'Swift packages must be resolved before build-ipa, or it fails with status 74');
});

test('code signing creates the cert and profile rather than only fetching them', () => {
  const ci = read('codemagic.yaml');
  assert.match(ci, /keychain initialize/);
  assert.match(ci, /fetch-signing-files/);
  assert.match(ci, /--create/,
    'a bundle id that has never been built has no profile to fetch — it must be created');
  assert.match(ci, /--certificate-key @env:CERTIFICATE_PRIVATE_KEY/,
    'fetch-signing-files --create cannot build a cert without a private key to derive it from');
  assert.doesNotMatch(ci, /^\s*ios_signing:/m,
    'an ios_signing block triggers automatic signing, which aborts before these scripts run');
});

test('CI reuses the existing App Store Connect integration and credential groups', () => {
  const ci = read('codemagic.yaml');
  assert.match(ci, /app_store_connect: Codemagic CI/,
    'reuse the account-wide integration named "Codemagic CI"');
  for (const group of ['appstore_credentials', 'revenuecat']) {
    assert.match(ci, new RegExp(`- ${group}\\b`), `the ${group} variable group must be referenced`);
  }
});

test('the app icon step fails the build instead of shipping a placeholder', () => {
  const ci = read('codemagic.yaml');
  assert.match(ci, /@capacitor\/assets generate --ios/);
  assert.doesNotMatch(ci, /@capacitor\/assets generate --ios[^\n]*\|\|/,
    'the icon step must not swallow failures — a placeholder icon is an automatic rejection');
  assert.match(ci, /AppIcon-512@2x\.png/, 'the generated icon should be verified');
  const assets = JSON.parse(read('package.json')).devDependencies['@capacitor/assets'];
  assert.ok(assets, '@capacitor/assets must be a pinned devDependency, not an unpinned npx fetch');
});

test('TestFlight only — the App Store submission stays manual', () => {
  const ci = read('codemagic.yaml');
  assert.match(ci, /submit_to_testflight: true/);
  assert.match(ci, /submit_to_app_store: false/,
    'releases are submitted by hand from App Store Connect');
});

test('CI runs the tests before building', () => {
  const ci = read('codemagic.yaml');
  // Match the step lines, not prose — "npm run build" is also mentioned in a comment above them.
  const test_ = ci.indexOf('script: npm test');
  const build = ci.indexOf('script: npm run build');
  assert.ok(test_ !== -1, 'codemagic.yaml must run the test suite');
  assert.ok(build !== -1, 'codemagic.yaml must run the web build');
  assert.ok(test_ < build, 'tests should run before the build');
});

/* ── App name (renamed Note Quest → Note Garden for v1.0.1) ── */
test('the user-facing app name is the same everywhere', () => {
  const name = JSON.parse(read('capacitor.config.json')).appName;
  assert.strictEqual(name, 'Note Garden');
  assert.ok(read('codemagic.yaml').includes(`Set :CFBundleDisplayName ${name}`),
    'codemagic.yaml must set the home-screen name to the same appName');
  const m = JSON.parse(read('manifest.json'));
  assert.strictEqual(m.name, name); assert.strictEqual(m.short_name, name);
  assert.match(read('index.html'), new RegExp(`<title>${name}</title>`));
  assert.ok(read('app.js').includes(`'${name}'`), 'app.js header must show the app name');
  for (const f of ['app.js', 'index.html', 'manifest.json', 'capacitor.config.json']) {
    assert.doesNotMatch(read(f), /Note Quest/, `${f} still shows the old name "Note Quest"`);
  }
});

test('the ids that must never change after first submission are unchanged', () => {
  assert.strictEqual(JSON.parse(read('capacitor.config.json')).appId, 'com.pablohoney.notequest');
  assert.ok(read('app.js').includes("PRODUCT: 'note_quest_pro_unlock'"));
});

test('CI stamps the App Store version from package.json', () => {
  const ver = JSON.parse(read('package.json')).version;
  assert.match(ver, /^\d+\.\d+\.\d+$/);
  assert.match(read('codemagic.yaml'), /agvtool new-marketing-version "\$VER"/,
    'without this, every update is uploaded as 1.0 and refused (closed version train)');
});

/* ── v1.0 was sold as a $4.99 paid download by mistake; those buyers must get Pro for free ── */
test('people who paid for the v1.0 download get Pro without buying it again', () => {
  const { IAP } = load();
  const none = { entitlements: { active: {} } };
  // A v1.0 buyer (the app went live 2026-11-26) — even with no Pro purchase on record.
  assert.strictEqual(IAP._entitled({ ...none, originalPurchaseDate: '2026-11-28T15:04:00Z' }), true);
  // Someone who first downloaded the free app later must still buy Pro.
  assert.strictEqual(IAP._entitled({ ...none, originalPurchaseDate: '2027-01-10T12:00:00Z' }), false);
  // No date on record (receipt not loaded yet) is not treated as a paid buyer.
  assert.strictEqual(IAP._entitled({ ...none, originalPurchaseDate: null }), false);
  assert.strictEqual(IAP._entitled(none), false);
  // Buying Pro still works as before, whatever the download date.
  assert.strictEqual(IAP._entitled({ entitlements: { active: { pro: {} } },
    originalPurchaseDate: '2027-01-10T12:00:00Z' }), true);
  // App Review and TestFlight installs (Apple reports version "1.0" there) must still see the paywall.
  assert.strictEqual(IAP._entitled({ ...none, originalPurchaseDate: '2026-12-06T10:00:00Z',
    originalApplicationVersion: '1.0' }), false);
  // A real v1.0 buyer reports the build number instead, and keeps their free Pro.
  assert.strictEqual(IAP._entitled({ ...none, originalPurchaseDate: '2026-11-28T15:04:00Z',
    originalApplicationVersion: '7' }), true);
  // The cutoff must be on/after launch day, or the early buyers would be locked out.
  assert.ok(Date.parse(IAP.PAID_UNTIL) > Date.parse('2026-11-26T16:20:59Z'));
});

/* ── App icon: Apple rejects icons with transparency, and v1.0's had a see-through strip at the bottom ── */
test('the 1024px App Store icon is exactly 1024x1024 with no transparency', () => {
  const png = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'assets', 'icon.png'));
  assert.strictEqual(png.toString('ascii', 12, 16), 'IHDR');
  assert.strictEqual(png.readUInt32BE(16), 1024, 'width');
  assert.strictEqual(png.readUInt32BE(20), 1024, 'height');
  // Colour type 2 = plain RGB. 6 (RGBA) or 4 (grey+alpha) means the file can hold see-through pixels.
  assert.strictEqual(png[25], 2, 'assets/icon.png must be RGB with no alpha channel');
});

/* ── iOS 27 SDK: an app without the UIScene lifecycle is killed the moment it opens ── */
test('the Capacitor CLI is new enough to generate the scene-based iOS project', () => {
  // codemagic.yaml generates ios/ with `npx cap add ios`, from the CLI's own template. Only
  // @capacitor/cli 8.5+ ships SceneDelegate; 8.4 built an app that crashed at launch on iOS 27
  // (build 1.0.1, 2026-12-05).
  const lock = JSON.parse(read('package-lock.json'));
  const v = lock.packages['node_modules/@capacitor/cli'].version.split('.').map(Number);
  assert.ok(v[0] > 8 || (v[0] === 8 && v[1] >= 5), `@capacitor/cli is ${v.join('.')}; needs 8.5+`);
  assert.match(read('codemagic.yaml'), /UIApplicationSceneManifest/,
    'CI must refuse to build an iOS project without the scene lifecycle');
});

/* ── Daily reminder: only a parent may turn it on ── */
test('notification permission is only ever asked for on the grown-ups page', () => {
  // Apple: Kids apps need the parental gate before permission requests. GrownUpsSheet is behind it (above).
  assert.strictEqual((appjs.match(/requestPermissions/g) || []).length, 1);
  assert.strictEqual((appjs.match(/allowed\(true\)/g) || []).length, 1, 'one place may ask');
  const row = appjs.slice(appjs.indexOf('function ReminderRow('), appjs.indexOf('function GrownUpsSheet('));
  assert.match(row, /allowed\(true\)/, 'and it is the reminder switch');
  assert.strictEqual((appjs.match(/e\(ReminderRow/g) || []).length, 1);
  const page = appjs.slice(appjs.indexOf('function GrownUpsSheet('), appjs.indexOf('function ReadyModal('));
  assert.match(page, /e\(ReminderRow/);
});
