// Lore, sprite pools, scene dressing, scoring and the no-synth rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { days } from './helpers.mjs';
import { LORE, validateEntry, assignLore, entryFor, TAG_BIOMES } from '../src/lore.js';
import { SPRITES } from '../src/gfx.js';
import { POOLS, BIOMES, dressingChecks, spritesFor } from '../src/dress.js';
import { SCENES } from '../src/scenes.js';
import { spriteBox } from '../src/gfx.js';
import { makeDay } from '../src/day.js';
import { newRun, openBottle, pick, giveUp, totalTime, roundTime, allSolved, isTimerRunning, PENALTY_MS } from '../src/run.js';
import { CUES, STINGERS } from '../src/music.js';

test('lore: 40+ entries, each with region tags, 5+ landmarks, a character and a hook', () => {
  assert.ok(LORE.entries.length >= 40, `${LORE.entries.length} entries`);
  for (const e of LORE.entries) assert.deepEqual(validateEntry(e), [], e.id);
  for (const t of LORE.tags) assert.deepEqual(validateEntry(LORE.generic[t]), [], `generic ${t}`);
});

test('lore: every landmark kind has a landmark sprite', () => {
  for (const k of LORE.kinds) assert.ok(SPRITES[`lm_${k}`], k);
});

test('lore: removing an entry falls back to the generic entry', () => {
  const day = makeDay('2027-02-02');
  const t = day.map.countries[day.treasure];
  const trimmed = { ...LORE, entries: LORE.entries.filter((e) => e.id !== t.loreId) };
  const copy = { ...t };
  const e = entryFor(copy, trimmed);
  assert.equal(e, LORE.generic[t.tag]);
  assert.ok(e.landmarks.length >= 5);
  // A whole day still builds with a thin lore bank.
  const thin = { ...LORE, entries: LORE.entries.slice(0, 3) };
  const d2 = makeDay('2027-02-03', { lore: thin, useCache: false });
  assert.equal(d2.bottles.length, 3);
});

test('arrival and reel read the treasure entry: captions match its landmarks', () => {
  for (const day of days(10)) {
    const ctx = SCENES.reel.prepare(day);
    const entry = entryFor(day.map.countries[day.treasure]);
    assert.equal(ctx.entry, entry);
    ctx.photos.forEach((p, i) => assert.equal(p.landmark.caption, entry.landmarks[i].caption));
  }
});

test('sprite pools: each biome has at least one asset in every pool', () => {
  for (const b of BIOMES) for (const pool of POOLS.filter((p) => p !== 'sky')) {
    assert.ok(spritesFor({ pools: [pool], biomes: [b] }).length > 0, `${b} ${pool}`);
  }
});

test('sprite pools: every region tag has region sprites, and the explorer has every pose', () => {
  for (const tag of LORE.tags) {
    assert.ok(Object.values(SPRITES).some((s) => (s.region || []).includes(tag)), tag);
    assert.ok(TAG_BIOMES[tag].length > 0);
  }
  const poses = new Set(Object.values(SPRITES).filter((s) => s.pool === 'explorer').map((s) => s.pose));
  for (const p of ['idle', 'walk', 'pickup', 'hold', 'reel', 'celebrate']) assert.ok(poses.has(p), p);
});

test('scene dressing: three layers, no tall empty band, nothing over a clear zone', () => {
  for (const day of days(15)) {
    const pk = SCENES.pickup.prepare(day);
    assert.deepEqual(dressingChecks(pk.props, { clear: pk.clear, fixed: pk.fixed }), [], `${day.dateKey} pickup`);
    for (const from of [0, 1, 2]) {
      const tr = SCENES.transition.prepare(day, { from });
      const all = [...tr.shared, ...tr.a.props];
      assert.deepEqual(dressingChecks(all, { clear: tr.clear, fixed: tr.fixed }), [], `${day.dateKey} transition A ${from}`);
      const allB = [...tr.shared, ...tr.b.props];
      assert.deepEqual(dressingChecks(allB, { clear: tr.clear, fixed: [...tr.fixed, ...tr.b.fixed] }), [], `${day.dateKey} transition B ${from}`);
    }
    const ar = SCENES.arrival.prepare(day);
    assert.deepEqual(dressingChecks(ar.props, { clear: ar.clear, fixed: ar.fixed }), [], `${day.dateKey} arrival`);
    const fl = SCENES.failure.prepare(day);
    assert.deepEqual(dressingChecks(fl.props, { clear: fl.clear, fixed: fl.fixed }), [], `${day.dateKey} failure`);
    for (const id of ['menu', 'rounds']) {
      const m = SCENES[id].prepare(day);
      assert.deepEqual(dressingChecks(m.frame.props, { clear: m.frame.clear, fixed: m.fixed }), [], `${day.dateKey} ${id}`);
    }
    const ti = SCENES.title.prepare(day);
    const boxes = ti.drifters.map((d) => ({ box: spriteBox(d.name, d.x0, d.y, d.scale), layer: d.layer }));
    assert.deepEqual(dressingChecks(boxes, { fixed: ti.fixed }), [], `${day.dateKey} title`);
  }
});

test('pickup: no prop on the pickup spot or the explorer path, and the same seed dresses the same', () => {
  const day = makeDay('2027-05-05');
  const a = SCENES.pickup.prepare(day), b = SCENES.pickup.prepare(day);
  assert.deepEqual(a.props.map((p) => [p.name, p.x, p.y]), b.props.map((p) => [p.name, p.x, p.y]));
  assert.ok(a.clear.some((c) => c.label === 'bottle') && a.clear.some((c) => c.label === 'explorer path'));
});

test('scoring: a wrong pick adds exactly 5 s and the timer keeps running', () => {
  const day = makeDay('2027-01-09');
  const run = newRun(day);
  openBottle(run, 0, 1000);
  const wrong = day.map.countries.find((c) => c.id !== day.bottles[0]).id;
  assert.equal(pick(run, wrong, 3000), 'wrong');
  assert.equal(roundTime(run.rounds[0], 3000), 2000 + PENALTY_MS);
  assert.ok(isTimerRunning(run));
  assert.equal(roundTime(run.rounds[0], 4000), 3000 + PENALTY_MS);
  assert.equal(pick(run, day.bottles[0], 4000), 'correct');
  assert.ok(!isTimerRunning(run), 'timer stops at the correct pick');
  // The transition never adds time.
  assert.equal(totalTime(run, 9000), 3000 + PENALTY_MS);
  openBottle(run, 1, 10000);
  pick(run, day.bottles[1], 12500);
  openBottle(run, 2, 20000);
  pick(run, day.bottles[2], 21000);
  const sum = run.rounds.reduce((s, r) => s + r.elapsed + r.penalty, 0);
  assert.equal(totalTime(run, 99999), sum);
  assert.equal(sum, 3000 + 2500 + 1000 + PENALTY_MS);
  assert.ok(allSolved(run));
});

test('give up: stops the timer, adds no penalty, and arrival can never start', () => {
  const day = makeDay('2027-01-10');
  const run = newRun(day);
  openBottle(run, 0, 0); pick(run, day.bottles[0], 1000);
  openBottle(run, 1, 2000);
  assert.ok(giveUp(run, 5000));
  assert.equal(run.rounds[1].penalty, 0);
  assert.equal(roundTime(run.rounds[1], 99999), 3000);
  openBottle(run, 2, 6000); pick(run, day.bottles[2], 7000);
  assert.equal(allSolved(run), false);
});

test('music: composed loops only, every cue and stinger is listed, no synth code anywhere', () => {
  for (const c of ['title', 'pickup', 'rounds', 'arrival', 'reel']) assert.ok(CUES[c], c);
  assert.equal(Object.keys(STINGERS).length, 5);
  const files = ['main.js', ...readdirSync('src').map((f) => `src/${f}`)].filter((f) => f.endsWith('.js'));
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!/createOscillator|OscillatorNode|createBufferSource\(\)[\s\S]{0,80}Math\.random/.test(src), `${f} has synth code`);
  }
});
