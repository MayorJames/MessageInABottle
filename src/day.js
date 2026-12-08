// One date -> one day: seed, map, bottles, letter, beaches and music key.
// Same date, same everything.
import { daySeed, stream } from './rng.js';
import { generateMap, pickBottleCountries } from './map.js';
import { assignLore, entryFor, LORE } from './lore.js';
import { buildPuzzle, canBeUnique, SEA_WORDS, SEA_KINDS } from './quotes.js';

export const MUSIC_KEYS = ['C', 'Eb', 'F', 'A'];
const cache = new Map();

export function makeDay(dateKey, { lore = LORE, useCache = true } = {}) {
  if (useCache && lore === LORE && cache.has(dateKey)) return cache.get(dateKey);
  const seed = daySeed(dateKey);
  const map = generateMap(seed);
  assignLore(map, seed, lore);
  const names = map.countries.map((c) => c.name);
  const solvable = (c) => canBeUnique(c.name, names) && !c.label.hidden && !c.label.shortened;
  const bottles = pickBottleCountries(map, stream(seed, 'bottles'), (c) => !!c.loreId && solvable(c))
    || pickBottleCountries(map, stream(seed, 'bottles'), solvable);
  const factsRng = stream(seed, 'facts');
  const sea = `${factsRng.pick(SEA_WORDS)} ${factsRng.pick(SEA_KINDS)}`;
  const factsFor = (treasureId) => {
    const t = map.countries[treasureId];
    const entry = entryFor(t, lore);
    const nb = Object.entries(t.neighbors).map(([id, len]) => [Number(id), len]).filter(([id]) => !bottles.includes(id)).sort((a, b) => b[1] - a[1]);
    const nearId = nb.length ? nb[0][0] : map.countries.find((c) => !bottles.includes(c.id)).id;
    return { sea, animal: entry.animal, weather: entry.weather, near: map.countries[nearId].name };
  };
  const puzzle = buildPuzzle(seed, map, bottles, factsFor);
  const misc = stream(seed, 'scenes');
  const day = {
    dateKey,
    seed,
    map,
    bottles,
    puzzle,
    treasure: puzzle.treasureId,
    pickup: { side: misc.chance(0.5) ? 'left' : 'right', tag: misc.pick(LORE.tags) },
    musicKey: MUSIC_KEYS[stream(seed, 'music').int(0, MUSIC_KEYS.length - 1)],
  };
  if (useCache && lore === LORE) cache.set(dateKey, day);
  return day;
}

export function countryEntry(day, id, lore = LORE) {
  return entryFor(day.map.countries[id], lore);
}
