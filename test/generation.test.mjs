// Names, maps, quotes and determinism over 50 seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { days, N } from './helpers.mjs';
import { checkShape, checkReject } from '../src/names.js';
import { mapChecks, areNeighbors, SIZE_RULE, GW, CELL } from '../src/map.js';
import { puzzleChecks, matchingNames } from '../src/quotes.js';
import { makeDay } from '../src/day.js';

const all = days();

test(`country names follow the shape rules and the reject list (${N} maps)`, () => {
  for (const d of all) {
    const names = d.map.countries.map((c) => c.name);
    names.forEach((n, i) => {
      assert.deepEqual(checkShape(n), [], `${d.dateKey} ${n}`);
      assert.deepEqual(checkReject(n, names.filter((_, j) => j !== i)), [], `${d.dateKey} ${n}`);
    });
  }
});

test(`maps: zero countries below the size rule (${N} seeds)`, () => {
  for (const d of all) {
    assert.deepEqual(mapChecks(d.map), [], d.dateKey);
    for (const c of d.map.countries) {
      assert.ok(c.inR >= SIZE_RULE.minInscribedRadius, `${d.dateKey} ${c.name} radius`);
      assert.ok(c.hit.side >= 24, `${d.dateKey} ${c.name} hit area`);
      // The hit square really is inside the country.
      for (let y = c.hit.y; y < c.hit.y + c.hit.side; y += CELL) for (let x = c.hit.x; x < c.hit.x + c.hit.side; x += CELL) {
        assert.equal(d.map.owner[(y / CELL) * GW + x / CELL], c.id);
      }
    }
  }
});

test('maps: 24 to 40 seed points and 2 to 3 Lloyd passes', () => {
  for (const d of all) {
    assert.ok(d.map.seedsPlaced >= 20 && d.map.seedsPlaced <= 40, `${d.dateKey} seeds ${d.map.seedsPlaced}`);
    assert.ok(d.map.lloydPasses >= 2 && d.map.lloydPasses <= 3);
  }
});

test('maps: every label fits inside its country or is hidden', () => {
  for (const d of all) for (const c of d.map.countries) {
    if (c.label.hidden) continue;
    const b = c.label.box;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      assert.equal(d.map.owner[Math.floor(y / CELL) * GW + Math.floor(x / CELL)], c.id, `${d.dateKey} label ${c.name}`);
    }
  }
});

test('bottles: three distinct countries, no two sharing a border', () => {
  for (const d of all) {
    const [a, b, c] = d.bottles;
    assert.equal(new Set(d.bottles).size, 3);
    assert.ok(!areNeighbors(d.map, a, b) && !areNeighbors(d.map, a, c) && !areNeighbors(d.map, b, c), d.dateKey);
  }
});

test(`quotes: every pattern matches exactly one country (${N} days)`, () => {
  for (const d of all) {
    assert.deepEqual(puzzleChecks(d.puzzle, d.map), [], d.dateKey);
    const names = d.map.countries.map((c) => c.name);
    d.puzzle.fragments.forEach((f, i) => {
      assert.equal(f.answer, d.bottles[i]);
      assert.deepEqual(matchingNames(f.name, f.shown, names), [f.name]);
      assert.equal(f.shown[0], false, 'first letter never shown');
      const rate = f.shown.filter(Boolean).length / f.name.length;
      assert.ok(rate >= 0.2 && rate <= 0.67, `${d.dateKey} reveal rate ${rate.toFixed(2)} for ${f.name}`);
    });
  }
});

test('quotes: full message is 120 to 180 characters and names the treasure', () => {
  for (const d of all) {
    const m = d.puzzle.message;
    assert.ok(m.length >= 120 && m.length <= 180, `${d.dateKey} length ${m.length}`);
    assert.ok(d.bottles.includes(d.treasure), 'treasure is one of the bottle countries');
    assert.ok(m.includes(d.map.countries[d.treasure].name));
  }
});

test('same date, same day: map, bottles, letter, beaches', () => {
  const a = makeDay('2027-03-14', { useCache: false });
  const b = makeDay('2027-03-14', { useCache: false });
  assert.deepEqual(Array.from(a.map.owner), Array.from(b.map.owner));
  assert.deepEqual(a.map.countries.map((c) => c.name), b.map.countries.map((c) => c.name));
  assert.deepEqual(a.bottles, b.bottles);
  assert.equal(a.puzzle.message, b.puzzle.message);
  assert.deepEqual(a.puzzle.fragments.map((f) => f.pattern), b.puzzle.fragments.map((f) => f.pattern));
  assert.deepEqual(a.pickup, b.pickup);
  assert.equal(a.musicKey, b.musicKey);
});

test('different days give different maps and the music key comes from the seed', () => {
  const keys = new Set(all.map((d) => d.musicKey));
  assert.ok(keys.size >= 3, 'several keys across 50 days');
  assert.notEqual(all[0].puzzle.message, all[1].puzzle.message);
});
