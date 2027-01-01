# Note Garden (formerly Note Quest) — Project Context

## Name — renamed 2026-11-26 (Paul's choice)
User-facing name is **Note Garden** (App Store: "Note Garden: Read Music Notes", IAP display "Note
Garden Pro"). v1.0 was approved as "Note Quest"; the rename ships in **v1.0.1**. Reason: an older,
established App Store app called **"Note Quest"** (Glee Music, id1176943393, ~2016) does the same job,
so a teacher saying "get Note Quest" sent parents to *their* app, plus a common-law trademark risk.
**Deliberately NOT renamed** (invisible to users, and changing them breaks things): bundle id
`com.pablohoney.notequest`, product id `note_quest_pro_unlock`, SKU, the `nq-` localStorage keys (renaming
wipes kids' progress), the GitHub repo/Pages URL, and the npm package name. A test keeps the display
name in sync across `capacitor.config.json`, `codemagic.yaml`, `manifest.json`, `index.html`, `app.js`.

## What this is
A **kids' music note-reading game** — read the note on the staff, tap its letter, build a streak.
Part of a "music-app studio" strategy: one shared engine (music theory + Web Audio + interactive
SVG + freemium paywall + Capacitor/RevenueCat/PostHog pipeline) reused across apps that
**cross-promote each other**. Sibling repos: `Jazz-Guitar-App`, `Piano-Chords-Lab`.

**No marketing outside the app (Paul, 2027-01-01):** no teacher outreach kit, no ads. Sales work goes into
the app itself and its store listing. (The teacher channel was the original plan; don't bring it back up.)

## Workflow Preferences (same as the other apps)
- Always use model **claude-opus-4-8**.
- Commit fixes without being asked; push immediately. App served from `main` via **GitHub Pages**
  (root, `main` branch) — landing on `main` = live. No build step.
- **`gh` CLI is NOT installed.** Create repos/Pages via the GitHub REST API using the cached git
  credential: `TOKEN=$(printf "protocol=https\nhost=github.com\n\n" | git credential fill | sed -n 's/^password=//p')`
  then curl/python `api.github.com` (token has `repo` scope).
- **Node IS available locally** (v24.18 as of 2026-10-24) — `npm ci`, `npm test`, `npm run build` all
  work on this machine. (Older note said "no Node locally / use `pip install nodejs-bin`" — stale.)
- **Tests:** `npm test` (`node --test test/*.test.cjs`). `test/harness.cjs` evals `app.js` with stubbed
  browser globals to unit-test its top-level logic, since the app has no exports/build step.

## Stack
Single-file React 18 PWA. React 18.2.0 UMD vendored in `vendor/` (no CDN — works offline/native), no bundler. Everything inline in `app.js`
(`e()` = `React.createElement`). Two `:root` theme blocks in `index.html` (light default —
kid-friendly — + `[data-theme="dark"]`). Capacitor iOS **and Android** + Codemagic wired (native
bridge bundled via esbuild; web app stays build-free — see the Capacitor scaffold below).

## Android (Google Play) — compiled and signed in Codemagic 2026-12-21; Play upload not confirmed
Paul's request ("it's already live on iPhone and should be just about ready for android"). It wasn't
quite: there was no Android project at all. Now on `dev`:
- **`android/` IS committed** (unlike `ios/`, which CI generates): `build.gradle` signs from
  Codemagic's `CM_KEYSTORE_*`, versionCode = `BUILD_NUMBER`, versionName = package.json `version`.
  The manifest **strips `com.google.android.gms.permission.AD_ID`** — Google Play **Families**
  policy (Google's Kids category); never let a library add it back.
- `@capacitor/android` pinned **8.5.3** (= core), plus `@capacitor/app` (back button).
- **RevenueCat key per platform:** `native/rc-bridge.mjs` picks `RC_IOS_KEY` (`appl_`) or
  `RC_ANDROID_KEY` (`goog_`) by `Capacitor.getPlatform()`; `scripts/prepare-www.mjs` reads
  `NATIVE_PLATFORM` (default `ios`, so the iOS workflow is untouched) and in CI refuses a missing or
  wrong-store key.
- **Back button:** `useBackClose(close)` registers each sheet/popup on `backStack`; back closes the
  newest (the parental gate before the sheet under it), never mid-purchase, never skips a Workshop
  choice; with nothing open it calls `minimizeApp`. Any NEW sheet must call `useBackClose`
  (a test lists the ones that exist).
- **Android 15 edge-to-edge:** `#root` and bottom sheets add Capacitor's `--safe-area-inset-*`
  vars, which iOS never sets — the iPhone layout is unchanged.
- `IAP._paidDownload` returns false on Android (the paid v1.0 download was App Store only).
- Icons: `scripts/android-icon-layers.cjs` + `scripts/android-icons.py` (`npm run icons:android`)
  draw a real adaptive icon from `assets/icon.svg`. Don't use `@capacitor/assets` for Android —
  it insets the layers a second time and the character comes out tiny.
- Codemagic workflow **`android-release`** ("Note Garden Android"): keystore ref
  `note_garden_upload_keystore`, group `revenuecat`, java 21, manual start; first `.aab` is uploaded
  to Play Console by hand. Play listing copy + pictures: `play-store/` (`STORE=play node
  scripts/shoot-screenshots.cjs`, `node scripts/play-graphics.cjs`).
- Control panel fact sheet: `highland-app-ops/apps/note-garden.yml` ($4.99, RevenueCat project
  "Note Quest", secret `REVENUECAT_KEY_NOTE_GARDEN` — not yet added).
- **Paul's remaining steps are STORE.md → "Android (Google Play)"** (create Play app, upload key,
  RevenueCat Play app + `goog_` key, build, first upload, app-content forms, test, production).
- Also changed for everyone: the header uses tighter gaps and never wraps "Note Garden" (it wrapped
  at 360px, the commonest Android width, and on a 375px iPhone SE); the web paywall says Pro is in
  "the iPhone, iPad and Android app"; sw cache `nq-v12`.

## v1.1.0 — in-app sales changes (2027-01-01)
Why: 0 App Store ratings, free play lacked Middle C, and the only pitch was a feature list shown to a child.
- **Middle C + D free** on treble (`CLEFS.treble.free` starts at -2); lesson has a 4th page for Middle C.
- **One free Timed round a day:** `trial` state + `nq-trial` (local day last used, written at the first
  answer). `effMode` is `timed` while `trial`; `pickMode` is the only way in.
- **`GrownUpsSheet`** (footer button, or the link on `UpgradeSheet`): progress per note, what Pro adds, buy,
  `RATE_URL` (native only). ⛔ Opens **only from a ParentalGate's onPass**: its buy button and rating link
  have no gate of their own. A test counts the ways in.
- **Progress** is `nq-stats` (last 10 tries per note), on the device only, never sent.
- The Timed clock now pauses while anything covers the game (sheets, workshop).
- `StoreButtons`/`useStore` are shared by both sheets. Store screenshots live in `app-store/`.
- **After the free round** the big button is "Play Timed again 🔒" → `UpgradeSheet`. It doesn't pop up by itself
  (Kids rule 1.3). **No daily cap on Endless** (decided 2027-01-01: no ratings yet, lots of free rivals).
- **`ReadyModal`**: shown once (`nq-ready`) when a free player knows `READY_AT` (8) of the 11 free notes.
- **Days in a row**: `run`/`missed` in `nq-stats`, `dayRun()`; one missed day a week is forgiven. 🔥 is still
  right answers in a row.
- **`Reminder`** (`@capacitor/local-notifications`, setting in `nq-remind`): off until a parent turns it on in
  `GrownUpsSheet`, the only place that may ask for permission (tested). Books 14 single reminders and rebooks
  after play. Keep `isExactNotification:false` (the default opens an Android settings screen) and the manifest's
  removal of `SCHEDULE_EXACT_ALARM`. ⛔ Never use it to sell: it reaches children.
- Next: STORE.md → "v1.1.0".

## What's Built (current `app.js`)
A complete, playable **treble + bass clef note-reading game** with modes, rewards, and IAP:
- Staff model: `step` integer where 0 = the bottom line, +1 per diatonic step (−7px y). Geometry
  is clef-independent; `buildSteps(rootLetter,rootOct,…)` derives step→{letter,octave} from the
  note on the bottom line. `CLEFS` = { treble (E4), bass (G2) }, each with `free` (on-staff) and
  `pro` (ledger incl. middle C) step pools. `buildPool(isPro,clefMode)` → `{clef,step}` questions.
- `Staff` SVG: 5 lines, clef glyph (decorative), note head + stem (flips at the middle line),
  generic ledger lines. `translateZ(0)` compositing hint (iOS filtered-SVG gotcha).
- Game loop: random note → tap one of 7 letters → audio `tone()` + correct/wrong flash → next.
  Score (+10 +streak bonus), streak, persisted best (`nq-best`).
- **Modes** (`MODES`): Endless (free), Timed 60s & Lives ×3 (Pro). Run/results state machine
  (`phase`), `Results` screen (score / accuracy / best streak / sticker shelf).
- **Rewards**: streak milestones (every 5) fire a confetti burst + popping sticker badge;
  collectible `STICKERS` persisted in `nq-stickers`. Keyframes `nq-fall/nq-badge/nq-pop` in `index.html`.
- **Teaching, not just testing** (added 2026-12-07, ships in **v1.0.2**; 1.0.1 was already out, Paul's request — "it's a test, not very helpful for
  actually learning"). Three parts, all free:
  - `LearnSheet` (📖 header button; auto-opens once on first launch, flag `nq-intro`): 3 pages — lines
    with *Every Good Boy Does Fine*, spaces spelling *FACE*, then all 9 climbing the alphabet. Tap a note
    or word to hear it, or "Hear them" plays the run. Bass (*Good Boys Do Fine Always* / *All Cows Eat
    Grass*) appears as a clef toggle for Pro. Sentences live on `CLEFS[*].lineWords/spaceWords`; a test
    checks each word's first letter against the real staff pitches.
  - **Miss review** (`MissReview` + `hintFor(clef,step)`): a wrong answer no longer flashes and moves on.
    The game pauses on the note, drawn green with its name beside it and its line/space lit, shows the
    memory sentence with that word picked out (ledger notes: "count up from the top line: F → G → A";
    Middle C is called out), and the right letter pulses until the kid taps it. The Timed clock pauses
    during review; in Lives mode the results screen waits until after it.
  - **Missed notes come back**: `retry` ref queues each miss to reappear after two other notes, flagged
    "This one again — you've got it!".
- **Sharps/flats** (`nq-acc`, Pro): opt-in toggle. `pick()` attaches a sensible ♯/♭ (~45% of eligible
  notes, skipping E♯/B♯/C♭/F♭); `Staff` draws the accidental glyph; answer needs a ♮/♯/♭ pick
  (`selAcc`) + the letter; audio shifts a semitone.
- **Instrument Workshop** (free retention hook): correct answers accumulate (cumulative,
  streak-independent) toward `BUILD_STAGES` — and **every stage is a customization choice** baked
  into an accumulating `cfg`: instrument (guitar/violin/banjo) → body shape (classic/slim/chunky) →
  color (6 finishes) → sound hole (round/f/star/heart) → strings (silver/gold/rainbow) → sticker
  decal. `Instrument` renders `cfg` as layered SVG (shape = scaleX); each choice option shows a live
  mini-preview via `stage.pv`. Finished instrument (full `cfg`) → `nq-shelf`; then a fresh build
  begins. `WorkshopModal` (choice + completion), `WorkshopSheet` (🔨 header: progress + shelf).
  State in `nq-build`(`{step,prog,cfg}`)/`nq-shelf`(`[{cfg}]`). ~29 correct per instrument.
  Finished/in-progress instruments are **playable** — `PlayableInstrument` taps `playInstrument(cfg)`
  to strum a C-major chord with per-instrument timbre (`TIMBRE`: guitar pluck / banjo bright / violin
  bowed) + an `nq-strum` wiggle.
- **IAP** (`IAP` object): RevenueCat entitlement `pro`, product `note_quest_pro_unlock`. Native path uses
  the Capacitor plugin (`window.Purchases`, key `window.__RC_KEY__`); web/PWA falls back to a local
  unlock (`nq-pro`) so it's testable on Pages. `UpgradeSheet` does purchase + restore. No dev toggle.
  **Early-buyer Pro:** v1.0 went live 2026-11-26 as a $4.99 *paid* download by mistake. From v1.0.1 the app
  is free, and `IAP._paidDownload` grants Pro to anyone whose RevenueCat `originalPurchaseDate` is before
  `IAP.PAID_UNTIL`. **Never remove it or move the cutoff earlier**: those people already paid.
- **App Store / Kids-category compliance:** `ParentalGate` (spelled-out multiplication + keypad) guards
  purchase, restore and the external Privacy/Support links (`Footer`). `IS_NATIVE` → `track()` is a
  no-op in the iOS app (Kids category bars third-party analytics) and `IAP` never takes the web
  local-unlock path natively. Native price label comes from the store (`IAP.price`, localized).
  `navigator.audioSession.type='playback'` so sound plays with the silent switch on.
  Submission kit (listing copy, privacy label, review notes, manual steps): `STORE.md`.
- `PRICE` constant = web fallback label only (native shows the store's localized price). `track()` PostHog helper (`app.loaded`, `paywall.shown`,
  `upgrade.completed`, `sticker.earned`, `run.ended`, `iap.*`). All localStorage keys `nq-` prefixed.

## To Port From Jazz Guitar Lab
- **Real instrument samples** for nicer note playback.
- **Onboarding / tour** patterns.
- ~~`IAP` module~~ — ported (see above). Wire `window.Purchases` + `__RC_KEY__` in the iOS build.

## Freemium Split
- **Free:** treble-clef notes C4–F5 (incl. middle C), lessons, endless mode, one Timed round a day, progress page.
- **Pro:** bass clef, the other notes off the staff, sharps/flats, Timed & Lives any time.
  One-time IAP, **no subscription**.

## Pricing — researched 2026-10-24, recommend keeping `$4.99`
`PRICE` = **`$4.99`** (web fallback label only; native reads the store's localized price).

Market check: **Note Rush — the category leader and the app teachers already recommend — is
`$8.99`, paid up front, with no free tier** (historical low $4.99). That shapes the position:
- Note Quest is **free to try with a $4.99 unlock**, so it undercuts Note Rush on commitment while
  capturing ~55% of its price. Free entry is what makes the **teacher channel** work — a teacher can
  tell a whole studio "download it, it's free" and parents convert later. A paid-upfront app can't be
  recommended studio-wide that frictionlessly.
- **Don't go to $2.99.** Marketing is organic-only (no paid acquisition), so net-per-sale matters more
  than install volume. With the Apple Small Business Program (15%), $4.99 nets ~$4.24 vs ~$2.54.
- There is **headroom to $5.99–$6.99** later; raising an unlock price is easy, cutting it trains the
  audience to wait for sales. Ship at $4.99.

Still open: a **studio/teacher bulk license**. The App Store has no native multi-seat IAP, so this
means either Volume Purchase Program (Apple Business/Education Manager) or a promo-code batch — worth
exploring *after* v1 ships, not a launch blocker.

## Next Session Priorities
1. ✅ Bass clef mode + Pro note pools through the gate.
2. ✅ Game modes (timed, lives, results) + kid reward animations (confetti + stickers).
3. ✅ Port the `IAP` module (RevenueCat) — replaces the dev toggle; web fallback for Pages.
4. ✅ Sharps/flats Pro tier (accidental glyph + ♮/♯/♭ answer UI + semitone audio).
5. ✅ Capacitor iOS scaffold: `capacitor.config.json` (webDir `www`), `scripts/prepare-www.mjs`
   (esbuild-bundles `native/rc-bridge.mjs` → `www/native.js`, sets `window.Purchases`+`__RC_KEY__`),
   `codemagic.yaml` (generates `ios/`, syncs, TestFlight), app icons. Run `npx cap add ios` in CI.
6. ✅ App Store readiness: parental gate, native-safe IAP + localized price, analytics off natively,
   vendored React, Info.plist patches in `codemagic.yaml`, `STORE.md`. Remaining steps are manual —
   see `STORE.md` → "Walkthrough" for the 10-step submission sequence and its current state.
7. ✅ **Pricing researched → `$4.99`** (2026-10-24). See `## Pricing` above.
8. ✅ **Ported the two Jazz-Guitar-Lab launch lessons** (2026-10-24) — both were real bugs here:
   - **Pro leak closed.** The public web build (this repo is public with Pages on) unlocked all of Pro
     on one tap via the "web fallback". Now gated behind `?dev=1` → `IS_DEV` (sticky as `nq-dev`);
     `purchase()`/`restore()` fail closed otherwise, and `UpgradeSheet` shows an App Store pitch
     instead of a dead button. Native is unaffected and never honours the flag.
   - **Blank-screen boot risk closed.** `#root` now ships a boot placeholder + a watchdog (window
     `error` or 5s) that offers Reload, and the `ReactDOM` mount is in try/catch. Guarded by a
     `__nqMounted` flag so a later error can't wipe a running app.
   - `test/shipping.test.cjs` guards both; **verified they actually fail when each bug is put back.**
9. **Test suite: `npm test` → 84 tests** (`theory`, `shipping`, `android` in `test/`), wired
   into `codemagic.yaml` before the build. The whole staff/pitch map is asserted on both clefs.
10. ~~Teacher outreach kit~~ — dropped by Paul 2027-01-01.
11. ✅ **Two launch decisions settled 2026-10-24 (user's call):**
    - **Ship in the Kids Category** (age band 6–8, rating 4+). One-way door. Consequences now enforced
      in code: `track()` is a **permanent no-op** and the analytics key placeholder is gone from
      `index.html` (guideline 1.3 forbids third-party analytics there — **never add an analytics SDK
      to this app**), and any future **cross-promo link to a sibling app must sit behind the parental
      gate**. Upside: the "for kids" wording in the subtitle is *reserved* for this category (2.3.8),
      so the listing copy in `STORE.md` is usable as written.
    - **Bundle ID = `com.pablohoney.notequest`** — matches the live sibling
      (`com.pablohoney.jazzguitarlab`). Applied to `capacitor.config.json`, `codemagic.yaml`,
      `README.md`; a test keeps the config and CI in sync. **Cannot change after first submission.**
    - ⚠️ Known, accepted risk: **RevenueCat is a third party** receiving device metadata for the
      purchase, which sits awkwardly with 1.3's "no device information to third parties". Common
      practice in Kids apps and it's behind the parental gate; if App Review objects, the fallback is
      StoreKit 2 direct, costing one update.

## Portfolio status — the business chain is DONE (verified 2026-10-24)
Checked against the **Jazz Guitar App repo's CLAUDE.md**, which is the live source of truth for
account status. ⚠️ The `highland-music-site` ops hub is **stale** (last updated 2026-07-15) and makes
the EIN look like an open blocker — it isn't.
- ✅ Apple account = **Organization**, `Highland Music LLC` is the seller. ✅ EIN received 2026-08-16.
- ✅ LLC checking + W-9 + **Paid Applications Agreement ACTIVE** (2026-08-24) — IAP can be sold.
- ✅ **Archtone (Jazz Guitar Lab) is already live on the App Store** with five 5★ reviews and a live
  `$14.99 pro_unlock`. So Codemagic → TestFlight → App Review is a **proven** path for this stack.
- ✅ **iOS build GREEN and SUBMITTED FOR REVIEW 2026-11-01.** Version 1.0, Apple ID **6826598589**,
  `note_quest_pro_unlock` attached, tested on device via TestFlight first. The Codemagic pipeline
  compiled, signed, uploaded and processed on its first real run.
  - Two things fixed on the way that would each have failed it: `@revenuecat/purchases-capacitor`
    was on **v11**, which can't resolve Swift packages against Capacitor 8 (now ^13.7.6), and the
    screenshots were rendered at 6.9" (1320×2868), which matches none of App Store Connect's current
    device-type slots (now 1206×2622 / 2007×2853 / 2064×2752).
  - Archtone's Codemagic signing key was **unrecoverable** (Secure vars can't be read back, and it was
    never saved elsewhere), so Note Quest has its own — store it in a password manager, not on disk.
  - ✅ **APPROVED 2026-11-26** ("eligible for distribution"). Review history, for next time:
    - 11-02: App Review sent an **information request** (Kids Category: third-party analytics / ads /
      data shared). The email was a contentless "There's an issue…" that landed in Gmail's **Updates**
      tab — the actual question is only on the App Review page in App Store Connect.
    - Answered 11-02 and 11-05 (no analytics/ads; RevenueCat gets an anonymous ID + purchase + basic
      device/country info; purchases and links behind the parental gate). Resubmitted 11-12.
    - Then **two weeks of silence**. An **expedite request** (developer.apple.com/contact/app-store/?topic=expedite)
      sent 11-26 got it approved **the same day**. Use that after ~1 week of no movement.
    - RevenueCat's data sharing was disclosed and accepted — the StoreKit-2 fallback wasn't needed.
  - **Next:** Release in App Store Connect → **buy once with a real card** (sandbox ≠ production) →
    (teacher kit dropped). ⛔ Never "Remove from Review" on future submissions.

## Shared `dev` branch + auto-save (all repos, set 2026-12-01 by the user)
- Every session works on **`dev`**, not on the `claude/<random>` branch the cloud harness assigns — this file overrides that assignment. Don't create other branches unless asked; if a session ends up on a stray branch with work on it, merge it into `dev`.
- **Pushing `dev` is automatic and needs no permission** (it's a backup, not live). This applies even where this file says "never push without being asked" — that rule is about the default branch.
- Hooks in `.claude/hooks/autosave.sh` (wired in `.claude/settings.json`) do it: **SessionStart** moves a fresh session onto `origin/dev` (creating `dev` from the default branch if missing; stays put if the tree is dirty or the branch has commits `dev` lacks), **Stop** pushes new `dev` commits after each reply, **SessionEnd** (`/clear`, exit) commits leftovers as `WIP: auto-save` and pushes. The hooks only ever push `dev`. They can't fire if an idle container is reclaimed, so commit as you go.
- **Landing on the default branch** (usually `main`) follows this repo's own rules elsewhere in this file; if none are stated, ask the user first. After landing, merge the default branch back into `dev` so they don't drift.
