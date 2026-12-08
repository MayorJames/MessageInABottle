// Lore lookups. A day's map assigns lore entries to its generated countries
// by the day seed, matching region tags; a country with no entry uses the
// generic entry for its tag.
import { LORE } from './lore-data.js';
import { stream } from './rng.js';

// Region tag -> prop biomes (see lore/continuity/rules.md).
export const TAG_BIOMES = {
  palms: ['sand', 'reef'],
  dunes: ['sand'],
  mangroves: ['mangrove', 'reef'],
  conifers: ['rock'],
  ice: ['ice', 'rock'],
};

export const TAG_LABEL = { palms: 'Palms', dunes: 'Dunes', mangroves: 'Mangroves', conifers: 'Conifers', ice: 'Ice' };

export function validateEntry(e) {
  const p = [];
  if (!e || !e.id) return ['entry'];
  if (!e.tags?.length || !e.tags.every((t) => LORE.tags.includes(t))) p.push('region tags');
  if (!e.hook) p.push('hook');
  if (!e.character?.name || !e.character?.line) p.push('local character');
  if (!e.landmarks || e.landmarks.length < 5) p.push('5 landmarks');
  for (const l of e.landmarks || []) if (!LORE.kinds.includes(l.kind)) p.push(`kind ${l.kind}`);
  return p;
}

export function assignLore(map, seed, lore = LORE) {
  const rng = stream(seed, 'lore');
  const pools = {};
  for (const t of lore.tags) pools[t] = rng.shuffle(lore.entries.filter((e) => e.tags[0] === t).map((e) => e.id));
  for (const c of rng.shuffle(map.countries)) {
    const pool = pools[c.tag];
    c.loreId = pool && pool.length ? pool.pop() : null;
  }
}

export function entryFor(country, lore = LORE) {
  const e = country.loreId ? lore.entries.find((x) => x.id === country.loreId) : null;
  return e || lore.generic[country.tag];
}

export { LORE };
