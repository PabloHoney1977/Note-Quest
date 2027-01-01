/* Note Garden — single-file React PWA (no build step).
 * Kids' music note-reading game. Same architecture as Jazz Guitar Lab / Piano Chords Lab:
 * e() = React.createElement, everything inline, freemium gate via localStorage.
 * Treble + bass clef note-reading loop. See CLAUDE.md for roadmap. */
const e = React.createElement;

const PRICE = '$4.99'; // Set 2026-10-24 (Note Rush, the leader, is $8.99 paid up front — see CLAUDE.md
                       // → Pricing). Fallback label only: on native the store's localized price wins.
const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
// The Android app (Google Play). Used for the back button and to keep Apple-only rules off Android.
const IS_ANDROID = IS_NATIVE && !!(window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');

/* Dev unlock — opt-in via ?dev=1, then sticky in localStorage ('nq-dev').
 * This repo is PUBLIC with GitHub Pages on, so the web build must fail closed: without this flag a
 * "web fallback" unlock would hand the whole Pro product away for free at the Pages URL, installable
 * to a home screen. (Jazz Guitar Lab shipped exactly that leak — see its CLAUDE.md, 2026-08-22.)
 * Native builds ignore this entirely and always require a real StoreKit purchase. */
const IS_DEV = (() => {
  if (IS_NATIVE) return false;
  try {
    if (/[?&]dev=1\b/.test(location.search)) localStorage.setItem('nq-dev', '1');
    return localStorage.getItem('nq-dev') === '1';
  } catch (_) { return false; }
})();
const SITE = 'https://highlandmusicapps.com';   // Highland Music LLC — shared support/privacy site
// This app's own store page, for the rating link on the grown-ups page. None on the web version.
const RATE_URL = !IS_NATIVE ? '' : IS_ANDROID
  ? 'https://play.google.com/store/apps/details?id=com.pablohoney.notequest'
  : 'https://apps.apple.com/app/id6826598589?action=write-review';

/* ── Staff geometry ──
 * step 0 = bottom line (y=96). Each diatonic step up = -7px. Geometry is clef-independent;
 * only the step→pitch mapping changes per clef. */
const LS = 14, BOTTOM_Y = 96;
const PC = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
const SEQ = ['C','D','E','F','G','A','B'];      // letter order within an octave (C starts octave)
const yForStep = (s) => BOTTOM_Y - s * (LS/2);
const needsLedgerBelow = (s) => s <= -2;        // first ledger line below the staff
const needsLedgerAbove = (s) => s >= 10;        // first ledger line above the staff
const midiOf = (n) => 12 * (n.o + 1) + PC[n.l];

/* Build a step→{letter,octave} map given the note sitting on step 0 (the bottom line). */
function buildSteps(rootLetter, rootOct, lo, hi){
  const i0 = SEQ.indexOf(rootLetter), m = {};
  for (let s = lo; s <= hi; s++){
    const k = i0 + s;
    m[s] = { l: SEQ[((k % 7) + 7) % 7], o: rootOct + Math.floor(k / 7) };
  }
  return m;
}

/* ── Clefs ──
 * free  = what everyone gets. On treble that includes Middle C and the D beside it: they are the
 *         first notes most piano beginners learn, so free play without them was no use to them.
 * pro   = the remaining notes off the staff. The whole bass clef is Pro (see effClef in App).
 * treble bottom line = E4; bass bottom line = G2 (so middle C lands one ledger above bass). */
/* lineWords / spaceWords = the classic memory sentences, bottom to top. Each word's first letter IS
 * the note (a test checks this against `steps`), so the lesson and the miss-review can point at it. */
const CLEFS = {
  treble: { name:'Treble', glyph:'𝄞', glyphY:90, glyphSize:74,
            free:[-2,-1,0,1,2,3,4,5,6,7,8], pro:[9,10], steps: buildSteps('E',4,-4,12),
            lineWords:['Every','Good','Boy','Does','Fine'], spaceWords:['F','A','C','E'],
            spaceTag:'The spaces spell FACE!' },
  bass:   { name:'Bass',   glyph:'𝄢', glyphY:70, glyphSize:52,
            free:[0,1,2,3,4,5,6,7,8], pro:[-2,-1,9,10], steps: buildSteps('G',2,-4,12),
            lineWords:['Good','Boys','Do','Fine','Always'], spaceWords:['All','Cows','Eat','Grass'],
            spaceTag:null },
};

/* How to work a note out — shown when a kid misses it, so the answer comes with a way to remember it.
 * On the staff: which line/space it is + the memory sentence with that word picked out.
 * Off the staff (ledger notes): count letter by letter from the nearest staff edge. */
function hintFor(clef, step){
  const def = CLEFS[clef], n = def.steps[step];
  if (step >= 0 && step <= 8){
    const line = step % 2 === 0, idx = line ? step/2 : (step-1)/2;
    return { kind: line ? 'line' : 'space', idx, words: line ? def.lineWords : def.spaceWords,
             where: (line ? 'Line ' : 'Space ') + (idx+1) + ' from the bottom' };
  }
  const below = step < 0, edge = below ? 0 : 8, dir = below ? -1 : 1, path = [];
  for (let s = edge; s !== step + dir; s += dir) path.push(def.steps[s].l);
  return { kind:'off', path, idx: path.length - 1, middleC: midiOf(n) === 60,
           where: 'Count ' + (below ? 'down from the bottom line' : 'up from the top line') };
}

/* Build the pool of {clef,step} questions for the current level + clef mode. */
function buildPool(isPro, clefMode){
  const clefs = clefMode === 'both' ? ['treble','bass'] : [clefMode];
  const out = [];
  clefs.forEach(c => {
    const def = CLEFS[c];
    def.free.forEach(s => out.push({ clef:c, step:s }));
    if (isPro) def.pro.forEach(s => out.push({ clef:c, step:s }));
  });
  return out;
}

/* ── Game modes ──
 * endless is free; timed & lives are the "extra game modes" behind the Pro gate. */
const MODES = {
  endless: { name:'Endless', icon:'∞', pro:false },
  timed:   { name:'Timed',   icon:'⏱', pro:true, seconds:60 },
  lives:   { name:'Lives',   icon:'❤', pro:true, lives:3 },
};

/* One free Timed round a day, so a kid can find out what a Pro game mode is like. 'nq-trial' holds the
 * day it was last used; a new day (the device's own calendar) brings another. */
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');

/* ── Progress (for the grown-ups page) ──
 * Kept in 'nq-stats' on this device only; never sent anywhere. `notes` maps "clef:step" to the last
 * few first tries at that note, oldest first ("1101" = right, right, wrong, right). */
const KEEP_TRIES = 10;
const freshStats = () => ({ seen:0, right:0, days:0, last:'', run:0, missed:'', notes:{} });
/* Days in a row (`run`; the 🔥 streak is right answers in a row). One missed day a week is forgiven, so a
 * sick day doesn't wipe it out: `missed` is the last day that was. Days are 'YYYY-MM-DD' (see dayKey). */
const dayNum = (k) => { const [y,m,d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m-1, d) / 864e5); };
const dayBefore = (k) => new Date((dayNum(k) - 1) * 864e5).toISOString().slice(0, 10);
const canForgive = (s, today) => !s.missed || dayNum(dayBefore(today)) - dayNum(s.missed) >= 7;
/* The run as it stands today: still alive if the kid played today or yesterday, or missed one forgivable day. */
function dayRun(s, today){
  if (!s.last || !s.run) return 0;
  const gap = dayNum(today) - dayNum(s.last);
  return gap <= 1 || (gap === 2 && canForgive(s, today)) ? s.run : 0;
}
/* First answer of the day: the next value of {run, missed}. */
function nextRun(s, today){
  if (s.last && dayNum(today) <= dayNum(s.last)) return { run: s.run || 1, missed: s.missed };   // same day, or the clock went back
  const alive = dayRun(s, today);
  return { run: alive + 1, missed: alive && dayNum(today) - dayNum(s.last) === 2 ? dayBefore(today) : s.missed };
}
function readStats(raw){
  try { const s = JSON.parse(raw); return s && s.notes && typeof s.notes === 'object' ? { ...freshStats(), ...s } : freshStats(); }
  catch(_) { return freshStats(); }
}
function addResult(s, clef, step, ok, letterOk, today){
  const key = clef + ':' + step;
  return { seen: s.seen + 1, right: s.right + (ok ? 1 : 0),
    days: s.days + (s.last === today ? 0 : 1), last: today, ...nextRun(s, today),
    notes: { ...s.notes, [key]: ((s.notes[key] || '') + (letterOk ? '1' : '0')).slice(-KEEP_TRIES) } };
}
/* 'new' = not seen yet · 'known' = at least 4 tries with 80% of the recent ones right · else 'learning' */
function noteStatus(s, clef, step){
  const t = s.notes[clef + ':' + step] || '';
  if (!t) return 'new';
  return t.length >= 4 && t.split('1').length - 1 >= t.length * 0.8 ? 'known' : 'learning';
}

const knownNotes = (s, isPro, clef) => buildPool(isPro, clef).filter(q => noteStatus(s, clef, q.step) === 'known').length;
const READY_AT = 8;   // knows this many of the 11 free treble notes = ready for the bass clef

/* ── Daily practice reminder ──
 * Off until a parent turns it on, on the grown-ups page (Apple wants permission requests behind the
 * parental gate in Kids apps). The phone schedules it by itself: no push server, nothing leaves the device.
 * It books single reminders for the next two weeks and rebooks after play, which is how a day that has
 * already been played is skipped, and why it goes quiet by itself if the app is abandoned.
 * ⛔ Practice reminders only: never use this to sell (guideline 4.5.4, and these reach children). */
const Reminder = {
  DAYS: 14, FIRST_ID: 7100,
  get plugin(){ return window.LocalNotifications || null; },   // native app only (native/rc-bridge.mjs)
  /* When to remind: each of the next DAYS days at hh:mm, leaving out today once it's played or past. */
  times(time, playedToday, now){
    const [h, m] = time.split(':').map(Number), out = [];
    for (let i = 0; out.length < this.DAYS; i++){
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
      if (at > now && !(i === 0 && playedToday)) out.push(at);
    }
    return out;
  },
  async allowed(ask){
    try { const p = ask ? await this.plugin.requestPermissions() : await this.plugin.checkPermissions(); return p.display === 'granted'; }
    catch(_) { return false; }
  },
  _queue: Promise.resolve(),
  /* Cancel what's booked, then book again if it's on. Queued, so two quick changes can't interleave. */
  sync(cfg, stats){
    if (!this.plugin) return Promise.resolve();
    return this._queue = this._queue.then(async () => {
      const ids = Array.from({ length:this.DAYS }, (_, i) => ({ id:this.FIRST_ID + i }));
      await this.plugin.cancel({ notifications: ids });
      if (!cfg.on || !(await this.allowed(false))) return;
      if (IS_ANDROID) await this.plugin.createChannel({ id:'practice', name:'Practice reminders', importance:3 });
      const now = new Date(), today = dayKey(now), run = dayRun(stats, today);
      await this.plugin.schedule({ notifications: this.times(cfg.time, stats.last === today, now).map((at, i) => ({
        ...ids[i], title:'Note Garden 🎵', channelId:'practice',
        // Only the next one can know the run; later ones are only reached if days were missed.
        body: i === 0 && run > 1 ? 'Time for a few notes! You’re at ' + run + ' days in a row.' : 'Time to practice a few notes!',
        // Not "exact": on Android that would send the parent off to a system settings screen.
        isExactNotification:false, schedule:{ at, allowWhileIdle:true } })) });
    }).catch(() => {});
  },
};
function readReminder(raw){
  try { const c = JSON.parse(raw); if (c && /^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)) return { on: !!c.on, time: c.time }; } catch(_) {}
  return { on:false, time:'17:00' };
}

/* ── Sticker rewards ── earned at streak milestones, persisted, shown on the results shelf.
 * Kids collect these; each is also the celebration shown mid-run when the streak lands on it. */
const STICKERS = [
  { at:5,  emoji:'🎵', label:'On fire!' },
  { at:10, emoji:'🌟', label:'Superstar!' },
  { at:15, emoji:'🚀', label:'Blast off!' },
  { at:20, emoji:'🏅', label:'Champion!' },
  { at:30, emoji:'👑', label:'Legend!' },
];
const CONFETTI = ['🎉','⭐','🎵','✨','🎈','🌟'];

/* ── Audio (simple bell/note) ── */
let _actx;
const ctx = () => {
  if (!_actx){
    // iOS: play through the ringer/silent switch (kids rarely know about it). Safari 16.4+/iOS 17+.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch(_){}
    _actx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _actx;
};
function tone(midi){
  const c = ctx(); if (c.state==='suspended') c.resume();
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.type='triangle'; o.frequency.value=f;
  g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(0.25,t+0.01);
  g.gain.exponentialRampToValueAtTime(0.0001,t+0.9);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+0.9);
}
// per-instrument timbre for the "tap to play" strum
const TIMBRE = {
  guitar: { wave:'triangle', attack:0.006, decay:1.2, stagger:0.05,  gain:0.22, cutoff:2800 },
  banjo:  { wave:'square',   attack:0.003, decay:0.65, stagger:0.04, gain:0.12, cutoff:3200 },
  violin: { wave:'sawtooth', attack:0.09,  decay:1.7, stagger:0.0,   gain:0.10, cutoff:2200 },
};
// strum a cheerful major chord; timbre depends on the built instrument
function playInstrument(cfg){
  const c = ctx(); if (c.state==='suspended') c.resume();
  const t = TIMBRE[(cfg && cfg.instrument)] || TIMBRE.guitar;
  const t0 = c.currentTime;
  [60,64,67,72].forEach((midi,i)=>{                    // C major: C4 E4 G4 C5
    const start = t0 + i*t.stagger, end = start + t.attack + t.decay;
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = t.wave; o.frequency.value = 440 * Math.pow(2, (midi-69)/12);
    lp.type = 'lowpass'; lp.frequency.value = t.cutoff; lp.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(t.gain, start + t.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(lp); lp.connect(g); g.connect(c.destination);
    o.start(start); o.stop(end + 0.05);
  });
}
// Analytics are web-only: the iOS app ships in the Kids category, which bars third-party analytics.
/* track() is a PERMANENT no-op. Note Garden ships in the Kids Category, where guideline 1.3 forbids
 * third-party analytics and sending any device information to third parties. The call sites are kept
 * so the interesting moments stay marked in the code, but nothing is ever collected or transmitted.
 * ⛔ Do not wire an analytics SDK in here — it would breach 1.3 and contradict the published privacy
 * policy (highlandmusicapps.com/privacy.html states Note Garden contains no analytics at all). */
const track = (_ev, _props) => {};

/* ── In-app purchase (RevenueCat) ──
 * Entitlement 'pro', product 'note_quest_pro_unlock' (ported from Jazz Guitar Lab, nq- prefixes).
 * Native path uses the RevenueCat Capacitor plugin when present — the iOS build assigns it to
 * window.Purchases and sets window.__RC_KEY__. On the web/PWA build there's no store, so we fall
 * back to a local unlock flag (nq-pro) so the app stays fully testable on GitHub Pages.
 * The native app NEVER takes the local-unlock path: if the plugin is missing there, purchases fail. */
const IAP = {
  ENTITLEMENT: 'pro',
  // Must match the Product ID in App Store Connect EXACTLY. It is `note_quest_pro_unlock`, not
  // `pro_unlock`, because product IDs are unique across the whole developer account and Archtone /
  // Jazz Guitar Lab already owns `pro_unlock`.
  PRODUCT: 'note_quest_pro_unlock',
  _cbs: new Set(),
  _pro: false,
  _rc: null,                                   // RevenueCat plugin, when running native
  price: '',                                   // store's localized price string (e.g. "$4.99", "4,99 €")

  get isPro(){ return this._pro; },
  subscribe(cb){ this._cbs.add(cb); return () => this._cbs.delete(cb); },
  _emit(){ this._cbs.forEach(cb => { try { cb(this._pro); } catch(_){} }); },
  _set(v){ this._pro = !!v; localStorage.setItem('nq-pro', this._pro ? '1' : '0'); this._emit(); },
  /* v1.0 went live 2026-11-26 as a PAID download ($4.99) by mistake, on top of this unlock. From
   * v1.0.1 the app is free, and everyone who paid for the download gets Pro for free, forever.
   * RevenueCat's `originalPurchaseDate` is when this Apple ID first got the app (Apple's receipt),
   * so it survives reinstalls and new phones. The cutoff sits a little AFTER the price was switched
   * to Free in App Store Connect: a few free downloaders in that gap getting Pro is harmless; a paid
   * buyer missing out is not. If the date is missing, "Restore Purchases" refreshes the receipt. */
  PAID_UNTIL: '2026-12-08T08:00:00Z',
  /* Test installs (TestFlight, and App Review's own) are NOT early buyers, or the reviewer would find
   * Pro already unlocked and be unable to test the purchase. Apple always reports the original app
   * version as "1.0" in its test (sandbox) environment; real installs report the build number, which
   * CI sets to a plain integer, so "1.0" can only mean a test install. */
  _paidDownload(ci){
    try {
      if (IS_ANDROID) return false;   // the paid download only ever happened on the App Store
      if (ci && String(ci.originalApplicationVersion || '') === '1.0') return false;
      const d = ci && ci.originalPurchaseDate ? Date.parse(ci.originalPurchaseDate) : NaN;
      return Number.isFinite(d) && d < Date.parse(this.PAID_UNTIL);
    } catch(_){ return false; }
  },
  _entitled(ci){
    try { return !!(ci && ci.entitlements && ci.entitlements.active && ci.entitlements.active[this.ENTITLEMENT])
                 || this._paidDownload(ci); }
    catch(_){ return false; }
  },

  async init(){
    this._pro = localStorage.getItem('nq-pro') === '1';   // instant UI from cache
    this._emit();
    this._rc = window.Purchases || null;
    if (this._rc){
      try {
        const key = window.__RC_KEY__;
        if (key && key.indexOf('__') !== 0) await this._rc.configure({ apiKey: key });
        const { customerInfo } = await this._rc.getCustomerInfo();
        this._set(this._entitled(customerInfo));
        if (this._rc.addCustomerInfoUpdateListener)
          this._rc.addCustomerInfoUpdateListener(ci => this._set(this._entitled(ci)));
        const pkg = await this._package();
        if (pkg && pkg.product && pkg.product.priceString){ this.price = pkg.product.priceString; this._emit(); }
      } catch(err){ track('iap.error', { where:'init', msg:String(err && err.message || err) }); }
    }
    return this._pro;
  },

  async _package(){
    const res = await this._rc.getOfferings();         // plugin returns the offerings object directly
    const offerings = (res && res.offerings) ? res.offerings : res;
    const pkgs = (offerings && offerings.current && offerings.current.availablePackages) || [];
    return pkgs.find(p => p.product && p.product.identifier === this.PRODUCT) || pkgs[0] || null;
  },

  async purchase(){
    if (!this._rc){
      if (IS_NATIVE) return { ok:false };      // store unavailable — never unlock for free in the app
      if (!IS_DEV) return { ok:false, noStore:true };   // public web build: fail closed, no free Pro
      this._set(true); track('upgrade.completed', { via:'dev' }); return { ok:true, web:true };    // ?dev=1 test unlock
    }
    try {
      const pkg = await this._package();
      let customerInfo;
      if (pkg) ({ customerInfo } = await this._rc.purchasePackage({ aPackage: pkg }));
      else     ({ customerInfo } = await this._rc.purchaseStoreProduct({ product:{ identifier:this.PRODUCT } }));
      const ok = this._entitled(customerInfo); this._set(ok);
      if (ok) track('upgrade.completed', { via:'store' });
      return { ok };
    } catch(err){
      const cancelled = !!(err && (err.userCancelled || /cancel/i.test(String(err.message || ''))));
      if (!cancelled) track('iap.error', { where:'purchase', msg:String(err && err.message || err) });
      return { ok:false, cancelled };
    }
  },

  async restore(){
    if (!this._rc){
      if (IS_NATIVE) return { ok:false };
      if (!IS_DEV) return { ok:false, noStore:true };   // nothing to restore on the public web build
      const ok = localStorage.getItem('nq-pro') === '1'; this._set(ok); return { ok };
    }
    try {
      const { customerInfo } = await this._rc.restorePurchases();
      const ok = this._entitled(customerInfo); this._set(ok);
      track('iap.restored', { ok });
      return { ok };
    } catch(err){ track('iap.error', { where:'restore', msg:String(err && err.message || err) }); return { ok:false }; }
  },
};

/* ── Staff with a single note (treble or bass), optional accidental ── */
function Staff({ clef, step, acc, color, label }){
  const W = 320, H = 150, x0 = 24, x1 = W-16, noteX = 220;
  const ink = color || 'var(--note)';
  const def = CLEFS[clef];
  const lines = [0,1,2,3,4].map(i => 40 + i*LS);   // 5 staff lines
  const y = yForStep(step);
  const stemUp = step < 4;                          // notes at/above the middle line get downward stems
  const stemY = stemUp ? y - 44 : y + 44;
  const ledgers = [];                               // every staff-line position between staff edge and the note
  for (let s = 10; s <= step; s += 2) ledgers.push(s);
  for (let s = -2; s >= step; s -= 2) ledgers.push(s);
  return e('svg',{ viewBox:`0 0 ${W} ${H}`, width:'100%',
      className:'nq-staff',   // max-width lives in CSS so it can grow on iPad (see index.html)
      style:{ display:'block', margin:'0 auto', transform:'translateZ(0)', WebkitTransform:'translateZ(0)' } },
    // review mode: light up the line or space the note sits on, so "line 3" / "space 2" is visible
    (label && step >= 0 && step <= 8) ? (step % 2 === 0
      ? e('line',{ x1:x0, y1:y, x2:x1, y2:y, stroke:ink, strokeWidth:5, opacity:.35, strokeLinecap:'round' })
      : e('rect',{ x:x0, y:y-LS/2, width:x1-x0, height:LS, fill:ink, opacity:.16 })) : null,
    // staff lines
    lines.map((ly,i)=>e('line',{ key:i, x1:x0, y1:ly, x2:x1, y2:ly, stroke:'var(--staff)', strokeWidth:1.6 })),
    // clef glyph (decorative — serif fonts render it; game works regardless)
    e('text',{ x:x0+6, y:def.glyphY, fontSize:def.glyphSize, fill:'var(--staff)', style:{fontFamily:'Georgia,"Times New Roman",serif'} }, def.glyph),
    // ledger lines through the note when needed
    ledgers.map((s,i)=>e('line',{ key:'l'+i, x1:noteX-16, y1:yForStep(s), x2:noteX+16, y2:yForStep(s), stroke:'var(--staff)', strokeWidth:1.6 })),
    // accidental glyph, to the left of the note head
    acc ? e('text',{ x:noteX-16, y:y+8, fontSize:26, fill:ink, textAnchor:'end',
      style:{ fontFamily:'Georgia,"Times New Roman",serif', fontWeight:700 } }, acc===1?'♯':'♭') : null,
    // note head
    e('ellipse',{ cx:noteX, cy:y, rx:11, ry:8.5, fill:ink, stroke:ink }),
    // stem (up on the right, down on the left, per convention)
    e('line',{ x1:noteX + (stemUp?10:-10), y1: stemUp ? y-2 : y+2, x2:noteX + (stemUp?10:-10), y2:stemY, stroke:ink, strokeWidth:2.4 }),
    // review mode: the note's name written right beside it
    label ? e('text',{ x:noteX+20, y:y+9, fontSize:26, fontWeight:900, fill:ink }, label) : null
  );
}

/* Memory-sentence chips: "Every Good Boy Does Fine" with each word's first letter (= the note) big.
 * `idx` lights one word up; `onTap(i)` makes the words tappable (lesson). */
function WordChips({ words, idx, onTap, small }){
  return e('div',{style:{display:'flex',justifyContent:'center',gap:small?4:6,flexWrap:'wrap'}},
    words.map((w,i) => { const on = i === idx;
      return e('button',{ key:i, onClick: onTap ? ()=>onTap(i) : undefined, disabled:!onTap,
        style:{ padding: small ? '4px 7px' : '7px 10px', borderRadius:10, cursor: onTap ? 'pointer' : 'default',
          border:'1px solid '+(on?'var(--good)':'var(--border)'), background: on ? 'var(--good)' : 'var(--bg)',
          color: on ? '#fff' : 'var(--txt)', fontWeight:700, fontSize: small ? '.82rem' : '.95rem',
          transform: on ? 'scale(1.08)' : 'none', transition:'transform .15s, background .15s', opacity:1 } },
        e('span',{style:{fontSize: small ? '1.05rem' : '1.3rem', fontWeight:900}}, w[0]), w.slice(1));
    }));
}

/* What a kid sees after a miss: the right name, which line/space it's on, and the memory trick for it. */
function MissReview({ clef, step, note, acc, tapped, tappedAcc }){
  const h = hintFor(clef, step), name = noteName(note, acc);
  let accTip = null;
  if (tapped === note.l && tappedAcc !== acc)
    accTip = acc ? 'Right letter! Now look for the '+accSym(acc)+' in front of the note.'
                 : 'Right letter! This one has no sharp or flat — it’s plain '+note.l+'.';
  else if (acc) accTip = 'The '+accSym(acc)+' makes it a little '+(acc===1?'higher':'lower')+': '+name+'.';
  return e('div',{style:{textAlign:'center',marginTop:2}},
    e('div',{style:{fontSize:'.95rem',fontWeight:700}},
      'Oops — not ', tapped + accSym(tappedAcc), '. This note is ',
      e('span',{style:{color:'var(--good)',fontWeight:900,fontSize:'1.25rem'}}, name), '.'),
    e('div',{style:{margin:'10px auto 0',maxWidth:340,padding:'10px 10px 12px',borderRadius:14,background:'var(--bg)',border:'1px solid var(--border)'}},
      e('div',{style:{fontSize:'.72rem',color:'var(--hint)',letterSpacing:'.05em',fontWeight:800,marginBottom:7}},
        '💡 ' + h.where.toUpperCase() + ':'),
      e(WordChips,{ words: h.kind==='off' ? h.path : h.words, idx:h.idx, small:true }),
      h.kind==='space' && CLEFS[clef].spaceTag ? e('div',{style:{fontSize:'.78rem',color:'var(--hint)',marginTop:6}}, CLEFS[clef].spaceTag) : null,
      h.middleC ? e('div',{style:{fontSize:'.8rem',fontWeight:800,marginTop:6}}, 'That’s Middle C! 🎹') : null),
    accTip ? e('div',{style:{fontSize:'.8rem',color:'var(--hint)',marginTop:8}}, accTip) : null,
    e('div',{style:{fontSize:'.85rem',fontWeight:800,color:'var(--good)',marginTop:10}}, 'Tap '+note.l+' to keep going 👇')
  );
}

/* Lesson staff: several notes in a row (whole notes, no stems), letter names underneath.
 * `active` lights one up; tapping a note plays it. */
function LessonStaff({ clef, steps, active, onTap }){
  const W = 320, H = 150, x0 = 24, x1 = W-12, def = CLEFS[clef];
  const xa = 104, xb = W-30, gap = steps.length > 1 ? (xb-xa)/(steps.length-1) : 0;
  const lines = [0,1,2,3,4].map(i => 40 + i*LS);
  return e('svg',{ viewBox:`0 0 ${W} ${H}`, width:'100%', className:'nq-staff',
      style:{ display:'block', margin:'0 auto', transform:'translateZ(0)', WebkitTransform:'translateZ(0)' } },
    lines.map((ly,i)=>e('line',{ key:i, x1:x0, y1:ly, x2:x1, y2:ly, stroke:'var(--staff)', strokeWidth:1.6 })),
    e('text',{ x:x0+6, y:def.glyphY, fontSize:def.glyphSize, fill:'var(--staff)', style:{fontFamily:'Georgia,"Times New Roman",serif'} }, def.glyph),
    steps.map((st,i) => { const x = xa + i*gap, y = yForStep(st), on = i === active, ink = on ? 'var(--good)' : 'var(--note)';
      return e('g',{ key:i, onClick: onTap ? ()=>onTap(i) : undefined, style:{ cursor:'pointer' } },
        e('rect',{ x:x-13, y:16, width:26, height:H-16, fill:'transparent' }),      // fat tap target
        (needsLedgerBelow(st) || needsLedgerAbove(st)) && st % 2 === 0
          ? e('line',{ x1:x-17, y1:y, x2:x+17, y2:y, stroke:'var(--staff)', strokeWidth:1.6 }) : null,
        e('ellipse',{ cx:x, cy:y, rx: on?12.5:11, ry: on?9.5:8.5, fill:ink }),
        e('text',{ x, y:H-8, fontSize: on?20:17, fontWeight:900, textAnchor:'middle', fill: on ? 'var(--good)' : 'var(--txt)' }, def.steps[st].l));
    }));
}

/* "Learn the notes" — a 4-page lesson: lines (Every Good Boy Does Fine), spaces (FACE), both
 * together climbing the alphabet, then Middle C just off the staff. Shown once on first launch (nq-intro) and from the 📖 button. */
function LearnSheet({ clefs, startClef, onClose }){
  useBackClose(onClose);
  const [clef, setClef] = React.useState(startClef);
  const [page, setPage] = React.useState(0);
  const [act, setAct]   = React.useState(-1);
  const timers = React.useRef([]);
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  React.useEffect(() => stop, []);
  React.useEffect(() => { stop(); setAct(-1); }, [page, clef]);
  const def = CLEFS[clef];
  const pages = [
    { title:'Notes on the lines', steps:[0,2,4,6,8], words:def.lineWords,
      intro:'The 5 lines, from the bottom up. Remember them with:' },
    { title:'Notes in the spaces', steps:[1,3,5,7], words:def.spaceWords, tag:def.spaceTag,
      intro:'The 4 spaces between the lines, from the bottom up:' },
    { title:'Put them together', steps:[0,1,2,3,4,5,6,7,8], words:null,
      intro:'Line, space, line, space… going up, the letters just climb the alphabet.' },
    { title:'Middle C 🎹', steps: clef==='bass' ? [8,9,10] : [-2,-1,0], words:null,
      intro: clef==='bass' ? 'Keep climbing past the top line: A, B, then Middle C on its own little line.'
                           : 'Below the staff, Middle C gets its own little line. Then D, then E on the bottom line.' },
  ];
  const pg = pages[page], last = page === pages.length - 1;
  const hit = (i) => { stop(); setAct(i); tone(midiOf(def.steps[pg.steps[i]])); };
  const playAll = () => {
    stop();
    pg.steps.forEach((st,i) => timers.current.push(setTimeout(() => { setAct(i); tone(midiOf(def.steps[st])); }, i*520)));
    timers.current.push(setTimeout(() => setAct(-1), pg.steps.length*520 + 400));
  };
  const btn = (primary) => ({ flex:1, padding:13, borderRadius:14, cursor:'pointer', fontWeight:800, fontSize:'1rem',
    background: primary ? 'var(--accent)' : 'transparent', color: primary ? '#fff' : 'var(--txt)',
    border: primary ? 'none' : '1px solid var(--border)' });
  return e('div',{ style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:58, padding:16 } },
    e('div',{ style:{ width:'100%', maxWidth:520, background:'var(--bg2)', borderRadius:20, padding:'18px 16px 20px', border:'1px solid var(--border)', textAlign:'center', maxHeight:'94vh', overflowY:'auto', position:'relative' } },
      e('button',{ onClick:onClose, title:'Close', style:{ position:'absolute', top:10, right:12, background:'transparent', border:'none', cursor:'pointer', fontSize:'1.2rem', color:'var(--hint)' } }, '✕'),
      e('div',{style:{fontSize:'.72rem',color:'var(--hint)',letterSpacing:'.08em',fontWeight:800}}, '📖 LEARN THE NOTES'),
      clefs.length > 1 ? e('div',{style:{display:'flex',gap:6,maxWidth:220,margin:'10px auto 0'}},
        clefs.map(c => e('button',{ key:c, onClick:()=>setClef(c), style:{ flex:1, padding:'6px 0', borderRadius:10, cursor:'pointer', fontSize:'.76rem', fontWeight:800,
          border:'1px solid var(--border)', background: c===clef ? 'var(--accent)' : 'transparent', color: c===clef ? '#fff' : 'var(--txt)' } }, CLEFS[c].name+' clef'))) : null,
      e('div',{style:{fontSize:'1.3rem',fontWeight:900,margin:'8px 0 2px'}}, pg.title),
      e('div',{style:{fontSize:'.88rem',color:'var(--hint)',marginBottom:6,lineHeight:1.4}}, pg.intro),
      e(LessonStaff,{ clef, steps:pg.steps, active:act, onTap:hit }),
      pg.words ? e('div',{style:{marginTop:8}}, e(WordChips,{ words:pg.words, idx:act, onTap:hit })) : null,
      pg.tag ? e('div',{style:{fontSize:'.9rem',fontWeight:800,marginTop:8}}, pg.tag) : null,
      e('button',{ onClick:playAll, style:{ marginTop:12, padding:'9px 18px', borderRadius:20, cursor:'pointer', fontWeight:800, fontSize:'.88rem',
        border:'1px solid var(--accent)', background:'transparent', color:'var(--accent)' } }, '🔊 Hear them'),
      e('div',{style:{fontSize:'.75rem',color:'var(--hint)',marginTop:6}}, 'Tap any note to hear it.'),
      e('div',{style:{display:'flex',justifyContent:'center',gap:6,margin:'14px 0 12px'}},
        pages.map((_,i)=>e('div',{ key:i, style:{ width:8, height:8, borderRadius:4, background: i===page ? 'var(--accent)' : 'var(--border)' } }))),
      e('div',{style:{display:'flex',gap:8}},
        page > 0 ? e('button',{ onClick:()=>setPage(page-1), style:btn(false) }, '◀ Back') : null,
        e('button',{ onClick:()=> last ? onClose() : setPage(page+1), style:btn(true) }, last ? 'Let’s play! ▶' : 'Next ▶'))
    ));
}

/* ── Android back button ──
 * Android phones have a back button (or a back swipe). Without this, pressing it in the middle of a
 * sheet would close the whole app. Each sheet or popup registers how to close itself while it is
 * open; back closes the newest one, and with nothing open the app goes to the background the way
 * Android apps normally do. The listener comes from @capacitor/app, handed over by native/rc-bridge.mjs. */
const backStack = [];

/* Bottom sheets sit on the screen's bottom edge. Android 15 draws apps under the gesture bar / nav
 * buttons, and Capacitor reports that strip as --safe-area-inset-bottom (iOS never sets it, so the
 * iPhone layout is unchanged). */
const sheetBottom = px => `calc(${px}px + var(--safe-area-inset-bottom, 0px))`;
function useBackClose(close){
  const ref = React.useRef(close); ref.current = close;
  React.useEffect(() => {
    const f = () => ref.current && ref.current();
    backStack.push(f);
    return () => { const i = backStack.lastIndexOf(f); if (i >= 0) backStack.splice(i, 1); };
  }, []);
}
function onBackButton(capApp){
  if (backStack.length) backStack[backStack.length - 1]();
  else if (capApp.minimizeApp) capApp.minimizeApp();
  else if (capApp.exitApp) capApp.exitApp();
}
if (IS_ANDROID){
  const capApp = window.CapApp || (window.Capacitor.Plugins && window.Capacitor.Plugins.App);
  try { if (capApp) capApp.addListener('backButton', () => onBackButton(capApp)); } catch(_){}
}

/* ── Parental gate ──
 * Apple Kids-category rule (1.3): purchases and links out of the app need an adult check.
 * A spelled-out multiplication question, typed on a keypad — readable for grown-ups,
 * not guessable by tapping around. */
const NUM_WORDS = ['zero','one','two','three','four','five','six','seven','eight','nine'];
function ParentalGate({ onPass, onCancel }){
  useBackClose(onCancel);
  const [q] = React.useState(() => { const a = 3 + ((Math.random()*7)|0), b = 3 + ((Math.random()*7)|0); return { a, b }; });
  const [val, setVal] = React.useState('');
  const [bad, setBad] = React.useState(false);
  const submit = () => { if (+val === q.a*q.b) onPass(); else { setBad(true); setVal(''); } };
  const key = (k) => { setBad(false); setVal(v => k==='⌫' ? v.slice(0,-1) : (v.length<3 ? v+k : v)); };
  const kb = { padding:'14px 0', borderRadius:12, cursor:'pointer', fontWeight:800, fontSize:'1.15rem',
    border:'1px solid var(--border)', background:'var(--bg2)', color:'var(--txt)' };
  return e('div',{ onClick:ev=>{ ev.stopPropagation(); onCancel(); }, style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.65)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:70, padding:16 } },
    e('div',{ onClick:ev=>ev.stopPropagation(), style:{ width:'100%', maxWidth:340, background:'var(--bg2)', borderRadius:20, padding:'22px 18px', border:'1px solid var(--border)', textAlign:'center' } },
      e('div',{style:{fontSize:'1.15rem',fontWeight:900,marginBottom:4}},'Grown-ups only 🔐'),
      e('div',{style:{fontSize:'.9rem',color:'var(--hint)',marginBottom:12,lineHeight:1.45}},
        'To continue, answer: what is ', e('b',{style:{color:'var(--txt)'}}, NUM_WORDS[q.a]+' times '+NUM_WORDS[q.b]), '?'),
      e('div',{style:{fontSize:'1.7rem',fontWeight:900,minHeight:42,letterSpacing:'.08em',color: bad?'var(--bad)':'var(--txt)'}}, val || (bad ? 'Try again' : '·')),
      e('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,margin:'10px 0 12px'}},
        ['1','2','3','4','5','6','7','8','9','⌫','0','OK'].map(k => e('button',{ key:k,
          onClick:()=> k==='OK' ? submit() : key(k),
          style: k==='OK' ? { ...kb, background:'var(--accent)', color:'#fff', border:'none' } : kb }, k))),
      e('button',{ onClick:onCancel, style:{ width:'100%', padding:10, borderRadius:12, cursor:'pointer', fontWeight:700, background:'transparent', border:'none', color:'var(--hint)' } }, 'Cancel')
    )
  );
}

/* ── Upgrade sheet + grown-ups page (RevenueCat purchase + restore, behind the parental gate) ── */
const PRO_FEATURES = [
  ['🎼', 'Bass clef', 'The left hand on piano, plus cello, trombone and tuba.'],
  ['↕️', 'More notes', 'High and low notes that go past the staff.'],
  ['♯', 'Sharps & flats', 'The next step once the letters are easy.'],
  ['⏱', 'Timed & Lives games', 'Play them as often as you like.'],
];
const proFeatureList = () => e('div',{style:{display:'grid',gap:9,marginBottom:14}},
  PRO_FEATURES.map(([icon,name,why]) => e('div',{ key:name, style:{ display:'flex', gap:10, alignItems:'flex-start' } },
    e('div',{style:{width:24,textAlign:'center',fontSize:'1.1rem',fontWeight:900,color:'var(--accent)',lineHeight:1.3}}, icon),
    e('div',{style:{flex:1,fontSize:'.88rem',lineHeight:1.4}},
      e('b',null,name), e('span',{style:{color:'var(--hint)'}}, ' — ' + why)))));

function useStore(onDone){
  const [busy, setBusy] = React.useState('');   // '' | 'buy' | 'restore'
  const [msg, setMsg]   = React.useState('');
  const run = async (kind, fn, failMsg) => {
    if (busy) return;
    setBusy(kind); setMsg('');
    const r = await fn();
    setBusy('');
    if (r && r.ok) onDone();                     // entitlement flows in via IAP.subscribe
    else if (!(r && r.cancelled)) setMsg(failMsg);
  };
  return { busy, msg,
    buy:     () => run('buy',     () => IAP.purchase(), 'Purchase didn’t complete. Please try again.'),
    restore: () => run('restore', () => IAP.restore(),  'No previous purchase found.') };
}

/* Buy + restore. `guard(fn)` decides how an action starts: the upgrade sheet passes it through the
 * parental gate; the grown-ups page is itself behind the gate, so it runs it directly. */
function StoreButtons({ store, guard }){
  const { busy, msg } = store;
  const price = IS_NATIVE ? IAP.price : PRICE;  // native shows the store's localized price only
  // No store on the public web build (see IS_DEV) — point to the apps instead of showing a dead button.
  if (!(IS_NATIVE || IS_DEV)) return e('div',{style:{padding:'14px 16px',borderRadius:14,background:'var(--bg)',border:'1px solid var(--border)',fontSize:'.9rem',lineHeight:1.5,color:'var(--hint)'}},
    e('b',{style:{color:'var(--txt)'}},'Get it in the app.'),
    ' Note Garden Pro is a one-time purchase in the iPhone, iPad and Android app — it can’t be bought from the web version.');
  return e(React.Fragment, null,
    msg ? e('div',{style:{fontSize:'.85rem',color:'var(--bad)',marginBottom:12,fontWeight:600}}, msg) : null,
    e('button',{ onClick:()=>guard(store.buy), disabled:!!busy,
      style:{ width:'100%', padding:16, borderRadius:14, cursor:busy?'default':'pointer', opacity:busy&&busy!=='buy'?.6:1, fontWeight:800, fontSize:'1.05rem', background:'var(--accent)', border:'none', color:'#fff' } },
      busy==='buy' ? 'Unlocking…' : 'Unlock Pro' + (price ? ' — ' + price : '')),
    e('button',{ onClick:()=>guard(store.restore), disabled:!!busy,
      style:{ width:'100%', padding:11, marginTop:10, borderRadius:12, cursor:busy?'default':'pointer', fontWeight:700, background:'transparent', border:'1px solid var(--border)', color:'var(--txt)' } },
      busy==='restore' ? 'Restoring…' : 'Restore purchase'));
}

function UpgradeSheet({ onClose, onGrownUps }){
  const store = useStore(onClose), { busy } = store;
  useBackClose(() => busy || onClose());          // never close mid-purchase
  const [gate, setGate] = React.useState(null); // pending action awaiting the grown-up check
  return e('div',{ onClick:()=> busy || onClose(), style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.55)', display:'flex', alignItems:'flex-end', zIndex:50 } },
    e('div',{ onClick:ev=>ev.stopPropagation(), style:{ width:'100%', maxWidth:560, margin:'0 auto', background:'var(--bg2)', borderRadius:'20px 20px 0 0', padding:'22px 20px 30px', paddingBottom:sheetBottom(20), border:'1px solid var(--border)', maxHeight:'92vh', overflowY:'auto' } },
      e('div',{style:{width:42,height:5,borderRadius:3,background:'var(--border)',margin:'0 auto 16px'}}),
      e('div',{style:{fontSize:'1.25rem',fontWeight:800,marginBottom:12}},'Unlock Pro 🎉'),
      proFeatureList(),
      e('div',{style:{fontSize:'.88rem',color:'var(--hint)',marginBottom:14}}, 'One price, forever — no subscription.'),
      e(StoreButtons,{ store, guard:(fn)=>setGate(()=>fn) }),
      e('button',{ onClick:()=> busy || setGate(()=>onGrownUps), style:{ width:'100%', padding:'12px 8px 6px', marginTop:4, cursor:'pointer', fontWeight:700, fontSize:'.85rem', background:'transparent', border:'none', color:'var(--accent)' } }, 'Grown-ups: see your child’s progress'),
      e('button',{ onClick:()=> busy || onClose(), style:{ width:'100%', padding:10, borderRadius:12, cursor:'pointer', fontWeight:700, background:'transparent', border:'none', color:'var(--hint)' } }, 'Keep playing free')
    ),
    gate ? e(ParentalGate,{ onPass:()=>{ const go = gate; setGate(null); go(); }, onCancel:()=>setGate(null) }) : null
  );
}

/* Where a note sits, in few words, for the "worth practicing" line: "D (line 4)", "Middle C". */
function spotName(clef, step){
  const h = hintFor(clef, step), l = CLEFS[clef].steps[step].l;
  if (h.middleC) return 'Middle C';
  return l + (h.kind === 'off' ? (step < 0 ? ' (below the staff)' : ' (above the staff)') : ' (' + h.kind + ' ' + (h.idx+1) + ')');
}

/* ── For grown-ups ──
 * Progress, what Pro adds, and the rating link. ⛔ Only ever opened from a ParentalGate's onPass (a
 * test checks it): it sells, and it links out of the app, which the Kids category allows only there. */
/* Reminder switch + time, on the grown-ups page (so already past the parental gate). */
function ReminderRow({ remind, setRemind }){
  const [blocked, setBlocked] = React.useState(false);
  // switched on earlier, but notifications have since been turned off in the phone's settings?
  React.useEffect(() => { let here = true; if (remind.on) Reminder.allowed(false).then(ok => here && setBlocked(!ok)); return () => { here = false; }; }, []);
  const toggle = async () => {
    if (remind.on){ setBlocked(false); setRemind({ ...remind, on:false }); return; }
    const ok = await Reminder.allowed(true);
    setBlocked(!ok);
    if (ok) setRemind({ ...remind, on:true });
  };
  return e('div',null,
    e('div',{style:{display:'flex',alignItems:'center',gap:12}},
      e('div',{style:{flex:1,fontSize:'.9rem',lineHeight:1.4}}, remind.on ? 'Remind us at' : 'Remind us to practice'),
      remind.on ? e('input',{ type:'time', value:remind.time, 'aria-label':'Reminder time', onChange:ev => { if (ev.target.value) setRemind({ ...remind, time:ev.target.value.slice(0,5) }); },
        style:{ padding:'7px 8px', borderRadius:10, border:'1px solid var(--border)', background:'var(--bg)', color:'var(--txt)', fontSize:'1rem', fontFamily:'inherit' } }) : null,
      e('button',{ role:'switch', 'aria-checked':remind.on, 'aria-label':'Daily practice reminder', onClick:toggle,
        style:{ width:50, height:30, flex:'none', borderRadius:15, border:'none', cursor:'pointer', padding:3, background: remind.on ? 'var(--good)' : 'var(--border)', transition:'background .15s' } },
        e('span',{style:{ display:'block', width:24, height:24, borderRadius:12, background:'#fff', transform: remind.on ? 'translateX(20px)' : 'none', transition:'transform .15s' }}))),
    e('div',{style:{fontSize:'.78rem',color:'var(--hint)',marginTop:6,lineHeight:1.45}}, 'One notification a day, skipped if they’ve already played.'),
    blocked ? e('div',{style:{fontSize:'.82rem',color:'var(--bad)',fontWeight:600,marginTop:8,lineHeight:1.45}}, 'Notifications are off for Note Garden. Turn them on in this device’s Settings, then try again.') : null);
}

function GrownUpsSheet({ stats, isPro, remind, setRemind, onClose }){
  const store = useStore(() => {}), { busy } = store;   // stays open after buying: the page turns into Pro
  useBackClose(() => busy || onClose());
  const clefs = ['treble','bass'].filter(c => c === 'treble' || isPro);
  const steps = (c) => buildPool(isPro, c).map(q => q.step).sort((a,b) => a-b);
  const weak = clefs.flatMap(c => steps(c).filter(s => noteStatus(stats, c, s) === 'learning').map(s => spotName(c, s) + (isPro ? ', ' + c : '')));
  const known = (c) => knownNotes(stats, isPro, c);
  const ready = !isPro && known('treble') >= READY_AT;
  const head = (t) => e('div',{style:{fontSize:'.72rem',color:'var(--hint)',letterSpacing:'.06em',fontWeight:800,margin:'18px 0 8px'}}, t);
  const tile = (v,l) => e('div',{ key:l, style:{ flex:1, textAlign:'center' } },
    e('div',{style:{fontSize:'1.2rem',fontWeight:800}}, v), e('div',{style:{fontSize:'.68rem',color:'var(--hint)',marginTop:2}}, l));
  const LOOK = { known:{ background:'var(--good)', color:'#fff', border:'1px solid var(--good)' },
    learning:{ background:'transparent', color:'var(--txt)', border:'2px solid var(--accent)' },
    'new':{ background:'transparent', color:'var(--hint)', border:'1px dashed var(--border)' } };
  const SAY = { known:'knows it', learning:'still practicing', 'new':'not seen yet' };
  return e('div',{ onClick:()=> busy || onClose(), style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.55)', display:'flex', alignItems:'flex-end', zIndex:56 } },
    e('div',{ onClick:ev=>ev.stopPropagation(), style:{ width:'100%', maxWidth:560, margin:'0 auto', background:'var(--bg2)', borderRadius:'20px 20px 0 0', padding:'20px 20px 24px', paddingBottom:sheetBottom(20), border:'1px solid var(--border)', maxHeight:'92vh', overflowY:'auto' } },
      e('div',{style:{width:42,height:5,borderRadius:3,background:'var(--border)',margin:'0 auto 14px'}}),
      e('div',{style:{fontSize:'1.2rem',fontWeight:900}}, 'For grown-ups'),
      head('PROGRESS'),
      stats.seen ? e(React.Fragment, null,
        e('div',{style:{display:'flex',marginBottom:4}},
          tile(stats.right, 'notes read'), tile(Math.round(stats.right/stats.seen*100)+'%', 'right first time'),
          tile(stats.days, stats.days===1 ? 'day played' : 'days played'), tile(dayRun(stats, dayKey()), 'days in a row')),
        clefs.map(c => e('div',{ key:c, style:{ marginTop:14 } },
          e('div',{style:{fontSize:'.9rem',fontWeight:700,marginBottom:7}}, CLEFS[c].name + ' clef: knows ' + known(c) + ' of ' + steps(c).length + ' notes'),
          e('div',{style:{display:'flex',gap:4}}, steps(c).map(s => { const st = noteStatus(stats, c, s);
            return e('div',{ key:s, title:spotName(c,s)+': '+SAY[st], style:{ flex:1, maxWidth:34, height:30, display:'flex', alignItems:'center', justifyContent:'center',
              borderRadius:8, fontSize:'.85rem', fontWeight:800, boxSizing:'border-box', ...LOOK[st] } }, CLEFS[c].steps[s].l); })))),
        e('div',{style:{fontSize:'.75rem',color:'var(--hint)',marginTop:8,lineHeight:1.5}}, 'Lowest note to highest. Filled = knows it, outlined = still practicing, dashed = not seen yet.'),
        weak.length ? e('div',{style:{fontSize:'.88rem',marginTop:10,lineHeight:1.5}}, e('b',null,'Worth practicing: '), weak.slice(0,4).join('; ') + '.') : null
      ) : e('div',{style:{fontSize:'.9rem',color:'var(--hint)',lineHeight:1.5}}, 'Nothing yet. Progress shows up here once your child has played a few notes.'),
      e('div',{style:{fontSize:'.75rem',color:'var(--hint)',marginTop:10}}, 'Progress stays on this device.'),
      Reminder.plugin ? e(React.Fragment, null, head('DAILY REMINDER'), e(ReminderRow,{ remind, setRemind })) : null,
      isPro ? e('div',{style:{marginTop:18,padding:'12px 14px',borderRadius:14,background:'var(--bg)',border:'1px solid var(--border)',fontSize:'.9rem',fontWeight:700}}, 'Pro is unlocked. Thank you! 🎉')
        : e(React.Fragment, null,
            head('WHAT PRO ADDS'),
            ready ? e('div',{style:{fontSize:'.92rem',fontWeight:700,marginBottom:10,lineHeight:1.45}}, 'Your child knows most of the treble notes. The bass clef is a good next step.') : null,
            proFeatureList(),
            e('div',{style:{fontSize:'.85rem',color:'var(--hint)',marginBottom:14,lineHeight:1.5}}, 'Pay once and keep it. No subscription, no ads, no accounts.'),
            e(StoreButtons,{ store, guard:(fn)=>fn() })),
      RATE_URL ? e('button',{ onClick:()=>window.open(RATE_URL, '_blank'),
        style:{ width:'100%', padding:12, marginTop:10, borderRadius:12, cursor:'pointer', fontWeight:700, background:'transparent', border:'1px solid var(--border)', color:'var(--txt)' } }, 'Rate or review Note Garden') : null,
      e('button',{ onClick:()=> busy || onClose(), style:{ width:'100%', padding:12, marginTop:6, borderRadius:12, cursor:'pointer', fontWeight:700, background:'transparent', border:'none', color:'var(--hint)' } }, 'Close')
    ));
}

/* ── "Ready for the bass clef" ── shown once, when a free player knows most of the free notes: the moment Pro
 * is actually useful to them. Leads to the upgrade sheet, whose purchase is behind the parental gate. */
function ReadyModal({ known, total, onMore, onClose }){
  useBackClose(onClose);
  return e('div',{ style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:49, padding:20 } },
    e('div',{ style:{ width:'100%', maxWidth:400, background:'var(--bg2)', borderRadius:20, padding:'24px 20px 16px', border:'1px solid var(--border)', textAlign:'center' } },
      e('div',{style:{fontSize:'3rem',animation:'nq-badge .6s ease-out both'}}, '🌟'),
      e('div',{style:{fontSize:'1.3rem',fontWeight:900,margin:'4px 0 6px'}}, 'You know your treble notes!'),
      e('div',{style:{fontSize:'.95rem',color:'var(--hint)',lineHeight:1.5,marginBottom:16}}, 'You can read ' + known + ' of the ' + total + '. Next up is the bass clef, where the low notes live.'),
      e('button',{ onClick:onMore, style:{ width:'100%', padding:15, borderRadius:14, cursor:'pointer', fontWeight:800, fontSize:'1.05rem', background:'var(--accent)', border:'none', color:'#fff' } }, 'See the bass clef 🔒'),
      e('button',{ onClick:onClose, style:{ width:'100%', padding:12, marginTop:6, borderRadius:12, cursor:'pointer', fontWeight:700, background:'transparent', border:'none', color:'var(--hint)' } }, 'Keep playing')
    ));
}

/* ── Footer: grown-ups page + privacy & support links (all through the parental gate) ── */
function Footer({ onGrownUps }){
  const [url, setUrl] = React.useState(null);
  const [gate, setGate] = React.useState(false);
  const link = (label, href) => e('button',{ onClick:()=>setUrl(href),
    style:{ background:'transparent', border:'none', cursor:'pointer', color:'var(--hint)', fontSize:'.75rem', fontWeight:600, padding:'4px 6px' } }, label);
  return e('div',{style:{textAlign:'center',padding:'0 0 24px',fontSize:'.75rem',color:'var(--hint)'}},
    e('button',{ onClick:()=>setGate(true), style:{ display:'block', margin:'0 auto 10px', padding:'9px 16px', borderRadius:20, cursor:'pointer', fontSize:'.8rem', fontWeight:700,
      border:'1px solid var(--border)', background:'var(--bg2)', color:'var(--txt)' } }, 'For grown-ups: see progress'),
    link('Privacy', SITE + '/privacy.html'), '·', link('Support', SITE + '/support.html'),
    e('div',{style:{marginTop:2,opacity:.8}}, '© Highland Music LLC'),
    gate ? e(ParentalGate,{ onPass:()=>{ setGate(false); onGrownUps(); }, onCancel:()=>setGate(false) }) : null,
    url ? e(ParentalGate,{ onPass:()=>{ window.open(url, '_blank'); setUrl(null); }, onCancel:()=>setUrl(null) }) : null
  );
}

/* ── Results screen (shown when a timed/lives run ends) ── */
function Results({ card, reason, score, correct, answered, runBest, best, stickers, onAgain, freeRound, onUpgrade }){
  const acc = answered ? Math.round(correct/answered*100) : 0;
  const tile = (val,lbl) => e('div',{style:{textAlign:'center',flex:1}},
    e('div',{style:{fontSize:'1.4rem',fontWeight:800}}, val),
    e('div',{style:{fontSize:'.62rem',color:'var(--hint)',letterSpacing:'.05em',marginTop:2}}, lbl));
  return e('div',{ style:{...card, textAlign:'center'} },
    e('div',{style:{fontSize:'2.2rem'}}, '🎉'),
    e('div',{style:{fontSize:'1.3rem',fontWeight:900,margin:'2px 0 2px'}}, reason),
    e('div',{style:{fontSize:'.85rem',color:'var(--hint)',marginBottom:14,lineHeight:1.5}}, freeRound ? 'Great practicing! That was today’s free Timed round. You get another one tomorrow, or play any time with Pro.' : 'Great practicing!'),
    e('div',{style:{display:'flex',marginBottom:16}},
      tile('⭐ '+score,'SCORE'), tile(correct+'/'+answered,'CORRECT'),
      tile(acc+'%','ACCURACY'), tile('🔥 '+runBest,'BEST STREAK')),
    e('div',{style:{fontSize:'.7rem',color:'var(--hint)',letterSpacing:'.06em',marginBottom:8}}, 'STICKER SHELF'),
    e('div',{style:{display:'flex',justifyContent:'center',gap:10,marginBottom:18,flexWrap:'wrap'}},
      STICKERS.map(s => { const got = stickers.has(s.at);
        return e('div',{ key:s.at, title:s.label+' — streak '+s.at,
          style:{ display:'flex',flexDirection:'column',alignItems:'center',width:52,opacity:got?1:.32,
            filter:got?'none':'grayscale(1)' }},
          e('div',{style:{fontSize:'1.7rem'}}, got?s.emoji:'🔒'),
          e('div',{style:{fontSize:'.58rem',color:'var(--hint)',marginTop:2}}, s.at));
      })),
    e('button',{ onClick: freeRound ? onUpgrade : onAgain, style:{ width:'100%', padding:15, borderRadius:14, cursor:'pointer',
      fontWeight:800, fontSize:'1.05rem', background:'var(--accent)', border:'none', color:'#fff' } }, freeRound ? 'Play Timed again 🔒' : 'Play again ▶'),
    freeRound ? e('button',{ onClick:onAgain, style:{ width:'100%', padding:12, marginTop:6, borderRadius:12, cursor:'pointer',
      fontWeight:700, background:'transparent', border:'none', color:'var(--hint)' } }, 'Back to Endless') : null
  );
}

/* ── Instrument Workshop ──
 * A persistent crafting/collection loop layered on the game (free, kid retention hook).
 * Correct answers accumulate toward stages; every stage is a customization CHOICE that gets
 * baked into `cfg`. A finished instrument (full cfg) goes on the shelf; a fresh build begins. */
const MATERIALS = [
  { key:'wood',   name:'Wood',   body:'#C8843C', edge:'#8A5A24', accent:'#E0A868' },
  { key:'brass',  name:'Brass',  body:'#E3B23C', edge:'#9C7A18', accent:'#FFE08A' },
  { key:'cherry', name:'Cherry', body:'#E23B3B', edge:'#A11F1F', accent:'#FF7A7A' },
  { key:'sky',    name:'Sky',    body:'#3BA0E2', edge:'#1E6DA6', accent:'#8AD1FF' },
  { key:'mint',   name:'Mint',   body:'#2FBF9E', edge:'#1C7D68', accent:'#8FE9D6' },
  { key:'grape',  name:'Grape',  body:'#8E5BE0', edge:'#5C34A6', accent:'#C6A6F5' },
];
const WS_INSTRUMENTS = [
  { key:'guitar', name:'Guitar', emoji:'🎸' },
  { key:'violin', name:'Violin', emoji:'🎻' },
  { key:'banjo',  name:'Banjo',  emoji:'🪕' },
];
const UNFINISHED = { body:'#D9C7A3', edge:'#A38A5E', accent:'#EFE3C8' };   // raw body before it's painted
const STRING_COLORS = { silver:'#f4f4f4', gold:'#E3B23C', rainbow:['#FF5C5C','#FFC93C','#4ED17F','#5AA9FF'] };
const DECAL_EMOJI = { star:'⭐', bolt:'⚡', note:'🎵' };
const GUITAR_PATH = 'M80 150 C 52 150 44 178 52 196 C 38 206 36 236 54 258 C 66 272 94 272 106 258 C 124 236 122 206 108 196 C 116 178 108 150 80 150 Z';
const VIOLIN_PATH = 'M80 150 C 55 150 48 176 54 190 C 40 196 40 214 52 222 C 42 232 44 258 66 268 C 74 273 86 273 94 268 C 116 258 118 232 108 222 C 120 214 120 196 106 190 C 112 176 105 150 80 150 Z';
const HEART_PATH  = 'M80 214 C 74 206 62 208 62 218 C 62 226 74 232 80 238 C 86 232 98 226 98 218 C 98 208 86 206 80 214 Z';
const starPath = (cx,cy,ro,ri) => { let d=''; for (let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2?ri:ro; d+=(i?'L':'M')+(cx+r*Math.cos(a)).toFixed(1)+' '+(cy+r*Math.sin(a)).toFixed(1)+' '; } return d+'Z'; };

// Every stage is a choice; `cost` = correct answers to unlock; `pv` builds a preview cfg per option.
const BUILD_STAGES = [
  { key:'instrument', cost:5, title:'Pick your instrument', prompt:'Which one will you build?',
    options:[{v:'guitar',l:'Guitar'},{v:'violin',l:'Violin'},{v:'banjo',l:'Banjo'}],
    pv:(cfg,v)=>({ instrument:v, shape:'classic', color:'wood', hole:v==='violin'?'f':'round', strings:'silver' }) },
  { key:'shape', cost:4, title:'Choose a body shape', prompt:'Cut the body:',
    options:[{v:'classic',l:'Classic'},{v:'slim',l:'Slim'},{v:'wide',l:'Chunky'}],
    pv:(cfg,v)=>({ ...cfg, shape:v, color:cfg.color||'wood' }) },
  { key:'color', cost:4, title:'Paint it', prompt:'Pick a finish:',
    options:MATERIALS.map(m=>({v:m.key,l:m.name})), grid:3, pv:(cfg,v)=>({ ...cfg, color:v }) },
  { key:'hole', cost:5, title:'Cut the sound hole', prompt:'Choose a shape:',
    options:[{v:'round',l:'Round'},{v:'f',l:'f-holes'},{v:'star',l:'Star'},{v:'heart',l:'Heart'}], grid:4, pv:(cfg,v)=>({ ...cfg, hole:v }) },
  { key:'strings', cost:5, title:'String it up', prompt:'Pick your strings:',
    options:[{v:'silver',l:'Silver'},{v:'gold',l:'Gold'},{v:'rainbow',l:'Rainbow'}], pv:(cfg,v)=>({ ...cfg, strings:v }) },
  { key:'decal', cost:6, title:'Add a sticker', prompt:'Finish with a decal:',
    options:[{v:'none',l:'None'},{v:'star',l:'⭐'},{v:'bolt',l:'⚡'},{v:'note',l:'🎵'}], grid:4, pv:(cfg,v)=>({ ...cfg, decal:v }) },
];
const freshBuild = () => ({ step:0, prog:0, cfg:{} });
const matOf  = (k) => MATERIALS.find(m => m.key===k) || MATERIALS[0];
const instOf = (k) => WS_INSTRUMENTS.find(i => i.key===k) || WS_INSTRUMENTS[0];
const NECK_C = '#6B4A2A', NECK_E = '#4A3016', HEAD_C = '#7C4DFF';

/* Layered SVG instrument driven by an accumulating `cfg` (each key set by a workshop choice). */
function Instrument({ cfg, size }){
  const c = cfg || {}, kind = c.instrument || 'guitar', hasBody = !!c.shape;
  const m = c.color ? matOf(c.color) : UNFINISHED;
  const sx = c.shape==='slim' ? 0.82 : c.shape==='wide' ? 1.18 : 1;
  const w = size || 130, h = w * 300/160, p = [];
  if (hasBody){                                       // neck + headstock (body overlaps its base)
    p.push(e('rect',{ key:'hs', x:63, y:20, width:34, height:34, rx:6, fill:HEAD_C, stroke:'#5a2fd0', strokeWidth:2 }));
    [28,40].forEach((py,i)=>p.push(
      e('circle',{ key:'pl'+i, cx:58, cy:py, r:3.4, fill:'#eee' }),
      e('circle',{ key:'pr'+i, cx:102, cy:py, r:3.4, fill:'#eee' })));
    p.push(e('rect',{ key:'neck', x:70, y:44, width:20, height:112, fill:NECK_C, stroke:NECK_E, strokeWidth:2 }));
    for (let fy=64, i=0; fy<150; fy+=16, i++) p.push(e('line',{ key:'fr'+i, x1:70, y1:fy, x2:90, y2:fy, stroke:NECK_E, strokeWidth:1.5 }));
    // body (horizontally scaled for shape, about center x=80)
    const bodyKids = kind==='banjo'
      ? [ e('circle',{ key:'b',  cx:80, cy:222, r:54, fill:m.body, stroke:m.edge, strokeWidth:4 }),
          e('circle',{ key:'bh', cx:80, cy:222, r:40, fill:'#F4ECD8', stroke:m.edge, strokeWidth:2 }) ]
      : [ e('path',{ key:'b', d: kind==='violin'?VIOLIN_PATH:GUITAR_PATH, fill:m.body, stroke:m.edge, strokeWidth:3.5 }) ];
    p.push(e('g',{ key:'body', transform:`translate(80,0) scale(${sx},1) translate(-80,0)` }, bodyKids));
  } else if (c.instrument){                           // chosen but not yet shaped → dashed outline
    p.push(kind==='banjo'
      ? e('circle',{ key:'ph', cx:80, cy:222, r:54, fill:'none', stroke:'var(--border)', strokeWidth:3, strokeDasharray:'6 6' })
      : e('path',{ key:'ph', d: kind==='violin'?VIOLIN_PATH:GUITAR_PATH, fill:'none', stroke:'var(--border)', strokeWidth:3, strokeDasharray:'6 6' }));
  }
  if (c.hole && hasBody){                             // sound hole style (centered on x=80, scale-invariant)
    if (c.hole==='f') ['M64 206 q -5 6 0 12 q 5 6 0 12','M96 206 q -5 6 0 12 q 5 6 0 12'].forEach((d,i)=>
      p.push(e('path',{ key:'f'+i, d, fill:'none', stroke:m.edge, strokeWidth:3, strokeLinecap:'round' })));
    else if (c.hole==='star')  p.push(e('path',{ key:'h', d:starPath(80,221,15,6), fill:'#231a12', stroke:m.accent, strokeWidth:1.5 }));
    else if (c.hole==='heart') p.push(e('path',{ key:'h', d:HEART_PATH, fill:'#231a12', stroke:m.accent, strokeWidth:1.5 }));
    else p.push(e('circle',{ key:'h', cx:80, cy:221, r:14, fill:'#231a12' }), e('circle',{ key:'hr', cx:80, cy:221, r:14, fill:'none', stroke:m.accent, strokeWidth:2 }));
  }
  if (c.strings && hasBody){                          // strings + bridge
    p.push(e('rect',{ key:'br', x:66, y:248, width:28, height:6, rx:2, fill:NECK_E }));
    const col = STRING_COLORS[c.strings] || STRING_COLORS.silver;
    [72,77,83,88].forEach((x,i)=>p.push(e('line',{ key:'s'+i, x1:x, y1:30, x2:x, y2:248,
      stroke: Array.isArray(col)?col[i]:col, strokeWidth:1.3, opacity:0.95 })));
  }
  if (c.decal && c.decal!=='none' && hasBody)
    p.push(e('text',{ key:'dc', x:112, y:206, fontSize:20, textAnchor:'middle' }, DECAL_EMOJI[c.decal] || ''));
  return e('svg',{ viewBox:'0 0 160 300', width:w, height:h, style:{ display:'block', margin:'0 auto' } }, p);
}

/* A tappable instrument that strums (audio) and wiggles when played. */
function PlayableInstrument({ cfg, size }){
  const [buzz, setBuzz] = React.useState(0);
  const play = () => { playInstrument(cfg); track('instrument.played', { instrument: cfg && cfg.instrument }); setBuzz(b => b+1); };
  return e('div',{ onClick:play, title:'Tap to play', style:{ cursor:'pointer', display:'inline-block' } },
    e('div',{ key:buzz, style:{ animation: buzz ? 'nq-strum .5s ease-out' : 'none', transformOrigin:'50% 20%' } },
      e(Instrument,{ cfg, size })));
}

/* Full-screen modal: a per-stage customization choice, or the completion celebration. */
function WorkshopModal({ ws, build, onChoose, onClose }){
  // A build choice has to be made (there is no close button), so back does nothing there rather
  // than quitting the app; the "You built it!" card closes like any other.
  useBackClose(() => { if (ws.mode === 'done') onClose(); });
  const overlay = { position:'fixed', inset:0, background:'rgba(20,10,40,.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:60, padding:20 };
  const card = { width:'100%', maxWidth:430, background:'var(--bg2)', borderRadius:20, padding:'22px 20px', border:'1px solid var(--border)', textAlign:'center', maxHeight:'90vh', overflowY:'auto' };
  if (ws.mode==='done'){
    const it = instOf(ws.finished.cfg.instrument);
    return e('div',{style:overlay}, e('div',{style:card},
      e('div',{style:{fontSize:'1.2rem',fontWeight:900,marginBottom:8}}, 'You built a '+it.name+'! 🎉'),
      e(PlayableInstrument,{ cfg:ws.finished.cfg, size:150 }),
      e('div',{style:{color:'var(--hint)',fontSize:'.85rem',marginTop:8}},'🔊 Tap it to play! It’s on your shelf now — a new build starts as you keep going.'),
      e('button',{ onClick:onClose, style:{ width:'100%', marginTop:14, padding:14, borderRadius:14, cursor:'pointer', fontWeight:800, fontSize:'1rem', background:'var(--accent)', border:'none', color:'#fff' } }, 'Awesome!')
    ));
  }
  const stage = ws.stage, first = stage.key==='instrument', cols = stage.grid || stage.options.length;
  return e('div',{style:overlay}, e('div',{style:card},
    first ? e('div',{style:{fontSize:'1.6rem'}},'🔨') : null,
    e('div',{style:{fontSize:'1.2rem',fontWeight:900,margin:'2px 0'}}, first ? 'Workshop unlocked!' : stage.title),
    e('div',{style:{color:'var(--hint)',fontSize:'.9rem',marginBottom:14}}, stage.prompt),
    e('div',{style:{display:'grid',gridTemplateColumns:`repeat(${cols},1fr)`,gap:8}},
      stage.options.map(opt => e('button',{ key:opt.v, onClick:()=>onChoose(stage.key, opt.v),
        style:{ padding:'8px 4px', borderRadius:12, cursor:'pointer', background:'var(--bg)', border:'1px solid var(--border)', color:'var(--txt)', fontWeight:800, fontSize:'.74rem' } },
        e(Instrument,{ cfg:stage.pv(build.cfg, opt.v), size: cols>=4?52:64 }),
        e('div',{style:{marginTop:2}}, opt.l))))
  ));
}

/* Bottom sheet (header hammer) — current build progress + finished-instrument shelf. */
function WorkshopSheet({ build, shelf, onClose }){
  useBackClose(onClose);
  const stage = build.step < BUILD_STAGES.length ? BUILD_STAGES[build.step] : null;
  const started = build.cfg && build.cfg.instrument;
  return e('div',{ onClick:onClose, style:{ position:'fixed', inset:0, background:'rgba(20,10,40,.55)', display:'flex', alignItems:'flex-end', zIndex:55 } },
    e('div',{ onClick:ev=>ev.stopPropagation(), style:{ width:'100%', maxWidth:560, margin:'0 auto', background:'var(--bg2)', borderRadius:'20px 20px 0 0', padding:'20px 20px 28px', paddingBottom:sheetBottom(28), border:'1px solid var(--border)', maxHeight:'82vh', overflowY:'auto' } },
      e('div',{style:{width:42,height:5,borderRadius:3,background:'var(--border)',margin:'0 auto 14px'}}),
      e('div',{style:{fontSize:'1.15rem',fontWeight:900,marginBottom:12}},'Instrument Workshop 🔨'),
      started
        ? e('div',{style:{display:'flex',gap:14,alignItems:'center',marginBottom:18}},
            e(PlayableInstrument,{ cfg:build.cfg, size:90 }),
            e('div',{style:{flex:1,textAlign:'left'}},
              e('div',{style:{fontWeight:800,marginBottom:4}}, instOf(build.cfg.instrument).name+' — in progress'),
              stage ? e('div',{style:{fontSize:'.8rem',color:'var(--hint)',marginBottom:8}}, 'Next: '+stage.title) : null,
              stage ? e('div',{style:{height:10,borderRadius:6,background:'var(--bg)',border:'1px solid var(--border)',overflow:'hidden'}},
                e('div',{style:{height:'100%',width:Math.round(build.prog/stage.cost*100)+'%',background:'var(--accent)'}})) : null,
              stage ? e('div',{style:{fontSize:'.72rem',color:'var(--hint)',marginTop:4}}, build.prog+' / '+stage.cost+' correct to next part') : null))
        : e('div',{style:{fontSize:'.9rem',color:'var(--hint)',marginBottom:18}},'Answer notes correctly to start building — your first instrument unlocks at 5 right!'),
      e('div',{style:{fontSize:'.72rem',color:'var(--hint)',letterSpacing:'.06em',marginBottom:8}}, 'SHELF · '+shelf.length+(shelf.length?'  ·  🔊 tap to play':'')),
      shelf.length
        ? e('div',{style:{display:'flex',flexWrap:'wrap',gap:10}},
            shelf.map((it,i)=>e('div',{ key:i, style:{ width:70, textAlign:'center' } },
              e(PlayableInstrument,{ cfg:it.cfg, size:64 }),
              e('div',{style:{fontSize:'.62rem',color:'var(--hint)'}}, instOf(it.cfg.instrument).name))))
        : e('div',{style:{fontSize:'.85rem',color:'var(--hint)'}},'No finished instruments yet — keep playing!')
    ));
}

const LETTERS = ['C','D','E','F','G','A','B'];
const ACCIDENTALS = [['♮',0],['♯',1],['♭',-1]];
const accSym  = (a) => a===1 ? '♯' : a===-1 ? '♭' : '';
const noteName = (note, acc) => note.l + accSym(acc);
// which accidentals read naturally for a letter (skip E♯/B♯ = F/C and C♭/F♭ = B/E)
const canSharp = (l) => l!=='E' && l!=='B';
const canFlat  = (l) => l!=='C' && l!=='F';

function App(){
  const [pro, setPro]     = React.useState(() => IAP.isPro || localStorage.getItem('nq-pro') === '1');
  const [clefMode, setClefMode] = React.useState(() => localStorage.getItem('nq-clef') || 'treble');
  const [mode, setMode]   = React.useState(() => localStorage.getItem('nq-mode') || 'endless');
  const [accidentals, setAccidentals] = React.useState(() => localStorage.getItem('nq-acc') === '1');
  const [selAcc, setSelAcc] = React.useState(0);   // player's chosen accidental for the current answer
  const [theme, setTheme] = React.useState(() => localStorage.getItem('nq-theme') || 'light');
  const [best,  setBest]  = React.useState(() => +(localStorage.getItem('nq-best') || 0));
  const [stickers, setStickers] = React.useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('nq-stickers') || '[]')); } catch(_) { return new Set(); }
  });
  const [build, setBuild] = React.useState(() => { try { const b = JSON.parse(localStorage.getItem('nq-build')); return (b && b.cfg) ? b : freshBuild(); } catch(_) { return freshBuild(); } });
  const [shelf, setShelf] = React.useState(() => { try { const s = JSON.parse(localStorage.getItem('nq-shelf')); return Array.isArray(s) ? s.filter(x => x && x.cfg) : []; } catch(_) { return []; } });
  const [workshop, setWorkshop] = React.useState(null);   // active workshop modal, or null
  const [wsOpen, setWsOpen]     = React.useState(false);   // workshop sheet open
  const [score, setScore] = React.useState(0);
  const [streak,setStreak]= React.useState(0);
  const [answered,setAnswered] = React.useState(0);
  const [correct, setCorrect]  = React.useState(0);
  const [runBest, setRunBest]  = React.useState(0);
  const [timeLeft,setTimeLeft] = React.useState(MODES.timed.seconds);
  const [lives, setLives]      = React.useState(MODES.lives.lives);
  const [phase, setPhase]      = React.useState('play');   // 'play' | 'results'
  const [fb, setFb]       = React.useState(null);   // {ok, letter} correct-answer flash, or null
  // after a miss the game pauses on the note with its name + memory trick until the kid taps the
  // right letter: {tapped, tappedAcc, outOfLives}, or null
  const [review, setReview] = React.useState(null);
  const [learn, setLearn] = React.useState(() => localStorage.getItem('nq-intro') !== '1');   // first-launch lesson
  // missed notes come back a couple of questions later, so the kid gets to read them again right away
  const retry = React.useRef([]);
  const [reward, setReward] = React.useState(null); // milestone celebration, or null
  const [upg, setUpg]     = React.useState(false);
  const [grown, setGrown] = React.useState(false);   // grown-ups page — only ever set after the parental gate
  const [stats, setStats] = React.useState(() => readStats(localStorage.getItem('nq-stats')));
  const [trial, setTrial] = React.useState(false);   // playing today's free Timed round
  const [trialDay, setTrialDay] = React.useState(() => localStorage.getItem('nq-trial') || '');
  const [remind, setRemind] = React.useState(() => readReminder(localStorage.getItem('nq-remind')));
  const [ready, setReady] = React.useState(false);   // the "ready for the bass clef" card is up
  const [today, setToday] = React.useState(dayKey);  // refreshed when the app comes back to the screen
  const isPro = pro;
  const trialReady = !isPro && trialDay !== today;

  // clef, non-endless modes & accidentals are Pro features; free users are pinned to treble/endless/naturals,
  // apart from one Timed round a day (`trial`)
  const effClef = isPro ? clefMode : 'treble';
  const effMode = trial ? 'timed' : isPro ? mode : 'endless';
  const effAcc  = isPro && accidentals;
  const pool = React.useMemo(() => buildPool(isPro, effClef), [isPro, effClef]);
  // pick a {clef,step} and, when accidentals are on, sometimes attach a sensible sharp/flat
  const pick = React.useCallback(() => {
    const base = pool[(Math.random()*pool.length)|0];
    let acc = 0;
    if (effAcc){
      const L = CLEFS[base.clef].steps[base.step].l;
      const opts = []; if (canSharp(L)) opts.push(1); if (canFlat(L)) opts.push(-1);
      if (opts.length && Math.random() < 0.45) acc = opts[(Math.random()*opts.length)|0];
    }
    return { ...base, acc };
  }, [pool, effAcc]);
  const [q, setQ] = React.useState(() => { const p = buildPool(false,'treble'); return { ...p[(Math.random()*p.length)|0], acc:0 }; });

  // entitlement: hydrate from RevenueCat (or web fallback) and stay subscribed
  React.useEffect(()=>{ const off = IAP.subscribe(setPro); IAP.init(); return off; },[]);
  React.useEffect(()=>{ document.documentElement.dataset.theme = theme; localStorage.setItem('nq-theme',theme); },[theme]);
  React.useEffect(()=>{ localStorage.setItem('nq-clef',clefMode); },[clefMode]);
  React.useEffect(()=>{ localStorage.setItem('nq-mode',mode); },[mode]);
  React.useEffect(()=>{ localStorage.setItem('nq-acc', accidentals ? '1' : '0'); },[accidentals]);
  React.useEffect(()=>{ localStorage.setItem('nq-build', JSON.stringify(build)); },[build]);
  React.useEffect(()=>{ localStorage.setItem('nq-shelf', JSON.stringify(shelf)); },[shelf]);
  React.useEffect(()=>{ localStorage.setItem('nq-stats', JSON.stringify(stats)); },[stats]);
  React.useEffect(()=>{ localStorage.setItem('nq-remind', JSON.stringify(remind)); },[remind]);
  // rebook the reminders when the setting changes, the day's first note is read, or a new day starts
  React.useEffect(()=>{ Reminder.sync(remind, stats); },[remind, stats.last, today]);
  // phones keep apps open for days: notice a new day when the app is opened again
  React.useEffect(()=>{ const f = () => { if (!document.hidden) setToday(dayKey()); };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); },[]);
  // bought Pro during the free round: carry on in Timed as a normal Pro mode
  React.useEffect(()=>{ if (isPro && trial){ setMode('timed'); setTrial(false); } },[isPro, trial]);
  React.useEffect(()=>{ track('app.loaded'); },[]);
  // when the pool/accidentals change, serve a fresh question — without ending the run
  React.useEffect(()=>{ retry.current = []; setFb(null); setReview(null); setSelAcc(0); setQ(pick()); },[pick]);

  // next question: a missed note whose turn has come round again, else a random one
  const nextQ = () => {
    retry.current.forEach(r => { r.wait--; });
    const i = retry.current.findIndex(r => r.wait <= 0);
    if (i >= 0) return { ...retry.current.splice(i, 1)[0].q, again:true };
    return pick();
  };
  const closeLearn = () => { localStorage.setItem('nq-intro','1'); setLearn(false); };

  // start a fresh run for the current mode
  const startRun = React.useCallback(() => {
    setScore(0); setStreak(0); setAnswered(0); setCorrect(0); setRunBest(0);
    setTimeLeft(MODES.timed.seconds); setLives(MODES.lives.lives); retry.current = [];
    setFb(null); setReview(null); setReward(null); setSelAcc(0); setPhase('play'); setQ(pick());
  }, [pick]);

  // the free Timed round is used up once it has really been played: at the first answer, or if time runs out
  const spendTrial = () => { if (!trial) return; const d = dayKey(); localStorage.setItem('nq-trial', d); setTrialDay(d); };
  // mode buttons. A free player's Timed button starts the daily round; tapping it again mid-round does nothing.
  const pickMode = (m) => {
    if (isPro) setMode(m);
    else { if (m==='timed' && trial) return; setTrial(m==='timed'); }
    startRun();
  };

  // countdown for timed mode (paused while a miss is being reviewed — learning shouldn't cost time —
  // and while anything covers the game)
  const covered = !!(review || learn || upg || grown || workshop || wsOpen || ready);
  React.useEffect(()=>{
    if (phase!=='play' || effMode!=='timed' || covered) return;
    if (timeLeft<=0){ spendTrial(); setPhase('results'); track('run.ended',{mode:'timed'}); return; }
    const id = setTimeout(()=> setTimeLeft(t=>t-1), 1000);
    return ()=>clearTimeout(id);
  },[phase, effMode, timeLeft, covered]);

  const note = CLEFS[q.clef].steps[q.step];

  // once, between two notes of Endless, when a free player gets to know most of the free notes
  const readyDue = !isPro && answered > 0 && effMode==='endless' && !covered && !fb && !reward
    && knownNotes(stats, false, 'treble') >= READY_AT && localStorage.getItem('nq-ready') !== '1';
  React.useEffect(()=>{ if (readyDue){ localStorage.setItem('nq-ready','1'); setReady(true); } },[readyDue]);

  // days in a row, always one line so nothing moves when the first note of the day is read
  const run = dayRun(stats, today), played = stats.last === today;
  const runLine = !run ? 'Read a note to start your daily streak'
    : played ? (run === 1 ? 'Day 1 done! Come back tomorrow for day 2' : run + ' days in a row!')
    : run + (run === 1 ? ' day' : ' days') + ' in a row. Read a note to make it ' + (run + 1) + '!';

  // milestone celebration + sticker unlock
  const celebrate = (ns) => {
    let s = null;
    for (const st of STICKERS) if (ns >= st.at) s = st;
    const particles = Array.from({length:16}, (_,i)=>(
      { x:(Math.random()*100).toFixed(1), d:(Math.random()*0.35).toFixed(2), emoji:CONFETTI[i%CONFETTI.length] }));
    setReward({ sticker:s, streak:ns, particles });
    if (s && !stickers.has(s.at)){
      setStickers(prev => { const n = new Set(prev); n.add(s.at);
        localStorage.setItem('nq-stickers', JSON.stringify([...n])); return n; });
      track('sticker.earned', { at:s.at });
    }
    setTimeout(()=> setReward(null), 1400);
  };

  // workshop: each correct answer advances the current build; a reached stage opens a choice modal
  const advanceWorkshop = () => {
    if (build.step >= BUILD_STAGES.length) return;
    const stage = BUILD_STAGES[build.step];
    const prog = build.prog + 1;
    if (prog < stage.cost){ setBuild({ ...build, prog }); return; }
    setBuild({ ...build, prog:0 });                    // unlocked — wait for the player's choice
    setWorkshop({ mode:'choice', stage });
  };
  // apply a customization choice; last stage finishes the instrument onto the shelf
  const chooseOption = (key, val) => {
    const cfg = { ...build.cfg, [key]: val };
    if (build.step >= BUILD_STAGES.length - 1){
      const finished = { cfg };
      setShelf(s => [...s, finished]); setBuild(freshBuild());
      setWorkshop({ mode:'done', finished }); track('instrument.built', { instrument:cfg.instrument });
    } else {
      setBuild({ ...build, cfg, step: build.step + 1 });
      setWorkshop(null); track('workshop.choose', { key, val });
    }
  };

  const answer = (letter) => {
    if (fb || phase!=='play') return;     // ignore taps during flash / results
    if (review){                          // reviewing a miss: only the right letter moves on
      tone(midiOf(note) + q.acc);
      if (letter !== note.l) return;
      setReview(null);
      if (review.outOfLives){ setPhase('results'); track('run.ended',{mode:'lives'}); }
      else { setSelAcc(0); setQ(nextQ()); }
      return;
    }
    const ok = letter === note.l && selAcc === q.acc;   // letter and accidental must both match
    tone(midiOf(note) + q.acc);
    setAnswered(a => a+1);
    spendTrial(); setToday(dayKey());
    setStats(s => addResult(s, q.clef, q.step, ok, letter === note.l, dayKey()));
    if (ok){
      setFb({ ok, letter });
      const ns = streak + 1;
      setStreak(ns); setCorrect(c => c+1); setScore(s => s + 10 + streak*2);
      setRunBest(b => Math.max(b, ns));
      if (ns > best){ setBest(ns); localStorage.setItem('nq-best', ns); }
      if (ns % 5 === 0) celebrate(ns);
      advanceWorkshop();
      setTimeout(()=>{ setFb(null); setSelAcc(0); setQ(nextQ()); }, 520);
    } else {
      setStreak(0);
      track('note.missed', { note: noteName(note, q.acc) + note.o, clef: q.clef });
      let outOfLives = false;
      if (effMode==='lives'){ const nl = lives-1; setLives(nl); outOfLives = nl<=0; }
      // queue it to come back after two other notes (once — re-missing just resets its wait)
      const key = q.clef + q.step + ':' + q.acc;
      retry.current = retry.current.filter(r => r.key !== key);
      retry.current.push({ key, wait:3, q:{ clef:q.clef, step:q.step, acc:q.acc } });
      setReview({ tapped:letter, tappedAcc:selAcc, outOfLives });
      setSelAcc(q.acc);                   // show the right ♮/♯/♭ selected while reviewing
    }
  };

  const card = { background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:18, padding:16, marginBottom:14 };
  const stat = (icon,val,lbl,danger) => e('div',{style:{textAlign:'center',flex:1}},
    e('div',{style:{fontSize:'1.3rem',fontWeight:800,color:danger?'var(--bad)':'var(--txt)'}}, icon+' '+val),
    e('div',{style:{fontSize:'.66rem',color:'var(--hint)',letterSpacing:'.05em',marginTop:2}}, lbl));

  // contextual third stat depends on the active mode
  const thirdStat = effMode==='timed' ? stat('⏱', timeLeft, 'TIME', timeLeft<=10)
                  : effMode==='lives' ? stat('❤', lives, 'LIVES', lives<=1)
                  : stat('🏆', best, 'BEST');

  // pill selector helper — options may be Pro-gated (tapping when locked opens the paywall)
  const pill = (curr, opt, label, locked, onPick) => {
    const active = curr === opt && !locked;
    return e('button',{ key:opt,
      onClick:()=>{ if (locked){ setUpg(true); track('paywall.shown',{feature:label}); } else onPick(opt); },
      style:{ flex:1, padding:'8px 0', borderRadius:10, cursor:'pointer', fontSize:'.76rem', fontWeight:800,
        border:'1px solid var(--border)', background: active ? 'var(--accent)' : 'transparent',
        color: active ? '#fff' : (locked ? 'var(--hint)' : 'var(--txt)') } },
      label + (locked ? ' 🔒' : ''));
  };

  return e(React.Fragment, null,
    // One row down to 360px wide, the most common Android phone width (it used to wrap "Note Garden"
    // onto two lines there, and on a 375px iPhone SE): tight gaps, and the name never breaks.
    e('header',{style:{display:'flex',alignItems:'center',gap:6,padding:'16px 0 10px'}},
      e('div',{style:{fontSize:'clamp(1.05rem, 5.4vw, 1.25rem)',fontWeight:900,letterSpacing:'-.01em',whiteSpace:'nowrap'}},'Note Garden'),
      e('div',{style:{flex:1}}),
      isPro
        ? e('div',{ style:{ padding:'5px 10px', borderRadius:20, fontSize:'.72rem', fontWeight:800,
            background:'var(--accent)', color:'#fff' } }, 'Pro ✦')
        : e('button',{ onClick:()=>{ setUpg(true); track('paywall.shown',{feature:'header'}); },
            style:{ padding:'5px 10px', borderRadius:20, cursor:'pointer', fontSize:'.72rem', fontWeight:800,
              border:'1px solid var(--accent)', background:'transparent', color:'var(--accent)' } }, 'Unlock ✦'),
      e('button',{ onClick:()=>setLearn(true), title:'Learn the notes',
        style:{ padding:'5px 7px', borderRadius:20, cursor:'pointer', fontSize:'.85rem', border:'1px solid var(--border)', background:'transparent', color:'var(--txt)' } }, '📖'),
      e('button',{ onClick:()=>{ setWsOpen(true); track('workshop.opened'); }, title:'Instrument Workshop',
        style:{ padding:'5px 7px', borderRadius:20, cursor:'pointer', fontSize:'.85rem', border:'1px solid var(--border)', background:'transparent', color:'var(--txt)' } }, '🔨'),
      e('button',{ onClick:()=>setTheme(theme==='light'?'dark':'light'),
        style:{ padding:'5px 7px', borderRadius:20, cursor:'pointer', fontSize:'.85rem', border:'1px solid var(--border)', background:'transparent', color:'var(--txt)' } },
        theme==='light'?'☾':'☀')
    ),

    e('div',{style:{...card, display:'flex'}}, stat('⭐',score,'SCORE'), stat('🔥',streak,'STREAK'), thirdStat),

    e('div',{style:{textAlign:'center',fontSize:'.78rem',fontWeight:700,color: played ? 'var(--accent)' : 'var(--hint)',margin:'-4px 0 10px'}}, '📅 ' + runLine),

    phase==='results'
      ? e(Results,{ card,
          reason: effMode==='timed' ? "Time's up!" : 'Out of lives!',
          score, correct, answered, runBest, best, stickers,
          freeRound: trial, onUpgrade: ()=>setUpg(true),
          onAgain: trial ? ()=>pickMode('endless') : startRun })
      : e(React.Fragment, null,
          // mode selector — timed/lives are Pro, except one free Timed round a day
          e('div',{style:{display:'flex',gap:6,marginBottom:10}},
            Object.keys(MODES).map(m => { const daily = m==='timed' && !isPro && (trial || trialReady);
              return pill(effMode, m, (daily && !trial ? 'Try ' : '') + MODES[m].name + ' ' + MODES[m].icon,
                !isPro && MODES[m].pro && !daily, pickMode); })),
          // clef selector — bass/both are Pro
          e('div',{style:{display:'flex',gap:6,marginBottom:10}},
            ['treble','bass','both'].map(c => pill(effClef, c, CLEFS[c] ? CLEFS[c].name : 'Both',
              !isPro && c!=='treble', setClefMode))),
          // sharps & flats toggle — Pro content tier
          e('button',{ onClick:()=>{ if (!isPro){ setUpg(true); track('paywall.shown',{feature:'accidentals'}); } else setAccidentals(a=>!a); },
            style:{ width:'100%', padding:'9px 0', borderRadius:10, marginBottom:14, cursor:'pointer', fontSize:'.76rem', fontWeight:800,
              border:'1px solid var(--border)', background: effAcc ? 'var(--accent)' : 'transparent',
              color: effAcc ? '#fff' : (!isPro ? 'var(--hint)' : 'var(--txt)') } },
            'Sharps & Flats ♯♭' + (effAcc ? '  ✓' : '') + (!isPro ? '  🔒' : '')),

          e('div',{style:{...card, position:'relative', overflow:'hidden'}},
            e(Staff,{ clef:q.clef, step:q.step, acc:q.acc,
              color: review ? 'var(--good)' : null, label: review ? noteName(note, q.acc) : null }),
            review
              ? e(MissReview,{ clef:q.clef, step:q.step, note, acc:q.acc, tapped:review.tapped, tappedAcc:review.tappedAcc })
              : e('div',{style:{textAlign:'center',fontSize:'.85rem',color: q.again ? 'var(--accent)' : 'var(--hint)',marginTop:4,fontWeight: q.again ? 800 : 400}},
                  q.again ? 'This one again — you’ve got it! 💪' : 'What note is this?'),
            // correct flash (suppressed during a milestone celebration)
            (fb && !reward) ? e('div',{style:{ position:'absolute', inset:0, display:'flex', flexDirection:'column',
                alignItems:'center', justifyContent:'center', borderRadius:18, background:'rgba(34,197,94,.16)' }},
                e('div',{style:{fontSize:'2.4rem'}}, '✅')
              ) : null,
            // milestone reward burst: falling confetti + a popping sticker badge
            reward ? e('div',{style:{ position:'absolute', inset:0, pointerEvents:'none', borderRadius:18,
                background:'rgba(124,77,255,.10)' }},
                reward.particles.map((p,i)=>e('span',{ key:i, style:{ position:'absolute', left:p.x+'%', top:'-8px',
                  fontSize:'1.2rem', animation:`nq-fall 1.2s ${p.d}s ease-in forwards` } }, p.emoji)),
                reward.sticker ? e('div',{style:{ position:'absolute', inset:0, display:'flex', flexDirection:'column',
                    alignItems:'center', justifyContent:'center' }},
                    e('div',{style:{fontSize:'3rem', animation:'nq-badge .6s ease-out both'}}, reward.sticker.emoji),
                    e('div',{style:{fontWeight:900, fontSize:'1.05rem', color:'var(--accent)', animation:'nq-pop .5s ease-out both'}}, reward.sticker.label),
                    e('div',{style:{fontWeight:700, color:'var(--hint)', fontSize:'.85rem'}}, reward.streak+' streak!')
                  ) : null
              ) : null
          ),

          // accidental picker — set this to match the ♯/♭/♮ before tapping the letter
          effAcc ? e('div',{style:{display:'flex',gap:6,margin:'0 auto 8px',maxWidth:260}},
            ACCIDENTALS.map(([sym,val]) => e('button',{ key:val, onClick:()=>setSelAcc(val),
              style:{ flex:1, padding:'10px 0', borderRadius:12, cursor:'pointer', fontSize:'1.35rem', fontWeight:800,
                border:'1px solid '+(selAcc===val?'var(--accent)':'var(--border)'),
                background: selAcc===val?'var(--accent)':'var(--bg2)', color: selAcc===val?'#fff':'var(--txt)' } }, sym))
          ) : null,

          e('div',{style:{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:6,marginBottom:14}},
            LETTERS.map(L => { const right = review && L === note.l, missed = review && !right && L === review.tapped;
              return e('button',{ key:L, onClick:()=>answer(L),
              style:{ padding:'18px 0', borderRadius:14, cursor:'pointer', fontWeight:800, fontSize:'1.15rem',
                border:'1px solid '+(right ? 'var(--good)' : missed ? 'var(--bad)' : 'var(--border)'),
                background: right ? 'var(--good)' : 'var(--bg2)', color: right ? '#fff' : 'var(--txt)',
                opacity: review && !right ? .4 : 1, animation: right ? 'nq-glow 1.1s ease-in-out infinite' : 'none' } }, L); })
          ),

          !isPro ? e('button',{ onClick:()=>{ setUpg(true); track('paywall.shown',{feature:'Harder notes'}); },
            style:{ width:'100%', padding:'13px', borderRadius:14, cursor:'pointer', fontWeight:700,
              border:'1px dashed var(--accent)', background:'transparent', color:'var(--accent)', marginBottom:30 } },
            'Bass clef, game modes & more 🔒') : e('div',{style:{height:30}})
        ),

    e(Footer,{ onGrownUps:()=>setGrown(true) }),

    upg ? e(UpgradeSheet,{ onClose:()=>setUpg(false), onGrownUps:()=>{ setUpg(false); setGrown(true); } }) : null,
    ready ? e(ReadyModal,{ known:knownNotes(stats, false, 'treble'), total:buildPool(false,'treble').length, onMore:()=>{ setReady(false); setUpg(true); }, onClose:()=>setReady(false) }) : null,
    grown ? e(GrownUpsSheet,{ stats, isPro, remind, setRemind, onClose:()=>setGrown(false) }) : null,
    workshop ? e(WorkshopModal,{ ws:workshop, build, onChoose:chooseOption, onClose:()=>setWorkshop(null) }) : null,
    wsOpen ? e(WorkshopSheet,{ build, shelf, onClose:()=>setWsOpen(false) }) : null,
    learn ? e(LearnSheet,{ clefs: isPro ? ['treble','bass'] : ['treble'], startClef: effClef==='bass' ? 'bass' : 'treble', onClose:closeLearn }) : null
  );
}

/* Mount. Clears the boot placeholder (index.html) and fails into it rather than a blank page. */
try {
  const host = document.getElementById('root');
  const boot = document.getElementById('nq-boot');
  ReactDOM.createRoot(host).render(e(App));
  window.__nqMounted = true;
  if (boot && boot.remove) boot.remove();
} catch (err) {
  if (window.__nqBootFail) window.__nqBootFail(err);
  else throw err;
}
