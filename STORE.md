# Note Garden — App Store submission kit

Everything to paste into App Store Connect, plus the remaining manual steps.

## Listing copy

**Name:** Note Garden: Read Music Notes  _(29/30 chars; was "Note Quest: Read Music Notes" for v1.0)_
**Subtitle (30):** Note-reading game for kids
**Category:** Education (primary), Music (secondary) — **Kids category, Ages 6–8** (or 9–11; pick one band)
**Age rating:** 4+
**Price:** Free, with one non-consumable IAP (`note_quest_pro_unlock`). Set the price tier in App Store Connect;
the app shows the store's localized price automatically.

**Promotional text (170):**
New: a free Timed round every day, Middle C for everyone, and a grown-ups page that shows which notes your child knows and which ones need practice.

**Description:**
Note Garden teaches kids to read music, and turns the practice into a game they want to play.

A note appears on the staff — tap its letter name. Get it right to build your streak, fill the
confetti meter, and collect stickers. Every correct answer also helps you build your very own
instrument in the Instrument Workshop: choose a guitar, violin or banjo, pick its shape, color and
strings, then tap to play it!

IT TEACHES, NOT JUST TESTS
• "Every Good Boy Does Fine" and "FACE", with notes you can tap to hear
• Miss a note? The game stops, shows you why, and brings that note back a little later

FREE
• All the treble-clef notes on the staff, plus Middle C and D
• Lessons, and help after every missed note
• Endless mode with score, streak and best score
• One Timed round every day
• Sticker rewards and the Instrument Workshop
• A daily streak, with one missed day a week forgiven
• A grown-ups page with your child's progress and an optional daily reminder

NOTE GARDEN PRO (one-time purchase — no subscription)
• Bass clef, and treble + bass mixed
• Notes above and below the staff
• Sharps & flats
• Timed (60-second) and Lives games, as often as you like

Made for young musicians, piano students and their teachers. No ads. No accounts. No tracking.

**Keywords (100):**
piano,sight,treble,bass,clef,staff,flashcards,theory,lesson,teacher,learn,sheet,notation,violin
_(Words already in the name or subtitle are left out on purpose: Apple counts those anyway.)_

**Support URL:** https://highlandmusicapps.com/support.html
**Privacy Policy URL:** https://highlandmusicapps.com/privacy.html
**Copyright:** © 2026 Highland Music LLC

## App Privacy ("nutrition label")
The iOS build sends **no analytics** (`track()` is a no-op when native) and has no ads or accounts.
RevenueCat handles the purchase using an anonymous app user ID. Declare:
- **Purchases → Purchase History** — App Functionality, not linked to identity, not used for tracking.
- Everything else: **Not collected.**

Verify against RevenueCat's current App Privacy guidance before submitting.

## App Review notes (paste into "Notes")
> Kids-category app. Purchases, Restore, and the Privacy/Support links are behind a parental gate
> (a spelled-out multiplication question typed on a keypad). The "For grown-ups" page (progress, what
> Pro adds, rating link, daily reminder switch) opens only after the same question. The reminder is off by
> default, is scheduled on the device (no push server) and only ever says it's time to practice. Pro is a single non-consumable
> unlock ("note_quest_pro_unlock"). No login is required. The app makes no network requests except to
> RevenueCat for the purchase.

## Screenshots needed
- iPhone 6.9" (1320×2868) — required.
- iPad 13" (2064×2752) — required, since the app runs on iPad.
Suggested shots: the staff + letter buttons; a streak confetti moment; the Instrument Workshop;
bass clef with a ledger note; the results screen.

## ✅ DECIDED 2026-10-24: ship in the Kids Category

Age band **6–8**, age rating **4+**, Education primary / Music secondary. This is a **one-way door** —
guideline 1.3: "once customers expect your app to follow the Kids Category requirements, it will need
to continue to meet these guidelines in subsequent updates, **even if you decide to deselect the
category**." Two standing consequences of this choice, both now enforced in code:

- **No analytics in this app, ever.** `track()` is a permanent no-op and the analytics key
  placeholder is gone from `index.html`; `test/shipping.test.cjs` fails if either comes back.
- **Cross-promotion to Archtone / Piano Chords Lab must sit behind the parental gate** (1.3 treats
  links out of the app as a distraction). The `Footer` gate pattern is the one to reuse. Note that the
  teacher channel — not cross-promo — is this app's stated growth lever, so this costs little here.

What the category requires (1.3 / 5.1.4), and where we stand:

| Requirement | Status |
|---|---|
| Purchases behind a parental gate | ✅ `ParentalGate` (spelled-out multiplication) |
| Links out of the app behind a parental gate | ✅ Privacy/Support links gated in `Footer` |
| No third-party analytics | ✅ `track()` no-ops natively, and **no PostHog script is ever loaded** |
| No third-party advertising | ✅ none |
| No PII/device info sent to third parties | ⚠️ **RevenueCat** — see below |
| Privacy policy covering children | ✅ rewritten 2026-10-24 (see below) |

**The one open risk — RevenueCat.** Kids Category apps "may not send personally identifiable
information or device information to third parties." RevenueCat is a third party and receives an
anonymous app user ID plus device/country metadata for the purchase. Plenty of Kids Category apps do
ship RevenueCat, and it is arguably a service provider for a purchase placed behind a parental gate —
but it is the one item that is not unambiguously clean. Options:
- **Ship as-is** (recommended): lowest effort, normal industry practice. If App Review objects, the
  fallback is below and costs one update.
- **Drop to StoreKit 2 directly** — no third party at all, fully clean, but a real rewrite of the
  `IAP` module and loses RevenueCat's receipt validation/restore plumbing.

**Because we ARE joining**, the listing copy below is good as written — guideline 2.3.8 *reserves*
"for kids"/"for children" wording for this category, so the subtitle "Note-reading game for kids" and
"Made for young musicians" are allowed here (and would have had to be rewritten otherwise).

## ✅ The business/account chain is DONE — none of it blocks Note Quest

Verified 2026-10-24 against the **Jazz Guitar App repo's CLAUDE.md**, which is the current source of
truth for portfolio status (the `highland-music-site` ops hub is stale — it still reads 2026-07-15 and
makes the EIN look like an open blocker; **it is not**):

- ✅ **Apple Developer account = Organization**, `Highland Music LLC` is the seller (2026-07-15).
- ✅ **EIN received** 2026-08-16.
- ✅ **LLC checking + W-9 + Paid Applications Agreement ACTIVE** (2026-08-24). Apple pays the LLC.
- ✅ **A sibling app has already shipped through App Review and is live** — Jazz Guitar Lab, rebranded
  **Archtone**, live since ~2026-09-20 with five 5★ reviews and a live `$14.99` `pro_unlock` IAP.

**So the whole hard part — account, entity, banking, agreements, and a proven Codemagic → TestFlight →
App Review path — is already behind us.** Note Quest's remaining work is per-app setup and clicking,
not structural. Still worth doing if not already: enroll in the **Apple Small Business Program**
(15% instead of 30%).

### Lessons already paid for on Archtone — apply them here
- **ITMS-90062/90186:** never upload a build whose `MARKETING_VERSION` matches an already-approved
  version. Note Quest is a brand-new app, so `1.0` is fine for the first train.
- **⛔ Never press "Remove from Review"** — it forfeits queue position entirely.
- **Submit `note_quest_pro_unlock` attached to the version**, not separately, or the app can be approved with a
  dead paywall.
- Expect a slow first review (new app + first IAP reviewed with the binary). Use "Manually release
  this version" so approval parks in *Pending Developer Release* instead of going live unwatched.
- Archtone's offline black-screen bug (CDN React → blank page with no network) was a real Guideline
  2.1 rejection risk. Note Quest already vendors React; the boot-safety net is now ported too (below).

## Still to do by hand
1. ~~**Privacy policy** covering children (COPPA).~~ ✅ **Rewritten 2026-10-24** in the
   `highland-music-site` repo (`privacy.html`): the old "not directed to children under 13" line is
   replaced with a Note-Quest-specific COPPA section (no PII collected, no analytics/ads/chat,
   on-device only, parental gate on purchases + outbound links, no verifiable-consent requirement
   because nothing is collected). **Edited locally but NOT yet committed/pushed — review and ship it,
   since the live URL is what App Review reads.**
2. ~~**Pricing:** pick the IAP price tier.~~ ✅ **Researched 2026-10-24 → `$4.99`** (CLAUDE.md →
   Pricing has the reasoning; Note Rush is $8.99 paid up front). `PRICE` in `app.js` is already
   $4.99 — just pick the matching tier in App Store Connect.
3. ~~**Confirm the bundle ID.**~~ ✅ **Decided 2026-10-24: `com.pablohoney.notequest`** — matches the
   portfolio convention and the already-live sibling (`com.pablohoney.jazzguitarlab`). Already applied
   to `capacitor.config.json`, `codemagic.yaml` (`BUNDLE_ID`) and `README.md`, and a test asserts the
   two stay in sync. **Register it in the Apple Developer portal, then in App Store Connect** create
   the app and the non-consumable IAP `note_quest_pro_unlock` — and submit the IAP *with* the first app version,
   not separately (Archtone's lesson: otherwise the app can be approved with a dead paywall).
## Android (Google Play) — built 2026-12-21, waiting on the steps below
The code side is done (on `dev`): the `android/` project, release signing, icons, the Google Play
RevenueCat key, the back button, Android 15 screen edges, the Codemagic **Note Garden Android**
workflow and `test/android.test.cjs`. The Play listing text and pictures are in `play-store/`.
✅ **Compiled and signed 2026-12-21** (Codemagic build 1, version 1.0.2, from `main`), so steps 2, 3
and 5 below are done. Not checked from here: whether the Play app exists yet or that file was uploaded.

Same rules as on iPhone, because Google has its own version of the Kids category (**Families**):
no ads, no analytics, no advertising ID (the manifest strips it), purchases and links behind the
grown-ups question. Pro is **$4.99**, same product id `note_quest_pro_unlock`.

**Paul's steps, in order** (the Google Play account is Highland Music LLC's, same as Archtone's):

1. **Create the app in Play Console** — play.google.com/console → **Create app**.
   App name `Note Garden: Read Music Notes` · Default language English (United States) ·
   **App** · **Free** · tick the declarations → **Create app**. (Free can't be changed to paid later;
   that's fine, Pro is an in-app purchase.)
2. **Make an upload key** (once, on the Windows PC). Open **Command Prompt** and paste:
   `"C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "%USERPROFILE%\Documents\note-garden-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000`
   It asks for a password (twice) and your name/organisation — answer Highland Music LLC, La Crosse,
   WI, US. Press Enter to use the same password for the key. **Put the .jks file and the password in
   the password manager.** (Google re-signs the app with its own key, so a lost upload key can be
   reset by Google — but it's a slow support request.)
3. **Give the key to Codemagic** — codemagic.io → **Teams → (your team) → Code signing identities →
   Android keystores → Add keystore**. Upload the .jks, enter the password twice, alias `upload`,
   and reference name exactly **`note_garden_upload_keystore`**.
4. **RevenueCat: add the Play Store app** — app.revenuecat.com → project **Note Quest** →
   **Apps & providers → + New → Google Play Store**. Package `com.pablohoney.notequest`. For the
   service-account credentials, upload the same Google JSON file Archtone's Play app uses. Save, then
   open **API keys** and copy the **public Play Store key** (it starts `goog_`).
5. **Put that key in Codemagic** — Note Garden app → **Environment variables** → group
   **`revenuecat`** (where `RC_IOS_KEY` already is) → add `RC_ANDROID_KEY` = the `goog_…` key,
   tick **Secure**. (The build refuses to run without it, or with the `appl_` key by mistake.)
6. **Run the build** — Codemagic → Note Garden → **Start new build** → branch **dev** (or `main`
   once it's landed) → workflow **Note Garden Android**. When it's green, download the `.aab` from
   **Artifacts**.
7. **First upload, by hand** — Play Console → Note Garden → **Test and release → Testing → Internal
   testing → Create new release**. Accept **Play App Signing** if asked, drag in the `.aab`,
   **Next → Save and publish**. Under **Testers**, add yourself. (Google's API can't see the app until
   this first upload, which is why it's manual.)
8. **Tell Claude.** The control panel then creates the **$4.99 Note Garden Pro** product on Google Play
   and connects it in RevenueCat (entitlement `pro`, the Lifetime package). It needs one more GitHub
   secret on `highland-app-ops`: `REVENUECAT_KEY_NOTE_GARDEN` — a RevenueCat **secret** key (v2, read
   & write) from project Note Quest → API keys, made the same way as the Highland Ear one.
9. **App content forms** — Play Console → **Policy and programs → App content**:
   - Privacy policy: `https://highlandmusicapps.com/privacy.html`
   - App access: all functionality available without special access · Ads: **No ads**
   - Content rating: fill in the questionnaire (category **Game** — answer No throughout) → Everyone / PEGI 3
   - **Target audience: ages 6–8** (the same band as on the App Store; add 9–12 if you want older
     piano students too — both mean the Families rules apply, which they already meet)
   - Data safety: no data shared; the only thing collected is **Financial info → Purchase history**,
     for app functionality, through RevenueCat, encrypted in transit. Check RevenueCat's own "Google
     Play Data safety" guide for anything they've added since.
   - Government, financial, health, news: No.
10. **Store listing** — paste from `play-store/README.md` and upload the pictures in `play-store/`.
11. **Test on an Android phone** — open the internal-testing link from step 7 on the phone. Check:
    the icon, sound, Pro purchase (a licence tester pays nothing — the Archtone tester list works),
    **the back button** (closes the grown-ups question, then the sheet, then leaves the app), and
    that nothing hides under the status bar or the bottom bar.
12. **Production** — Test and release → **Production → Create new release → Add from library**
    (the tested build) → countries → **Send for review**. Apps for children get a stricter review,
    so allow several days. Google also considers Families apps for the **Teacher Approved** badge
    automatically — that badge is exactly what the teacher channel needs.

Account-wide deadline, unrelated to this app but blocking all of them: **declare trader status in
Play Console by Feb 1, 2027** (see Archtone's notes).

## v1.1.0 — in-app sales changes (2027-01-01), built, not yet submitted
In it: Middle C and D are free, a Middle C lesson page, one free Timed round a day, the "For
grown-ups" page (progress + what Pro adds + rating link, behind the parental gate), a clearer
upgrade sheet, "Play Timed again" leading to Pro after the free round, a one-time "You know your treble
notes!" card that points to the bass clef, days in a row, and a daily reminder a parent can switch on. Progress is stored on the device only, so the App Privacy answers don't change.

1. ✅ *(done 2027-01-01)* **Codemagic**: iPhone build 11 and Android build 2 came first, **without** the
   streak, reminder and bass clef card: don't submit those two. **Use iPhone build 12 and Android build 3.**
   Apple's "ITMS-90984 Apple Vision Pro" email is informational: Kids apps just don't run on Vision Pro.
2. **Check on a phone**: a purchase from the upgrade sheet and from the grown-ups page, and that
   "Rate or review Note Garden" opens the App Store. Turn the daily reminder on for a couple of
   minutes ahead, close the app, and check that it arrives (on Android it can be several minutes late).
3. **App Store Connect** → Note Garden → **+** → version **1.1.0**. Paste the **Promotional text**,
   **Description**, **Keywords** and **App Review notes** from the top of this file. What's New:
   > New for everyone: Middle C and D, a Middle C lesson, and one free Timed round every day.
   > Build a daily streak, and don't worry: one missed day a week is forgiven.
   > New for grown-ups: see which notes your child knows, and set a daily practice reminder.
4. **Screenshots**: replace the old set with `app-store/` (8 per device, in number order). The old
   sixth one is the paywall, which shouldn't be on the store page.
5. **In-app purchase description** (optional, reviewed by Apple): it says "middle C", which is now free
   on the treble staff. Suggested: `Bass clef, more notes, sharps and game modes` (44/45). Same change in
   `highland-app-ops/apps/note-garden.yml`.
6. Pick the build → **Add for Review** → **Submit for Review**.

## v1.0.2 — "teach, not just test", manual steps ✅ live since 2026-12-08
✅ v1.0.1 is **Ready for Distribution** (confirmed 2026-12-07), so this ships as 1.0.2 (`package.json`
is already bumped; CI stamps it from there). What's in it: the "Learn the notes" lesson (Every Good
Boy Does Fine / FACE, auto-shown once), the miss review (shows the note, its line/space and the memory
word, and waits for the right letter), and missed notes coming back two questions later. Nothing in it
touches purchases, the parental gate or data, so App Review has nothing new to ask about.

Steps only Paul can do, in order:
1. ✅ *(done 2026-12-07: built, in TestFlight, checked on device)* **Codemagic** → the Note-Quest app → **Start new build** → branch `main`, workflow "Note Garden iOS".
   Wait for the email saying build 1.0.2 has finished processing.
2. **App Store Connect** → Note Garden → **+** next to "iOS App" → version **1.0.2**.
3. **What's New in This Version**:
   > New: learn to read notes with "Every Good Boy Does Fine" and "FACE." When you miss a note,
   > Note Garden now shows you how to remember it — and brings it back so you can get it right.
4. Description, screenshots and review notes carry over from 1.0.1; nothing to change. (Optional,
   later: a screenshot of the lesson or the miss review would sell the "it teaches" angle to teachers.)
5. **Build** → pick build 1.0.2 → **Add for Review** → **Submit for Review**. Expedite form after ~1 week
   of silence. ⛔ Never "Remove from Review".

## v1.0.1 — rename + free-download fix ✅ Ready for Distribution (2026-12-07)
v1.0 went live 2026-11-26 as "Note Quest", **by mistake as a $4.99 paid download** on top of the
$4.99 Pro unlock, so buyers were charged twice. Decided 2026-12-05: **free download + $4.99 Pro
unlock** (the original plan). v1.0.1 carries both fixes. Already done in code: the new name, and
**anyone who first downloaded before `IAP.PAID_UNTIL` (2026-12-08 08:00 UTC = end of Dec 7 Pacific)
gets Pro free**. It uses Apple's original-download date, which survives reinstalls and new phones.

Steps only Paul can do, in order:
1. ✅ *(done 2026-12-05)* **Make the app free by the end of Dec 7.** App Store Connect → Apps → Note Quest → **Pricing and
   Availability** (left sidebar, under Monetization) → the small **+** next to "Price Schedule" →
   **Global Price Change** → **USD 0.00 (Free)** → Next → Confirm. (Not on the version page; no new version needed.)
   It takes effect within hours and needs no review. ⚠️ If this slips past Dec 7, tell Claude to
   move `PAID_UNTIL` in `app.js` **before** step 3, or late buyers miss their free Pro.
2. ✅ *(done 2026-12-05: option E, smiling note in a flowerpot, now in `assets/icon.png`)* **Pick the new icon** (options in `C:\Users\pehre\Downloads\NoteGarden-Icon-Options\`). Claude
   swaps it into `assets/icon.png` and pushes. The icon is baked into the build, so do this before step 3.
3. **Codemagic** → the Note-Quest app card (it says **Finish build setup**, which is normal for a
   codemagic.yaml app; if asked, choose **codemagic.yaml**, never Workflow Editor) → **Start new build** →
   branch `main`, workflow "Note Garden iOS". Wait for the
   email saying build 1.0.1 has finished processing.
4. **App Store Connect** → the app → **+** next to "iOS App" → version **1.0.1**.
5. **App Information** (left sidebar) → **Name** → `Note Garden: Read Music Notes` → Save.
6. On the 1.0.1 page, paste the new **Description** from the listing copy above. For **What's New**:
   > Note Quest is now Note Garden, and it's free to download! Everyone who bought the app
   > before gets Note Garden Pro for free, automatically. Same game, same progress.
7. **Screenshots**: delete the old ones and drag in the new set from
   `C:\Users\pehre\Downloads\NoteGarden-AppStore-Screenshots\` (the same three device folders as before).
8. **In-App Purchases** → Note Quest Pro → English (U.S.) localization → Display Name `Note Garden Pro`.
9. **App Review Information → Notes**, add:
   > v1.0 was accidentally released as a paid app. It is now free with an optional Pro unlock. Users
   > whose original download predates 2026-12-08 (per the App Store receipt's original purchase date)
   > receive Pro at no charge, so nobody pays twice.
   > Sandbox and TestFlight installs are not treated as earlier buyers, so the Pro purchase can be
   > tested normally.
10. Back on 1.0.1: **Build** → pick the new build → **Add for Review** → **Submit for Review**.
    If it stalls for about a week, use the expedite form (that's what got 1.0 through).
11. **After release**, check on a phone that downloaded the paid v1.0: Pro should be unlocked with no
    purchase. If it isn't, tap **Restore Purchases** (that reloads Apple's receipt) and tell Claude.

Kids keep all their progress, because the bundle id, product id and on-device storage keys are unchanged.

## Walkthrough — what's reusable from Archtone vs. new for Note Quest

Archtone (Jazz Guitar Lab) is already live, so most of the plumbing exists. **Reuse, don't recreate:**

| Already set up (account-wide) | Status |
|---|---|
| Apple Developer Program, Organization = `Highland Music LLC` | ✅ reuse |
| Paid Applications Agreement, W-9, LLC banking | ✅ Active since 2026-08-24 |
| DSA trader declaration (27 countries) | ✅ Active — ⚠️ see EU note below |
| Small Business Program (15%) | submitted 2026-08-24 — **verify it was approved** |
| RevenueCat **account** | ✅ reuse (a new *app* inside it is needed) |
| Codemagic **account** + ASC API key integration `Codemagic CI` | ✅ reuse the integration as-is |
| 4 of the 5 `appstore_credentials` values | ✅ copy across unchanged |
| Sandbox tester Apple ID | ✅ reuse |
| `support@highlandmusicapps.com` forwarding | ✅ tested working |
| Screenshot tooling (playwright-core + installed Edge) | ✅ reuse the script pattern |

**New, per-app:** bundle id registration · App Store Connect app record · Note Quest's own
`note_quest_pro_unlock` IAP · a RevenueCat **app + `appl_` key** (keys are per-app) · a Codemagic application
and its two variable groups · screenshots · the IAP review screenshot.

### Step 1 — Publish the privacy policy ✅ DONE 2026-10-24
`privacy.html` in the `highland-music-site` repo said all the apps are "not directed to children
under 13", which contradicts a Kids Category submission. Rewritten with a Note-Quest-specific COPPA
section and **pushed — verified live** at `https://highlandmusicapps.com/privacy.html` (commit
`aed0983`). Jazz Guitar Lab and Piano Chords Lab keep the general-audience wording, which is still
accurate for them.

### Step 2 — Register the bundle id
developer.apple.com → Certificates, Identifiers & Profiles → Identifiers → **+** → App IDs → App.
Description "Note Quest", Bundle ID **explicit** `com.pablohoney.notequest`. Capabilities: **leave
everything off** — the app needs none (no push, no iCloud, no sign-in). In-App Purchase is on by
default and needs no capability toggle.

### Step 3 — Create the App Store Connect app record
My Apps → **+** → New App. Platform iOS · Name **Note Quest: Read Music Notes** · Primary language
English (U.S.) · Bundle ID `com.pablohoney.notequest` · SKU `notequest-ios` (internal only).
Then on the version page set, from the **Listing copy** section above: subtitle, promo text,
description, keywords, Support + Privacy URLs, copyright.
- **Category:** Education (primary), Music (secondary).
- ⚠️ **Kids Category + age band 6–8 — NOT YET SET as of the first build (2026-10-25).** App Store
  Connect reported `Is or ever was made for kids: False` in the build log. Everything about this app
  assumes the Kids Category: the parental gate, analytics being permanently off, the COPPA privacy
  policy, and the "for kids" wording in the subtitle, which guideline 2.3.8 *reserves* for this
  category. **Set it before submitting, or the listing copy has to be rewritten.** It lives in the
  age rating questionnaire — answer every content
  question "None"; the app has no violence, no web access, no user content, no chat.
- **Age rating:** 4+.
- **Price:** app itself **Free**.
- **Content Rights:** "Does not contain, show, or access third-party content" — unlike Archtone,
  Note Quest ships **no** sampled audio (it synthesizes tones in `tone()`), so this answer differs.
- **App Privacy:** declare **Purchases → Purchase History** only (App Functionality, not linked to
  identity, not used for tracking), everything else **Not collected**. There is no analytics in this
  app at all, so unlike Archtone there is nothing else to declare.
- ⚠️ **Select "Manually release this version"** at submission, or it goes live unwatched.
- ⚠️ **EU availability:** the DSA trader address is still the **home address** and is D&B-locked, so
  it would display publicly on EU store pages. Either fix it at Dun & Bradstreet first
  (`iupdate.dnb.com`, free, ~a month to propagate) **or launch US-only and add the EU later.**
- Note the app's **numeric Apple ID** from App Information — Step 6 needs it.

### Step 4 — Create the IAP ✅ created 2026-10-24
Monetization → In-App Purchases → **+** → **Non-Consumable**.
Reference name "Note Quest Pro" · Product ID **`note_quest_pro_unlock`** · price **$4.99** tier.

**Localization** (customer-facing; the buyer is a *parent*, past the parental gate):

| Field | Value | Limit |
|---|---|---|
| Display Name | `Note Garden Pro` | 30 chars (uses 15) |
| Description | `Bass clef, middle C, sharps and game modes` | 45 chars (uses 42) |

"Middle C" is deliberate — it's the phrase that reads to parents and piano teachers, and it signals
the tier of material. Alternate if you'd rather be musically precise:
`Bass clef, ledger notes, sharps & modes` (39). Don't spend characters on "one-time" or "no
subscription"; the **Non-Consumable** type already says that in the store UI. Keep the description
covering the same four things the in-app paywall promises — App Review compares them.

**Required review screenshot of the paywall:**

> `C:\Users\pehre\Downloads\NoteGarden-AppStore-Screenshots\iPhone-6.3-medium\6-paywall.png`

⚠️ Until the localization, price **and** screenshot are all in, the IAP sits at **"Missing Metadata"**
and RevenueCat shows that same status — which also means **sandbox purchases will fail**. It needs to
reach **"Ready to Submit"** (not Approved) before Step 9 can work.

⚠️ **The product id is `note_quest_pro_unlock`, NOT `pro_unlock` — do not "fix" it back.** Product
IDs are unique across the whole developer account and Archtone already owns `pro_unlock`. `app.js`
sets `IAP.PRODUCT` to the namespaced id and a test asserts it, so the code, this file and App Store
Connect stay in step. (The *entitlement* is still plain `pro` — that's a separate RevenueCat concept
and is per-project, so it doesn't collide.)
⚠️ **Attach the IAP to the first version's submission.** If it goes separately the app can be approved
with a dead paywall (Archtone's lesson).

### Step 5 — RevenueCat: a new app in the existing account
Keys are per-app, so Archtone's `appl_` key will **not** work here. Create a **new project**
"Note Quest" (cleaner than adding an app to Archtone's project — entitlements and offerings are
project-scoped). Then, in order:

1. Add an **App Store** app, bundle id `com.pablohoney.notequest`. This screen also asks for an
   **App Store Connect API** key — **click "Select existing key"** and pick the one already uploaded
   for Archtone; RevenueCat keeps these on the account, so there is nothing to recreate.
   Only if that list is empty, use **"Add new key"**, which needs a `.p8` from
   ASC → Users and Access → Integrations → **In-App Purchase** (or an ASC API Team Key with
   Admin/App Manager role). That `.p8` downloads **once only** — if it's lost, just generate a fresh
   key. Never commit it.
   The key is strictly optional (it's what imports `note_quest_pro_unlock` and syncs its price
   automatically instead of you typing the product in), so a missing key doesn't block you.
   ⚠️ **The entitlement is NOT on this screen** — that's the next sub-step, in a different section.
2. **Project → Product catalog → Entitlements → + New.**
   ⚠️ **Create the entitlement with identifier exactly `pro`** — lowercase, no spaces.
   **RevenueCat fixes entitlement identifiers at creation and they cannot be renamed.** This went
   wrong on Archtone — it was first created as the company name followed by "Pro", and recovery meant
   detaching every associated product, deleting the entitlement, then recreating it. `app.js`
   hardcodes `IAP.ENTITLEMENT = 'pro'`, so anything else silently never grants Pro.
3. Add product **`note_quest_pro_unlock`** and attach it to `pro`.
4. Create an offering, mark it **Current**, with a **Lifetime** package holding `note_quest_pro_unlock`.
   RevenueCat pre-fills a new offering with **three packages** (`$rc_monthly`, `$rc_annual`,
   `$rc_lifetime`), each wired only to its **Test Store** demo product and showing **"No product"**
   for the App Store app. ⚠️ **Set the "Note Quest (App Store)" dropdown on `$rc_lifetime` to
   `note_quest_pro_unlock`** — until you do, the offering contains nothing for iOS at all.
   Then **delete `$rc_monthly` and `$rc_annual`**: not because they break anything (RevenueCat omits
   product-less packages from `availablePackages` on device, and `_package()` finds by identifier
   anyway) but because this app has no subscriptions, and subscription shells in the Current offering
   mislead anyone reading it later. The `test_` products are inert on iOS; clear them or don't.
   The offering's identifier (`default`) is irrelevant and its "cannot be changed later" warning
   doesn't bite — `app.js` reads `offerings.current`, never an offering by name. **Being Current is
   the only thing that matters.**
   ⚠️ **"Current" is not a field on the offering's own page** — it's a badge on the
   **Product catalog → Offerings list**, changed from the row there. The first offering you create
   becomes Current automatically, so usually there is nothing to click; just confirm the badge is on
   `default` and not on a leftover Test Store offering. The real proof is the TestFlight build: if
   the paywall button reads "Unlock Pro — $4.99", `offerings.current` resolved correctly; a bare
   "Unlock Pro" means it didn't.
   ⚠️ **Don't skip this because purchases seem to work without it.** `IAP._package()` reads
   `offerings.current.availablePackages`; with no current offering it returns null, so `IAP.price`
   is never set and the paywall button renders as bare **"Unlock Pro"** with no price. The purchase
   still succeeds via the `purchaseStoreProduct` fallback, so this fails *quietly* — a working
   button with a missing price is exactly the kind of thing that reaches review unnoticed.
5. Copy the **public iOS SDK key** (`appl_…`) for Step 6. ⚠️ Onboarding also creates a **Test Store**
   with demo Monthly/Yearly/Lifetime products and a **`test_…`** key — **ignore the test key**; only
   the `appl_…` key from the App Store app works on device.

Two things that are *easier* here than on Archtone: the IAP only needs status **"Ready to Submit"**
(not Approved) for RevenueCat to sync and for sandbox purchases to work — Apple reviews it with the
first app submission. And Note Quest's `_package()` looks the package up **by product identifier**
rather than taking `availablePackages[0]`, so leftover empty package shells can't break the purchase.

### Step 6 — Codemagic
Add the `Note-Quest` repo as an application. Then App settings → Environment variables, creating two
groups (names must match `codemagic.yaml` exactly):
- **`appstore_credentials`** — all marked **Secure**:
  `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY_IDENTIFIER`, `APP_STORE_CONNECT_PRIVATE_KEY`,
  `CERTIFICATE_PRIVATE_KEY`, plus `APP_STORE_APPLE_ID` → **Note Quest's** numeric Apple ID
  (ASC → the app → App Information → Apple ID). That last one is **per-app**; using Archtone's would
  read build numbers off the wrong app.

  ⚠️ **"Copy them from Archtone" may not be literally possible — Codemagic Secure variables are
  write-only and cannot be read back.** Check **Team settings → Global variables and secrets** first:
  if the group lives there, this app inherits it and there is nothing to re-enter. If it was created
  per-app on Archtone, re-source the values instead:
  - *Issuer ID* and *Key ID* — re-readable any time at ASC → Users and Access → Integrations.
  - *`APP_STORE_CONNECT_PRIVATE_KEY`* — the saved `.p8`; if lost, generate a new one, which costs
    nothing and disturbs nothing existing.
    ⚠️ **There are two kinds of `.p8` and only one works here.** Apple names them by type:
    **`AuthKey_<KEYID>.p8`** is an **App Store Connect API** key (Users and Access → Integrations →
    App Store Connect API) and is the one Codemagic needs — it signs, reads build numbers and
    uploads to TestFlight. **`SubscriptionKey_<KEYID>.p8`** is an **In-App Purchase** key and is the
    one RevenueCat asked for in step 5.1; it cannot build anything. Grabbing the wrong file gives a
    confusing authorization failure rather than a clear "wrong key" message.
    `APP_STORE_CONNECT_KEY_IDENTIFIER` must be *that* key's Key ID — it's the ten characters in the
    filename — and `APP_STORE_CONNECT_ISSUER_ID` is shown at the top of the same tab. All three are
    a matching set. A new key needs **App Manager** access.
  - *`CERTIFICATE_PRIVATE_KEY`* — **Archtone's is unrecoverable.** It was generated with
    `openssl genrsa 2048` and pasted straight into Codemagic as a Secure var, never saved elsewhere
    (see the `codemagic-ios-build` memory), and Secure vars can't be read back. Codemagic's **global**
    variables are also empty *and* deprecated for personal accounts, so there is nothing to inherit.
    A fresh key was generated for Note Quest on 2026-10-25:

    > `C:\Users\pehre\Downloads\NoteQuest-signing\cert_key`

    Paste its **entire contents** (including the `-----BEGIN/END PRIVATE KEY-----` lines) as
    `CERTIFICATE_PRIVATE_KEY`, then **store it in a password manager and delete the file** — if it's
    lost again, the next app repeats this. A new key means `fetch-signing-files --create` makes a
    **second** distribution certificate alongside Archtone's, which is fine (Apple allows more than
    one); it's then reused on every later Note Quest build because this key is stable.
- **`revenuecat`** — `RC_IOS_KEY` = the `appl_…` key from Step 5. The build **fails loudly** without
  it rather than shipping an app whose purchases can't work.

The App Store Connect integration `Codemagic CI` is already on the account — just make sure this app
can see it. `RC_IOS_KEY` is a *publishable* client key, so marking it Secure is optional; the
`appstore_credentials` five are genuine secrets and must all be Secure.

Then run the **`ios-release`** workflow by hand from the dashboard ("Start new build"). Unlike
Archtone there is **no push trigger**, so landing on `main` will *not* start an iOS build — that's
deliberate (main is also the web/Pages branch). Nobody can kick off a build from a Claude session
either: there's no Codemagic API token in this environment, so builds and their status are dashboard-only.

**Expect the first build to need a nudge** — `ios/` is generated in CI, so this is the first time Note
Quest has ever compiled for iOS. The config already encodes every failure Archtone hit (SPM not
CocoaPods, manual signing with `--create`, explicit package resolution), so the likely remaining
surprises are the `sharp` native install for icon generation and first-run certificate creation.

### Step 6a — Fill in TestFlight test information (first build only)
`submit_to_testflight: true` submits the build for **external** beta review, and Apple refuses that
until two forms are filled in. The first build fails at this step **after the binary has already
uploaded and processed successfully** — the app is safely in App Store Connect, so this is a form to
fill, not a build to redo. At
`https://appstoreconnect.apple.com/apps/<APPLE_ID>/testflight/test-info`:
- **Beta App Information → Feedback Email** → `support@highlandmusicapps.com`
- **Beta App Review Information** → First Name, Last Name, Phone Number, Email

None of this is needed for **internal** testing, so the build that just uploaded can be installed on
your own device immediately — add yourself as an internal tester in TestFlight.

**Note Quest's Apple ID is `6826598589`** (first build, 2026-10-25) — that's the value for
`APP_STORE_APPLE_ID` in the Codemagic `appstore_credentials` group.

### Step 7 — Verify the build on TestFlight
Install from TestFlight and check: the **icon is the real Note Quest icon** (not Capacitor's
placeholder), the app **boots with the device in airplane mode** (it must — React is vendored and
there are no network calls), the parental gate appears before purchase and before the Privacy/Support
links, and the staff renders correctly on **iPad** as well as iPhone.

### Step 8 — Screenshots ✅ re-rendered 2027-01-01 for v1.1.0
**8 per device, at Apple's exact sizes**, in this repo's `app-store/` folder:

| Upload slot in App Store Connect | Folder | Size |
|---|---|---|
| iPhone with Dynamic Island (medium display) | `iPhone-6.3-medium/` | 1206 × 2622 |
| iPhone Duo *(optional slot)* | `iPhone-Duo/` | 2007 × 2853 |
| iPad 13" display *(required — iPad support is declared)* | `iPad-13/` | 2064 × 2752 |

Apple Watch is not a target — skip that slot. ⚠️ App Store Connect lists these **by device type, not
inch size**, and the set changes; the old 6.9" (1320 × 2868) folder no longer matches any slot, so
`DEVICES` in the render script is the thing to update when the page changes again.

Order: 1 gameplay · 2 help after a miss · 3 lesson · 4 progress for grown-ups · 5 streak · 6 workshop ·
7 bass clef · 8 results. The script also draws `9-paywall`, which is only for the in-app purchase's own
review screenshot (Step 4), never the store page.

Regenerate any time with `npm i -D playwright-core && node scripts/shoot-screenshots.cjs` — it
renders from the repo itself (no device, no simulator, no Mac) by driving installed Edge, presets
state through `localStorage`, plays the game by reading each note off the staff SVG, and verifies
every PNG is exactly the required pixel size. Note Quest opens **light**, so the set is light
(Archtone's is dark — don't copy that choice across).

### Step 9 — Sandbox purchase test
On device, signed into the sandbox Apple ID: buy `note_quest_pro_unlock`, confirm Pro unlocks, delete and
reinstall, then confirm **Restore purchase** brings it back. Both paths sit behind the parental gate.

### Step 10 — Submit ✅ SUBMITTED FOR REVIEW 2026-11-01
Version **1.0**, Apple ID **6826598589**, with `note_quest_pro_unlock` attached.

⚠️ **Apple moved where in-app purchases get submitted.** As of their 2026-07-15 release notes they go
through **Add for Review on the In-App Purchases page**, not the old "In-App Purchases and
Subscriptions" section on the version page — that section is simply absent for many apps now, and
developers widely mistake it for a missing setup step. The first purchase of each type still has to
be reviewed alongside an app version. The reliable confirmation is the **submission summary shown
just before the final Submit** — if the product isn't listed there, don't submit.

**While waiting:**
- ⛔ **Never press "Remove from Review"** — it forfeits queue position entirely.
- Expect it to be slow: new app, first IAP reviewed with the binary, Kids Category.
- Watch **Resolution Center** *and* the **Gmail spam folder**. An information request stalls
  silently and looks identical to a long queue from the outside.
- Confirm **"Manually release this version"** is selected — it's still editable during review. Without
  it the app goes live the moment it's approved, whenever that happens.

**After approval:**
1. Press **Release**.
2. **Buy it once with a real card.** Sandbox is a different system; this is the only proof the real
   purchase works end to end.
3. Then the **teacher outreach kit** — the actual growth lever for this app (CLAUDE.md).

**Decision recorded 2026-11-01:** shipping to **all territories including the EU**, knowingly leaving
the DSA trader address as the home address, which becomes publicly visible on EU store pages. Fixing
it later means updating Dun & Bradstreet (`iupdate.dnb.com`, free, ~a month to propagate).
