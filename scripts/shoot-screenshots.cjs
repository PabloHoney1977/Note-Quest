/* Render Note Garden's App Store screenshots at Apple's exact pixel sizes — no device or simulator.
 *
 *   npm i -D playwright-core      (deliberately NOT a package.json dep: it would slow every CI
 *                                  install, and this only ever runs by hand before a submission)
 *   node scripts/shoot-screenshots.cjs              App Store set
 *   STORE=play node scripts/shoot-screenshots.cjs   Google Play set (phone + 7" and 10" tablets)
 *
 * Output: C:/Users/<you>/Downloads/NoteGarden-AppStore-Screenshots/<device>/
 *     or  C:/Users/<you>/Downloads/NoteGarden-GooglePlay-Screenshots/<device>/
 * Overrides: OUT=<folder>, ONLY=<device name> (one device, e.g. iPad-13), PW_MODULE=<path to playwright or playwright-core>,
 *            PW_BROWSER=<browser executable> (defaults to the installed Edge on Windows).
 *
 * How it works: serve the repo over a real origin (so localStorage behaves), drive the installed
 * Edge via playwright-core, and clip to the exact CSS canvas — deviceScaleFactor multiplies that up
 * to the pixel size Apple requires. Ported from Jazz Guitar Lab's recipe.
 *
 * Note Garden specifics worth knowing before editing:
 *  - `nq-pro:'1'` is what actually unlocks Pro. `?dev=1` / `nq-dev` only ARM the dev-unlock path; on
 *    their own they leave the 🔒 badges in place.
 *  - Every gameplay shot presets `nq-build` to a COMPLETED build ({step:6}) so advanceWorkshop()
 *    returns early and the workshop modal can't pop up mid-shot. The workshop shot overrides it.
 *  - The correct answer is not in the DOM as text, so it is derived from the note head's cy on the
 *    staff SVG (cy = 96 - step*7, see yForStep) plus the clef glyph, then walked to a letter exactly
 *    the way buildSteps does in app.js.
 */
const { chromium } = require(process.env.PW_MODULE || 'playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');
const PLAY = process.env.STORE === 'play';
const OUT = process.env.OUT ||
  path.join(os.homedir(), 'Downloads', PLAY ? 'NoteGarden-GooglePlay-Screenshots' : 'NoteGarden-AppStore-Screenshots');
const EDGE = process.env.PW_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// App Store Connect's upload page is organised by DEVICE TYPE, not inch size. These three names
// match the slots it shows; Apple Watch is skipped (not a target).
const APPLE_DEVICES = [
  { name: 'iPhone-6.3-medium', w: 402, h: 874, dsf: 3 },   // → 1206 × 2622  "iPhone with Dynamic Island (medium display)"
  { name: 'iPhone-Duo', w: 669, h: 951, dsf: 3 },          // → 2007 × 2853  "iPhone Duo" (optional slot)
  { name: 'iPad-13', w: 1032, h: 1376, dsf: 2 },           // → 2064 × 2752  required — the app declares iPad support
];
// Google Play: sides 320–3840 px, long side at most twice the short one, and at least 1080 px for
// the phone shots to be eligible for Play's featured placements.
const PLAY_DEVICES = [
  { name: 'Phone', w: 360, h: 720, dsf: 3 },               // → 1080 × 2160  phone screenshots (2–8)
  // Tablet shots are optional on Play. At 600–800px wide the 560px game column leaves half the
  // picture empty, so they are left out; add e.g. { name:'Tablet-10in', w:800, h:1280, dsf:2 } if
  // Play ever insists.
];
const DEVICES = (PLAY ? PLAY_DEVICES : APPLE_DEVICES).filter((d) => !process.env.ONLY || d.name === process.env.ONLY);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css' };

/* the same diatonic walk app.js's buildSteps uses */
const SEQ = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const walker = (root) => { const i0 = SEQ.indexOf(root); return (s) => SEQ[(((i0 + s) % 7) + 7) % 7]; };
const LETTER = { treble: walker('E'), bass: walker('G') };

const FINISHED_BUILD = { step: 6, prog: 0, cfg: { instrument: 'guitar', shape: 'classic', color: 'wood', hole: 'round', strings: 'silver', decal: 'star' } };
const SHELF = [
  { cfg: { instrument: 'guitar', shape: 'classic', color: 'cherry', hole: 'round', strings: 'gold', decal: 'star' } },
  { cfg: { instrument: 'violin', shape: 'slim', color: 'grape', hole: 'f', strings: 'silver', decal: 'note' } },
  { cfg: { instrument: 'banjo', shape: 'wide', color: 'mint', hole: 'star', strings: 'rainbow', decal: 'bolt' } },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pngSize(file) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(24);
  fs.readSync(fd, buf, 0, 24, 0);
  fs.closeSync(fd);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function serve() {
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function readNote(page) {
  const got = await page.evaluate(() => {
    const svg = document.querySelector('svg[viewBox="0 0 320 150"]');   // the Staff
    if (!svg) return null;
    const head = svg.querySelector('ellipse');
    const glyph = svg.querySelector('text');
    if (!head || !glyph) return null;
    return { cy: +head.getAttribute('cy'), glyph: glyph.textContent.trim() };
  });
  if (!got) return null;
  const step = Math.round((96 - got.cy) / 7);
  const clef = got.glyph === '\u{1D11E}' ? 'treble' : 'bass';
  return { step, clef, letter: LETTER[clef](step) };
}

const clickLetter = (page, L) => page.evaluate((want) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === want);
  if (b) b.click();
}, L);

const rewardUp = (page) => page.evaluate(() =>
  /On fire!|Superstar!|Blast off!|Champion!|Legend!/.test(document.body.textContent));

async function answerRight(page) {
  const n = await readNote(page);
  if (!n) throw new Error('no note on the staff');
  await clickLetter(page, n.letter);
  await sleep(620);                                // the correct-answer flash is 520ms
  if (await rewardUp(page)) await sleep(1500);     // let a milestone celebration finish
  return n;
}

async function answerWrong(page) {
  const n = await readNote(page);
  await clickLetter(page, SEQ.find((L) => L !== n.letter));
  await sleep(1200);                               // the wrong-answer flash is 1100ms
}

const SHOTS = {
  // 1 — core gameplay, mid-run so the score and streak are populated (3 correct = 36, below the
  //     5-streak milestone, so no celebration covers the staff).
  async gameplay(page) { for (let i = 0; i < 3; i++) await answerRight(page); await sleep(250); },

  // 2 — the milestone celebration, timed so the confetti is mid-fall and the sticker badge is in.
  async streak(page) {
    for (let i = 0; i < 5; i++) {
      const n = await readNote(page);
      await clickLetter(page, n.letter);
      if (i < 4) await sleep(620);
    }
    await sleep(430);   // nq-fall is 1.2s with delays ≤0.35s
  },

  // 3 — the Instrument Workshop: a part-built instrument plus a shelf of finished ones.
  async workshop(page) { await page.click('[title="Instrument Workshop"]'); await sleep(500); },

  // 4 — bass clef showing MIDDLE C on its ledger line (step 10 in bass), the note the store
  //     description calls out by name.
  async bassclef(page) {
    for (let i = 0; i < 60; i++) {
      const n = await readNote(page);
      if (n.step === 10) { await sleep(250); return; }
      await answerRight(page);
    }
    throw new Error('never drew middle C on the bass staff');
  },

  // 5 — the results screen at the end of a Lives run.
  async results(page) {
    for (let i = 0; i < 7; i++) await answerRight(page);
    for (let i = 0; i < 3; i++) await answerWrong(page);
    await sleep(600);
  },

  // A miss on a line note: the right name, its line lit up, and the memory sentence. Waits for a line
  // note so "Every Good Boy Does Fine" is what the picture shows.
  async mistakes(page) {
    for (let i = 0; i < 60; i++) {
      const n = await readNote(page);
      if (n.step >= 2 && n.step <= 6 && n.step % 2 === 0) { await answerWrong(page); return; }
      await answerRight(page);
    }
    throw new Error('never drew a middle line note');
  },

  // The lesson, first page: the lines, with one note lit up as if just tapped.
  async lesson(page) {
    await page.click('[title="Learn the notes"]');
    await sleep(200);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Good').click());
    await sleep(400);
  },

  // The grown-ups page (progress), through the real parental gate.
  async progress(page) {
    const tap = (t) => page.evaluate((want) => [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === want).pop().click(), t);
    await tap('For grown-ups: see progress');
    await sleep(200);
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const q = await page.evaluate(() => [...document.querySelectorAll('b')].map((b) => b.textContent).find((t) => / times /.test(t)));
    const [a, b] = q.split(' times ').map((w) => words.indexOf(w));
    for (const d of String(a * b)) { await tap(d); await sleep(60); }
    await tap('OK');
    await sleep(400);
  },

  // The paywall. Not for the store page: it is the IAP review screenshot App Store Connect requires, which is why
  //     it runs with nq-dev so the real "Unlock Pro — $4.99" button renders instead of the
  //     "Coming to the App Store" note the public web build shows.
  async paywall(page) {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Bass clef, game modes/.test(x.textContent));
      if (b) b.click();
    });
    await sleep(600);
  },
};

// Sample progress for the grown-ups page: most notes known, two still being practiced.
const known = '1111111111', wobbly = '110101';
const localDay = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const STATS = { seen: 214, right: 189, days: 12, last: localDay(), run: 6, missed: '', notes: {
  ...Object.fromEntries([-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => ['treble:' + s, s === 7 ? wobbly : known])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 10].map((s) => ['bass:' + s, s === 3 ? wobbly : known])) } };

const STATE = {
  mistakes: { 'nq-pro': '1', 'nq-clef': 'treble', 'nq-mode': 'endless', 'nq-best': '24' },
  lesson: { 'nq-pro': '0', 'nq-best': '24' },
  progress: { 'nq-pro': '1', 'nq-clef': 'treble', 'nq-mode': 'endless', 'nq-best': '24' },
  gameplay: { 'nq-pro': '1', 'nq-clef': 'treble', 'nq-mode': 'endless', 'nq-best': '24' },
  streak: { 'nq-pro': '1', 'nq-clef': 'treble', 'nq-mode': 'endless', 'nq-best': '24' },
  workshop: { 'nq-pro': '1', 'nq-best': '24' },
  bassclef: { 'nq-pro': '1', 'nq-clef': 'bass', 'nq-mode': 'endless', 'nq-best': '24' },
  results: { 'nq-pro': '1', 'nq-clef': 'treble', 'nq-mode': 'lives', 'nq-best': '24' },
  paywall: { 'nq-pro': '0', 'nq-dev': '1', 'nq-best': '12' },
};
// Store order: the game, then "it teaches" (lesson, help after a miss, progress), then the rewards and Pro.
const ORDER = ['gameplay', 'mistakes', 'lesson', 'progress', 'streak', 'workshop', 'bassclef'].concat(PLAY ? [] : ['results', 'paywall']);

(async () => {
  const srv = await serve();
  const port = srv.address().port;
  const browser = await chromium.launch({ executablePath: EDGE, args: ['--hide-scrollbars'] });
  let bad = 0, total = 0;

  for (const dev of DEVICES) {
    const dir = path.join(OUT, dev.name);
    fs.mkdirSync(dir, { recursive: true });

    for (let i = 0; i < ORDER.length; i++) {
      const shot = ORDER[i];
      const ctx = await browser.newContext({
        viewport: { width: dev.w, height: dev.h },
        deviceScaleFactor: dev.dsf,
        serviceWorkers: 'block',           // keep a stale SW cache out of the render
      });
      const state = {
        ...STATE[shot],
        'nq-stats': JSON.stringify(STATS),
        'nq-ready': '1',                   // the one-time bass clef card has already been seen
        'nq-theme': 'light',               // the app opens light; the store page should match
        'nq-intro': '1',                   // skip the first-launch "Learn the notes" sheet (v1.0.2)
        'nq-stickers': JSON.stringify([5, 10, 15]),
        'nq-shelf': JSON.stringify(SHELF),
        'nq-build': JSON.stringify(shot === 'workshop'
          ? { step: 3, prog: 2, cfg: { instrument: 'guitar', shape: 'slim', color: 'sky' } }
          : FINISHED_BUILD),
      };
      await ctx.addInitScript((s) => {
        try { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch (_) {}
      }, state);

      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e)));
      await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__nqMounted === true, { timeout: 15000 });
      await sleep(350);

      try { await SHOTS[shot](page); }
      catch (e) { console.log(`  ! ${dev.name}/${shot}: ${e.message}`); }

      const file = path.join(dir, `${i + 1}-${shot}.png`);
      await page.screenshot({ path: file, clip: { x: 0, y: 0, width: dev.w, height: dev.h } });
      const { width, height } = pngSize(file);
      const ok = width === dev.w * dev.dsf && height === dev.h * dev.dsf;
      total++; if (!ok) bad++;
      console.log(`${ok ? 'OK  ' : 'BAD '} ${dev.name}/${i + 1}-${shot}.png  ${width}x${height}` +
        (errs.length ? `  pageerrors: ${errs.length}` : ''));
      errs.slice(0, 2).forEach((x) => console.log('      ' + x.split('\n')[0]));
      await ctx.close();
    }
  }

  await browser.close();
  srv.close();
  console.log(`\n${total - bad}/${total} at the exact required size`);
  console.log(`Output: ${OUT}`);
  if (bad) process.exitCode = 1;
})();
