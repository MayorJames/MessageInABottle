// Map generator: fractal-noise land mask, Voronoi regions on a raster with
// Lloyd relaxation, then the size rule (inscribed circle and 24x24 hit area)
// with merges into the neighbour sharing the longest border.
// Our own code. Raster Voronoi keeps it short and exact at render size.
import { stream } from './rng.js';
import { fbm, noiseSeed } from './noise.js';
import { generateNames } from './names.js';
import { measure, GLYPH_H } from './font.js';

// The map's place on the 1280x720 reference screen (rounds view, 1:1).
export const MAP_RECT = { x: 64, y: 92, w: 1152, h: 576 };
export const CELL = 3;
export const GW = MAP_RECT.w / CELL; // 384
export const GH = MAP_RECT.h / CELL; // 192

export const SIZE_RULE = { minInscribedRadius: 10, minHitSide: 24 };
export const MIN_COUNTRIES = 20;
export const REGION_TAGS = ['ice', 'conifers', 'palms', 'dunes', 'mangroves'];

const N8 = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, 1, Math.SQRT2]];

// ---------- raster helpers over a label array (-1 is sea) ----------

export function distanceTransform(lab) {
  const d = new Float32Array(GW * GH).fill(Infinity);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, l = lab[i];
    if (l < 0) continue;
    let edge = x === 0 || y === 0 || x === GW - 1 || y === GH - 1;
    if (!edge) for (const [dx, dy] of N8) if (lab[i + dy * GW + dx] !== l) { edge = true; break; }
    if (edge) d[i] = 0.5;
  }
  const relax = (x, y, i) => {
    const l = lab[i];
    for (const [dx, dy, w] of N8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (lab[j] === l && d[j] + w < d[i]) d[i] = d[j] + w;
    }
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; if (lab[i] >= 0) relax(x, y, i); }
    for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) { const i = y * GW + x; if (lab[i] >= 0) relax(x, y, i); }
  }
  return d;
}

// Largest all-one-label square ending at each cell; returns best per label.
export function maxSquares(lab) {
  const s = new Uint16Array(GW * GH);
  const best = new Map();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, l = lab[i];
    if (l < 0) continue;
    let v = 1;
    if (x > 0 && y > 0 && lab[i - 1] === l && lab[i - GW] === l && lab[i - GW - 1] === l) {
      v = 1 + Math.min(s[i - 1], s[i - GW], s[i - GW - 1]);
    }
    s[i] = v;
    const b = best.get(l);
    if (!b || v > b.side) best.set(l, { side: v, x: x - v + 1, y: y - v + 1 });
  }
  return best;
}

function components(mask, labelOf = null) {
  // 4-connected components of cells where mask[i] is true; labelOf limits
  // joins to equal labels.
  const comp = new Int32Array(GW * GH).fill(-1);
  const list = [];
  const stack = [];
  for (let i = 0; i < GW * GH; i++) {
    if (!mask[i] || comp[i] >= 0) continue;
    const id = list.length, cells = [];
    comp[i] = id; stack.push(i);
    while (stack.length) {
      const c = stack.pop(); cells.push(c);
      const x = c % GW, y = (c / GW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const j = ny * GW + nx;
        if (!mask[j] || comp[j] >= 0) continue;
        if (labelOf && labelOf[j] !== labelOf[c]) continue;
        comp[j] = id; stack.push(j);
      }
    }
    list.push(cells);
  }
  return { comp, list };
}

export function borderLengths(lab) {
  const adj = new Map();
  const add = (a, b) => {
    if (!adj.has(a)) adj.set(a, new Map());
    adj.get(a).set(b, (adj.get(a).get(b) || 0) + 1);
  };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, a = lab[i];
    if (a < 0) continue;
    if (x + 1 < GW) { const b = lab[i + 1]; if (b >= 0 && b !== a) { add(a, b); add(b, a); } }
    if (y + 1 < GH) { const b = lab[i + GW]; if (b >= 0 && b !== a) { add(a, b); add(b, a); } }
  }
  return adj;
}

export function regionStats(lab) {
  const dt = distanceTransform(lab);
  const sq = maxSquares(lab);
  const stats = new Map();
  for (let i = 0; i < GW * GH; i++) {
    const l = lab[i];
    if (l < 0) continue;
    let s = stats.get(l);
    if (!s) { s = { cells: 0, sx: 0, sy: 0, maxD: 0, pole: i }; stats.set(l, s); }
    s.cells++; s.sx += i % GW; s.sy += (i / GW) | 0;
    if (dt[i] > s.maxD) { s.maxD = dt[i]; s.pole = i; }
  }
  for (const [l, s] of stats) {
    s.inR = s.maxD * CELL;
    s.sq = sq.get(l);
    s.hitSide = s.sq.side * CELL;
    s.passes = s.inR >= SIZE_RULE.minInscribedRadius && s.hitSide >= SIZE_RULE.minHitSide;
  }
  return { stats, dt };
}

// ---------- generation ----------

function buildLand(rng, seed) {
  const ns = noiseSeed(seed, 'land');
  const ox = rng.range(0, 500), oy = rng.range(0, 500);
  const v = new Float32Array(GW * GH);
  const margin = 6;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const nx = x / GW, ny = y / GH;
    const dx = (nx - 0.5) / 0.5, dy = (ny - 0.5) / 0.5;
    const e = dx * dx * 0.75 + dy * dy;
    let val = fbm(ox + nx * 5.5, oy + ny * 2.75, ns, 5) - 0.42 * Math.pow(e, 1.4);
    if (x < margin || y < margin || x >= GW - margin || y >= GH - margin) val = -9;
    v[y * GW + x] = val;
  }
  const sorted = Float32Array.from(v).sort();
  const landFrac = rng.range(0.42, 0.5);
  const thr = sorted[Math.floor(sorted.length * (1 - landFrac))];
  let land = new Uint8Array(GW * GH);
  for (let i = 0; i < land.length; i++) land[i] = v[i] > thr ? 1 : 0;
  // Two majority passes smooth the coast.
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8Array(land);
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += land[(y + dy) * GW + x + dx];
      next[y * GW + x] = n >= 5 ? 1 : 0;
    }
    land = next;
  }
  // Lakes: sea pockets not connected to the open sea become land.
  const sea = new Uint8Array(GW * GH);
  for (let i = 0; i < sea.length; i++) sea[i] = land[i] ? 0 : 1;
  const seas = components(sea);
  const open = seas.comp[0];
  for (const cells of seas.list) if (seas.comp[cells[0]] !== open && cells.length < 400) for (const c of cells) land[c] = 1;
  return { land, v };
}

function voronoi(lab, landId, seeds) {
  // Each land cell takes the nearest seed on its own landmass.
  const bySeedMass = new Map();
  seeds.forEach((s, k) => {
    if (!bySeedMass.has(s.mass)) bySeedMass.set(s.mass, []);
    bySeedMass.get(s.mass).push(k);
  });
  for (let i = 0; i < GW * GH; i++) {
    const m = landId[i];
    if (m < 0) { lab[i] = -1; continue; }
    const x = i % GW, y = (i / GW) | 0;
    let best = -1, bd = Infinity;
    for (const k of bySeedMass.get(m)) {
      const dx = seeds[k].x - x, dy = seeds[k].y - y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = k; }
    }
    lab[i] = best;
  }
}

function fixConnectivity(lab) {
  // Keep each region's largest piece; give stray pieces to a neighbour.
  const mask = new Uint8Array(GW * GH);
  for (let i = 0; i < mask.length; i++) mask[i] = lab[i] >= 0 ? 1 : 0;
  const { list } = components(mask, lab);
  const biggest = new Map();
  for (const cells of list) {
    const l = lab[cells[0]];
    if (!biggest.has(l) || biggest.get(l).length < cells.length) biggest.set(l, cells);
  }
  const orphan = [];
  for (const cells of list) if (biggest.get(lab[cells[0]]) !== cells) for (const c of cells) { lab[c] = -2; orphan.push(c); }
  let guard = 0;
  while (orphan.length && guard++ < 2000) {
    for (let k = orphan.length - 1; k >= 0; k--) {
      const c = orphan[k], x = c % GW, y = (c / GW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const l = lab[ny * GW + nx];
        if (l >= 0) { lab[c] = l; orphan.splice(k, 1); break; }
      }
    }
  }
  for (const c of orphan) lab[c] = -1;
}

function attempt(seed, tryNo) {
  const rng = stream(seed, `map#${tryNo}`);
  const { land } = buildLand(rng, seed + tryNo * 7919);

  // Landmasses; anything that can't hold one country is dropped to sea.
  const masses = components(land);
  const massLab = new Int32Array(GW * GH).fill(-1);
  masses.list.forEach((cells, m) => { for (const c of cells) massLab[c] = m; });
  const massStats = regionStats(massLab).stats;
  const keep = [];
  masses.list.forEach((cells, m) => {
    if (massStats.get(m).passes) keep.push(m);
    else for (const c of cells) { land[c] = 0; massLab[c] = -1; }
  });
  const landCells = keep.reduce((n, m) => n + masses.list[m].length, 0);

  // Seed points, shared out by landmass area.
  const want = rng.int(24, 40);
  const minCellsPerCountry = 140;
  const seeds = [];
  for (const m of keep) {
    const cells = masses.list[m];
    let n = Math.max(1, Math.round((want * cells.length) / landCells));
    n = Math.max(1, Math.min(n, Math.floor(cells.length / minCellsPerCountry)));
    const minD = Math.sqrt(cells.length / n) * 0.55;
    const placed = [];
    for (let t = 0; t < n * 60 && placed.length < n; t++) {
      const c = rng.pick(cells);
      const x = c % GW, y = (c / GW) | 0;
      if (placed.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= minD * minD)) placed.push({ x, y, mass: m });
    }
    seeds.push(...placed);
  }
  // Rounding can overshoot: drop seeds from the most crowded landmass.
  while (seeds.length > want) {
    const counts = new Map();
    for (const s of seeds) counts.set(s.mass, (counts.get(s.mass) || 0) + 1);
    let m = -1, n = 1;
    for (const [k, v] of counts) if (v > n) { n = v; m = k; }
    if (m < 0) break;
    seeds.splice(seeds.findIndex((s) => s.mass === m), 1);
  }

  const lab = new Int32Array(GW * GH);
  const passes = rng.int(2, 3);
  voronoi(lab, massLab, seeds);
  for (let p = 0; p < passes; p++) {
    const acc = seeds.map(() => ({ sx: 0, sy: 0, n: 0, cells: [] }));
    for (let i = 0; i < lab.length; i++) {
      const l = lab[i];
      if (l < 0) continue;
      acc[l].sx += i % GW; acc[l].sy += (i / GW) | 0; acc[l].n++; acc[l].cells.push(i);
    }
    seeds.forEach((s, k) => {
      const a = acc[k];
      if (!a.n) return;
      let cx = a.sx / a.n, cy = a.sy / a.n;
      const ci = Math.round(cy) * GW + Math.round(cx);
      if (lab[ci] !== k) {
        // The centroid fell outside the region: use its nearest own cell.
        let bd = Infinity, bc = a.cells[0];
        for (const c of a.cells) { const d = (c % GW - cx) ** 2 + (((c / GW) | 0) - cy) ** 2; if (d < bd) { bd = d; bc = c; } }
        cx = bc % GW; cy = (bc / GW) | 0;
      }
      s.x = cx; s.y = cy;
    });
    voronoi(lab, massLab, seeds);
  }
  fixConnectivity(lab);

  // Size rule: merge failing regions into the longest-border neighbour.
  let merges = 0, drops = 0;
  for (let guard = 0; guard < 200; guard++) {
    const { stats } = regionStats(lab);
    const failing = [...stats.entries()].filter(([, s]) => !s.passes).sort((a, b) => a[1].cells - b[1].cells);
    if (!failing.length) break;
    const [id] = failing[0];
    const nb = borderLengths(lab).get(id);
    let target = -1, len = 0;
    if (nb) for (const [b, l] of nb) if (l > len) { len = l; target = b; }
    for (let i = 0; i < lab.length; i++) if (lab[i] === id) lab[i] = target;
    if (target < 0) drops++; else merges++;
  }

  const { stats, dt } = regionStats(lab);
  return { rng, land, lab, stats, dt, seedsPlaced: seeds.length, passes, merges, drops };
}

export function generateMap(seed, { maxTries = 12 } = {}) {
  let res = null, tryNo = 0;
  for (; tryNo < maxTries; tryNo++) {
    res = attempt(seed, tryNo);
    const all = [...res.stats.values()];
    if (all.length >= MIN_COUNTRIES && all.every((s) => s.passes)) break;
  }
  const { rng, land, lab, stats, dt } = res;

  // Renumber countries west to east by their visual centre.
  const ids = [...stats.keys()].sort((a, b) => (stats.get(a).pole % GW) - (stats.get(b).pole % GW) || stats.get(a).pole - stats.get(b).pole);
  const remap = new Map(ids.map((old, k) => [old, k]));
  const owner = new Int16Array(GW * GH).fill(-1);
  for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) owner[i] = remap.get(lab[i]);
  const adjOld = borderLengths(lab);

  const tagSeed = noiseSeed(seed, 'climate');
  const countries = ids.map((old, k) => {
    const s = stats.get(old);
    const px = (s.pole % GW) * CELL + CELL / 2, py = ((s.pole / GW) | 0) * CELL + CELL / 2;
    const cx = (s.sx / s.cells) * CELL + CELL / 2, cy = (s.sy / s.cells) * CELL + CELL / 2;
    const lat = py / MAP_RECT.h;
    const temp = 1 - lat + (fbm(cx / 300, cy / 300, tagSeed, 3) - 0.5) * 0.35;
    const wet = fbm(cx / 240 + 40, cy / 240 + 40, tagSeed + 1, 3);
    let tag;
    if (temp > 0.8) tag = 'ice';
    else if (temp > 0.6) tag = 'conifers';
    else if (wet < 0.42) tag = 'dunes';
    else if (wet > 0.6) tag = 'mangroves';
    else tag = 'palms';
    const neighbors = {};
    for (const [b, len] of adjOld.get(old) || []) neighbors[remap.get(b)] = len * CELL;
    return {
      id: k,
      name: '',
      tag,
      area: s.cells * CELL * CELL,
      pole: { x: px, y: py },
      centroid: { x: cx, y: cy },
      inR: s.inR,
      hit: { x: s.sq.x * CELL, y: s.sq.y * CELL, side: s.sq.side * CELL },
      neighbors,
      label: null,
    };
  });

  const nameRng = stream(seed, 'names');
  const names = generateNames(nameRng, countries.length, (i) => countries[i].tag);
  countries.forEach((c, i) => { c.name = names[i]; });

  const map = { seed, tries: tryNo + 1, seedsPlaced: res.seedsPlaced, lloydPasses: res.passes, merges: res.merges, drops: res.drops, land, owner, dt, countries };
  for (const c of countries) c.label = placeLabel(map, c);
  return map;
}

// ---------- labels ----------

function boxInside(map, id, x, y, w, h) {
  const x0 = Math.floor(x / CELL), y0 = Math.floor(y / CELL);
  const x1 = Math.floor((x + w - 1) / CELL), y1 = Math.floor((y + h - 1) / CELL);
  if (x0 < 0 || y0 < 0 || x1 >= GW || y1 >= GH) return false;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (map.owner[cy * GW + cx] !== id) return false;
  return true;
}

export function labelBox(text, scale, cx, cy) {
  const w = measure(text, scale) + 2 * scale + 2;
  const h = GLYPH_H * scale + 2 * scale + 2;
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h };
}

function placeLabel(map, c) {
  const full = c.name.toUpperCase();
  const variants = [[full, 2], [full, 1]];
  for (let k = full.length - 1; k >= 4; k--) variants.push([full.slice(0, k) + '.', 1]);
  // Candidate centres: the visual centre first, then other deep cells.
  const cands = [];
  for (let i = 0; i < map.owner.length; i++) if (map.owner[i] === c.id) cands.push(i);
  cands.sort((a, b) => map.dt[b] - map.dt[a]);
  const top = cands.slice(0, 60).map((i) => ({ x: (i % GW) * CELL + CELL / 2, y: ((i / GW) | 0) * CELL + CELL / 2 }));
  for (const [text, scale] of variants) {
    for (const p of top) {
      const b = labelBox(text, scale, p.x, p.y);
      if (boxInside(map, c.id, b.x, b.y, b.w, b.h)) {
        return { text, scale, x: p.x, y: p.y, box: b, hidden: false, shortened: text !== full };
      }
    }
  }
  return { text: full, scale: 1, x: c.pole.x, y: c.pole.y, box: null, hidden: true, shortened: false };
}

// ---------- queries ----------

export function countryAt(map, mx, my) {
  const x = Math.floor(mx / CELL), y = Math.floor(my / CELL);
  if (x < 0 || y < 0 || x >= GW || y >= GH) return -1;
  return map.owner[y * GW + x];
}

export function areNeighbors(map, a, b) {
  return map.countries[a].neighbors[b] !== undefined;
}

// Three distinct countries, no two sharing a border.
export function pickBottleCountries(map, rng, eligible = null) {
  const pool = rng.shuffle(map.countries.filter((c) => !eligible || eligible(c)).map((c) => c.id));
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      if (areNeighbors(map, pool[i], pool[j])) continue;
      for (let k = j + 1; k < pool.length; k++) {
        if (areNeighbors(map, pool[i], pool[k]) || areNeighbors(map, pool[j], pool[k])) continue;
        return [pool[i], pool[j], pool[k]];
      }
    }
  }
  return null;
}

export function mapChecks(map) {
  const problems = [];
  for (const c of map.countries) {
    if (c.inR < SIZE_RULE.minInscribedRadius) problems.push(`${c.name}: inscribed radius ${c.inR.toFixed(1)}px`);
    if (c.hit.side < SIZE_RULE.minHitSide) problems.push(`${c.name}: hit square ${c.hit.side}px`);
  }
  if (map.countries.length < MIN_COUNTRIES) problems.push(`only ${map.countries.length} countries`);
  return problems;
}
