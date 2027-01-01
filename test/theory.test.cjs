/* Music-theory and freemium-gate tests.
 * These guard the one class of bug that would be most damaging for this app: a note drawn on the
 * staff that names the wrong letter. Piano teachers are the growth channel (CLAUDE.md) and they
 * would spot it instantly, so every pitch on both clefs is asserted against the real staff. */
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness.cjs');

const A = load();

/* ── Staff geometry ── */
test('step 0 sits on the bottom line and each step up is half a line space', () => {
  assert.strictEqual(A.yForStep(0), A.BOTTOM_Y);
  assert.strictEqual(A.yForStep(2) - A.yForStep(0), -A.LS);  // one whole line space up
  assert.strictEqual(A.yForStep(8), A.BOTTOM_Y - 4 * A.LS);  // top line = 4 spaces above bottom
});

test('ledger lines are flagged only outside the five staff lines', () => {
  for (let s = 0; s <= 8; s++) {
    assert.ok(!A.needsLedgerBelow(s) && !A.needsLedgerAbove(s), `step ${s} is on-staff`);
  }
  // step 9 / -1 are the spaces just outside the staff — still no ledger line needed.
  assert.ok(!A.needsLedgerBelow(-1) && !A.needsLedgerAbove(9));
  assert.ok(A.needsLedgerBelow(-2), 'middle C in treble needs a ledger line');
  assert.ok(A.needsLedgerAbove(10), 'A5 in treble needs a ledger line');
});

/* ── Pitch mapping: the full staff, both clefs ── */
const TREBLE = {
  '-2': 'C4', '-1': 'D4', 0: 'E4', 1: 'F4', 2: 'G4', 3: 'A4', 4: 'B4',
  5: 'C5', 6: 'D5', 7: 'E5', 8: 'F5', 9: 'G5', 10: 'A5',
};
const BASS = {
  '-2': 'E2', '-1': 'F2', 0: 'G2', 1: 'A2', 2: 'B2', 3: 'C3', 4: 'D3',
  5: 'E3', 6: 'F3', 7: 'G3', 8: 'A3', 9: 'B3', 10: 'C4',
};

for (const [clef, expected] of [['treble', TREBLE], ['bass', BASS]]) {
  test(`${clef} clef maps every step to the right pitch`, () => {
    const steps = A.CLEFS[clef].steps;
    for (const [step, name] of Object.entries(expected)) {
      const n = steps[step];
      assert.strictEqual(n.l + n.o, name, `${clef} step ${step} should be ${name}`);
    }
  });
}

test('the five treble lines are E4 G4 B4 D5 F5 and its spaces are F4 A4 C5 E5', () => {
  const s = A.CLEFS.treble.steps;
  assert.deepStrictEqual([0, 2, 4, 6, 8].map(i => s[i].l + s[i].o), ['E4', 'G4', 'B4', 'D5', 'F5']);
  assert.deepStrictEqual([1, 3, 5, 7].map(i => s[i].l + s[i].o), ['F4', 'A4', 'C5', 'E5']);
});

test('the five bass lines are G2 B2 D3 F3 A3 and its spaces are A2 C3 E3 G3', () => {
  const s = A.CLEFS.bass.steps;
  assert.deepStrictEqual([0, 2, 4, 6, 8].map(i => s[i].l + s[i].o), ['G2', 'B2', 'D3', 'F3', 'A3']);
  assert.deepStrictEqual([1, 3, 5, 7].map(i => s[i].l + s[i].o), ['A2', 'C3', 'E3', 'G3']);
});

test('middle C is one ledger below the treble staff and one ledger above the bass staff', () => {
  const t = A.CLEFS.treble.steps[-2], b = A.CLEFS.bass.steps[10];
  assert.strictEqual(t.l + t.o, 'C4');
  assert.strictEqual(b.l + b.o, 'C4');
  assert.strictEqual(A.midiOf(t), A.midiOf(b), 'both must be the same pitch');
  assert.strictEqual(A.midiOf(t), 60, 'middle C is MIDI 60');
});

test('midiOf matches the MIDI standard', () => {
  assert.strictEqual(A.midiOf({ l: 'A', o: 4 }), 69);   // A440
  assert.strictEqual(A.midiOf({ l: 'C', o: 0 }), 12);
  // Pitch must rise monotonically with step on both clefs.
  for (const clef of ['treble', 'bass']) {
    const s = A.CLEFS[clef].steps;
    for (let i = -1; i <= 10; i++) {
      assert.ok(A.midiOf(s[i]) > A.midiOf(s[i - 1]), `${clef}: step ${i} must be higher than ${i - 1}`);
    }
  }
});

test('buildSteps wraps letters and bumps the octave at C', () => {
  const m = A.buildSteps('E', 4, -4, 12);
  assert.strictEqual(m[5].l, 'C');
  assert.strictEqual(m[5].o, 5, 'the octave number increments at C, not at A');
  assert.strictEqual(m[4].o, 4);
});

/* ── Freemium gate ── */
test('free play is the treble staff plus Middle C and D, the first notes piano beginners learn', () => {
  const pool = A.buildPool(false, 'treble');
  assert.ok(pool.length > 0);
  assert.ok(pool.every(q => q.clef === 'treble'), 'free play is treble only');
  const names = pool.map(q => { const n = A.CLEFS.treble.steps[q.step]; return n.l + n.o; });
  assert.deepStrictEqual(names, ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5']);
});

test('Pro adds the notes above the treble staff and the whole bass clef', () => {
  const free = A.buildPool(false, 'treble');
  const pro = A.buildPool(true, 'treble');
  assert.ok(pro.length > free.length, 'Pro must offer strictly more notes');
  assert.ok(free.every(f => pro.some(q => q.step === f.step)), 'Pro keeps every free note');
  for (const s of [9, 10]) {
    assert.ok(pro.some(q => q.step === s), `Pro includes step ${s}`);
    assert.ok(!free.some(q => q.step === s), `free must not include step ${s}`);
  }
});

test('clef mode "both" mixes treble and bass; single modes stay pure', () => {
  const both = A.buildPool(true, 'both');
  assert.ok(both.some(q => q.clef === 'treble') && both.some(q => q.clef === 'bass'));
  assert.ok(A.buildPool(true, 'bass').every(q => q.clef === 'bass'));
});

test('every question in every pool resolves to a real note', () => {
  for (const isPro of [false, true]) {
    for (const mode of ['treble', 'bass', 'both']) {
      for (const q of A.buildPool(isPro, mode)) {
        const n = A.CLEFS[q.clef].steps[q.step];
        assert.ok(n && A.LETTERS.includes(n.l) && Number.isInteger(n.o),
          `pool(${isPro},${mode}) step ${q.step} must map to a note`);
      }
    }
  }
});

test('pools contain no duplicate questions', () => {
  for (const mode of ['treble', 'bass', 'both']) {
    const pool = A.buildPool(true, mode);
    const keys = pool.map(q => q.clef + ':' + q.step);
    assert.strictEqual(new Set(keys).size, keys.length, `${mode} pool has duplicates`);
  }
});

/* ── Game modes ── */
test('endless is free and the other modes are gated', () => {
  assert.strictEqual(A.MODES.endless.pro, false);
  assert.strictEqual(A.MODES.timed.pro, true);
  assert.strictEqual(A.MODES.lives.pro, true);
  assert.strictEqual(A.MODES.timed.seconds, 60);
  assert.ok(A.MODES.lives.lives >= 1);
});

/* ── Accidentals ── */
test('accidental symbols and enharmonic limits are musically correct', () => {
  assert.strictEqual(A.accSym(1), '♯');
  assert.strictEqual(A.accSym(-1), '♭');
  assert.strictEqual(A.accSym(0), '');
  assert.strictEqual(A.noteName({ l: 'F' }, 1), 'F♯');
  assert.strictEqual(A.noteName({ l: 'B' }, 0), 'B');
  // E♯/B♯ and C♭/F♭ are avoided — they'd be spelled as F/C and B/E.
  assert.ok(!A.canSharp('E') && !A.canSharp('B'));
  assert.ok(!A.canFlat('C') && !A.canFlat('F'));
  for (const l of ['C', 'D', 'F', 'G', 'A']) assert.ok(A.canSharp(l), `${l}# is valid`);
  for (const l of ['D', 'E', 'G', 'A', 'B']) assert.ok(A.canFlat(l), `${l}b is valid`);
});

test('there are seven letter buttons, one per diatonic letter', () => {
  assert.strictEqual(A.LETTERS.length, 7);
  assert.deepStrictEqual([...A.LETTERS].sort(), [...A.SEQ].sort());
  assert.ok(A.LETTERS.every(l => l in A.PC), 'every letter has a pitch class');
});

/* ── Store-facing constants ── */
test('the support/privacy site is the live HTTPS Highland Music domain', () => {
  assert.strictEqual(A.SITE, 'https://highlandmusicapps.com');
  assert.ok(A.SITE.startsWith('https://'), 'App Review requires working HTTPS links');
});

test('the PRICE fallback is a plain formatted price', () => {
  assert.match(A.PRICE, /^\$\d+\.\d{2}$/);
});

test('there are stickers to award', () => {
  assert.ok(Array.isArray(A.STICKERS) && A.STICKERS.length > 0);
});

/* ── Learning aids: the memory sentences and the hint shown after a miss ── */
for (const clef of ['treble', 'bass']) {
  test(`${clef} memory sentences spell the real line and space notes`, () => {
    const d = A.CLEFS[clef];
    assert.deepStrictEqual(d.lineWords.map(w => w[0]), [0, 2, 4, 6, 8].map(s => d.steps[s].l));
    assert.deepStrictEqual(d.spaceWords.map(w => w[0]), [1, 3, 5, 7].map(s => d.steps[s].l));
  });

  test(`${clef} hint points at the word whose first letter is the note, for every staff note`, () => {
    for (let s = 0; s <= 8; s++) {
      const h = A.hintFor(clef, s);
      assert.strictEqual(h.kind, s % 2 ? 'space' : 'line');
      assert.strictEqual(h.words[h.idx][0], A.CLEFS[clef].steps[s].l, `${clef} step ${s}`);
    }
  });

  test(`${clef} ledger-note hints count letter by letter from the staff and end on the note`, () => {
    for (const s of [-2, -1, 9, 10]) {
      const h = A.hintFor(clef, s);
      assert.strictEqual(h.kind, 'off');
      assert.strictEqual(h.path[h.idx], A.CLEFS[clef].steps[s].l);
      assert.strictEqual(h.path[0], A.CLEFS[clef].steps[s < 0 ? 0 : 8].l, 'starts on the edge line');
      assert.strictEqual(h.path.length, Math.abs(s - (s < 0 ? 0 : 8)) + 1);
    }
  });
}

test('the treble spaces spell FACE and Every Good Boy Does Fine is the treble lines', () => {
  assert.strictEqual(A.CLEFS.treble.spaceWords.join(''), 'FACE');
  assert.strictEqual(A.CLEFS.treble.lineWords.join(' '), 'Every Good Boy Does Fine');
});

test('middle C hints say so, on both clefs; other ledger notes do not', () => {
  assert.deepStrictEqual(A.hintFor('treble', -2).path, ['E', 'D', 'C']);
  assert.deepStrictEqual(A.hintFor('bass', 10).path, ['A', 'B', 'C']);
  assert.ok(A.hintFor('treble', -2).middleC);
  assert.ok(A.hintFor('bass', 10).middleC);
  assert.ok(!A.hintFor('treble', 10).middleC);
  assert.ok(!A.hintFor('bass', -2).middleC);
});

/* ── Progress shown on the grown-ups page ── */
test('a note counts as known after 4+ tries with 80% of the recent ones right', () => {
  const play = (marks) => [...marks].reduce((s, m) => A.addResult(s, 'treble', 0, m === '1', m === '1', '2027-01-01'), A.freshStats());
  assert.strictEqual(A.noteStatus(A.freshStats(), 'treble', 0), 'new');
  assert.strictEqual(A.noteStatus(play('111'), 'treble', 0), 'learning', 'three tries is too few to say');
  assert.strictEqual(A.noteStatus(play('1111'), 'treble', 0), 'known');
  assert.strictEqual(A.noteStatus(play('1101'), 'treble', 0), 'learning');
  // Early mistakes stop counting against a kid once they get it: only the last 10 tries matter.
  assert.strictEqual(A.noteStatus(play('0000000' + '1111111111'), 'treble', 0), 'known');
  assert.strictEqual(A.noteStatus(play('1111'), 'bass', 0), 'new', 'the clefs are tracked separately');
});

test('progress totals: a wrong sharp or flat is a miss, but the letter was still read', () => {
  let s = A.addResult(A.freshStats(), 'treble', 2, false, true, '2027-01-01');
  s = A.addResult(s, 'treble', 2, true, true, '2027-01-01');
  s = A.addResult(s, 'treble', 2, true, true, '2027-01-02');
  assert.deepStrictEqual([s.seen, s.right, s.days], [3, 2, 2]);
  assert.strictEqual(s.notes['treble:2'], '111');
});

test('missing or damaged saved progress starts fresh instead of crashing', () => {
  for (const raw of [null, '', 'nope', '5', 'null', '{"notes":3}']) {
    assert.deepStrictEqual(A.readStats(raw), A.freshStats(), String(raw));
  }
});

test('the free Timed round resets on the local calendar day', () => {
  assert.strictEqual(A.dayKey(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  assert.strictEqual(A.dayKey(new Date(2027, 0, 6, 0, 1)), '2027-01-06');
});

/* ── Days in a row ── */
const playDays = (...days) => days.reduce((s, d) => A.addResult(s, 'treble', 0, true, true, d), A.freshStats());

test('days in a row: counts once a day, and is still alive the day after', () => {
  const s = playDays('2027-01-01', '2027-01-01', '2027-01-02', '2027-01-03');
  assert.strictEqual(s.run, 3);
  assert.strictEqual(A.dayRun(s, '2027-01-03'), 3);
  assert.strictEqual(A.dayRun(s, '2027-01-04'), 3, 'not lost before the kid has had a chance to play');
  assert.strictEqual(A.dayRun(A.freshStats(), '2027-01-04'), 0);
});

test('days in a row: one missed day a week is forgiven, a second one or two together are not', () => {
  const s = playDays('2027-01-01', '2027-01-02', '2027-01-04');          // missed the 3rd
  assert.strictEqual(s.run, 3);
  assert.strictEqual(s.missed, '2027-01-03');
  assert.strictEqual(A.dayRun(s, '2027-01-06'), 0, 'missing the 5th too is too soon');
  assert.strictEqual(playDays('2027-01-01', '2027-01-02', '2027-01-04', '2027-01-06').run, 1);
  assert.strictEqual(playDays('2027-01-01', '2027-01-02', '2027-01-05').run, 1, 'two days together');
  const week = ['04', '05', '06', '07', '08', '09', '11'].map(d => '2027-01-' + d);   // misses the 10th, a week on
  assert.strictEqual(playDays('2027-01-01', '2027-01-02', ...week).run, 9);
});

test('days in a row survive month and year ends and a clock that goes back', () => {
  assert.strictEqual(playDays('2026-12-31', '2027-01-01').run, 2);
  assert.strictEqual(playDays('2028-02-28', '2028-02-29', '2028-03-01').run, 3);
  assert.strictEqual(playDays('2027-01-02', '2027-01-01').run, 1);
});

test('progress saved before days-in-a-row existed still loads', () => {
  const old = A.readStats('{"seen":5,"right":4,"days":2,"last":"2027-01-01","notes":{"treble:0":"1"}}');
  assert.strictEqual(A.dayRun(old, '2027-01-01'), 0);
  assert.strictEqual(A.addResult(old, 'treble', 0, true, true, '2027-01-01').run, 1);
});

/* ── Daily reminder ── */
test('reminders are off until turned on, and a damaged setting falls back to off', () => {
  for (const raw of [null, '', '{}', '{"on":true}', '{"on":true,"time":"25:00"}']) {
    assert.deepStrictEqual(A.readReminder(raw), { on: false, time: '17:00' }, String(raw));
  }
  assert.deepStrictEqual(A.readReminder('{"on":true,"time":"07:30"}'), { on: true, time: '07:30' });
});

test('reminder times: two weeks of them, skipping today once played or past', () => {
  const at = (h) => new Date(2027, 0, 30, h, 0);
  const first = (played, h) => A.dayKey(A.Reminder.times('17:00', played, at(h))[0]);
  assert.strictEqual(first(false, 9), '2027-01-30');
  assert.strictEqual(first(true, 9), '2027-01-31');
  assert.strictEqual(first(false, 18), '2027-01-31');
  const all = A.Reminder.times('17:00', true, at(9));
  assert.strictEqual(all.length, 14);
  assert.strictEqual(new Set(all.map(d => A.dayKey(d))).size, 14, 'never two on one day');
  assert.ok(all.every(d => d.getHours() === 17 && d.getMinutes() === 0));
});

test('reminder booking: cancels first, asks for inexact alarms, and books nothing when off or not allowed', async () => {
  const run = async (cfg, display) => {
    const calls = [];
    const LocalNotifications = { cancel: async () => calls.push('cancel'), checkPermissions: async () => ({ display }),
      requestPermissions: async () => { calls.push('ASKED'); return { display }; },
      schedule: async (o) => { calls.push('schedule'); calls.booked = o.notifications; } };
    const B = load({ LocalNotifications });
    await B.Reminder.sync(cfg, B.freshStats());
    return calls;
  };
  assert.deepStrictEqual([...await run({ on: false, time: '17:00' }, 'granted')], ['cancel']);
  assert.deepStrictEqual([...await run({ on: true, time: '17:00' }, 'denied')], ['cancel'], 'never asks by itself');
  const ok = await run({ on: true, time: '17:00' }, 'granted');
  assert.deepStrictEqual([...ok], ['cancel', 'schedule']);
  assert.ok(ok.booked.every(n => n.isExactNotification === false),
    'exact reminders would open an Android settings screen');
  assert.strictEqual(new Set(ok.booked.map(n => n.id)).size, 14);
  // These reach children: practice only, never a sales message.
  for (const n of ok.booked) assert.doesNotMatch(n.title + n.body, /pro\b|unlock|buy|\$|clef/i);
});
