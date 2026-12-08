// Scene dressing: props from the tagged pools, placed by the day seed in
// three depth layers (far, mid, near), never over a clear zone (the bottle,
// the ship, the explorer's path, any clickable country). A decoration pass
// then adds props until no empty band is taller than a fifth of the scene.
import { SPRITES } from './gfx.js';

export const POOLS = ['plants', 'beaches', 'water', 'fish', 'artifacts', 'treasure', 'debris', 'sky'];
export const BIOMES = ['sand', 'reef', 'rock', 'mangrove', 'ice'];
export const LAYER_SCALE = { far: 2, mid: 3, near: 4 };
export const DENSITY = { rowStep: 8, maxEmptyFrac: 0.2 };

export function spritesFor({ pools, biomes, zones }) {
  return Object.entries(SPRITES)
    .filter(([, s]) => pools.includes(s.pool))
    .filter(([, s]) => s.biomes.includes('all') || s.biomes.some((b) => biomes.includes(b)))
    .filter(([, s]) => !zones || zones.includes(s.zone))
    .map(([n]) => n);
}

const ZONES_FOR_BAND = { sky: ['sky'], sea: ['sea'], shallows: ['shallows', 'sea'], shore: ['shore'], frame: ['shore', 'sea'] };

export function boxesOverlap(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

function propBox(name, x, y, scale) {
  const s = SPRITES[name];
  const w = s.w * scale, h = s.h * scale;
  return { x: Math.round(x - w / 2), y: Math.round(y - h), w, h };
}

// bands: [{ zone, y0, y1, layer, pools }]  (y0..y1 is where baselines go)
// clear: rects props may not touch; fixed: scene elements that count as
// filled for the density rule (ship, explorer, bottle, title card...).
export function dressScene(rng, { bands, biomes, clear = [], fixed = [], width = 1280, height = 720, count = [3, 6], maxEmptyFrac = DENSITY.maxEmptyFrac, avoid = null, maxScale = null, decorate = true }) {
  const props = [];
  const ok = (box) => {
    if (box.x + box.w < 0 || box.x > width || box.y > height) return false;
    if (clear.some((c) => boxesOverlap(box, c, 4))) return false;
    if (avoid && avoid(box)) return false;
    // Allow light overlap between props, not stacks.
    for (const p of props) {
      if (!boxesOverlap(box, p.box)) continue;
      const ix = Math.min(box.x + box.w, p.box.x + p.box.w) - Math.max(box.x, p.box.x);
      const iy = Math.min(box.y + box.h, p.box.y + p.box.h) - Math.max(box.y, p.box.y);
      if (ix * iy > 0.25 * Math.min(box.w * box.h, p.box.w * p.box.h)) return false;
    }
    return true;
  };
  const place = (band, yLo = band.y0, yHi = band.y1, tries = 40) => {
    if (yLo > yHi) { yLo = band.y0; yHi = band.y1; }
    const names = spritesFor({ pools: band.pools, biomes, zones: ZONES_FOR_BAND[band.zone] });
    if (!names.length) return null;
    for (let t = 0; t < tries; t++) {
      const name = rng.pick(names);
      let scale = band.scale || LAYER_SCALE[band.layer];
      if (maxScale && SPRITES[name].size === 'l') scale = Math.min(scale, maxScale);
      const x = rng.range(band.x0 ?? 0, band.x1 ?? width);
      const y = Math.round(rng.range(yLo, yHi));
      const box = propBox(name, x, y, scale);
      if (!ok(box)) continue;
      const p = { name, x: Math.round(x), y, scale, flip: rng.chance(0.5), layer: band.layer, zone: band.zone, box, phase: rng.range(0, Math.PI * 2), band };
      props.push(p);
      return p;
    }
    return null;
  };

  // 1. Composition: a few props in the ground bands.
  const ground = bands.filter((b) => b.zone === 'shore' || b.zone === 'shallows' || b.zone === 'frame');
  const n = rng.int(count[0], count[1]);
  for (let i = 0; i < n && ground.length; i++) place(rng.pick(ground));

  // 2. Bands with a minimum get filled up to it.
  for (const band of bands) {
    if (!band.min) continue;
    let have = props.filter((p) => p.band === band).length;
    for (let t = 0; t < band.min * 4 && have < band.min; t++) {
      const p = place(band, band.y0, band.y1, 20);
      if (p) { p.band = band; have++; }
    }
  }

  // 3. Every layer gets at least one prop.
  for (const layer of ['far', 'mid', 'near']) {
    if (props.some((p) => p.layer === layer)) continue;
    const cands = bands.filter((b) => b.layer === layer);
    for (let t = 0; t < 6 && !props.some((p) => p.layer === layer) && cands.length; t++) place(rng.pick(cands));
  }

  // 4. Decoration pass: fill the largest empty band until the rule holds.
  for (let guard = 0; decorate && guard < 60; guard++) {
    const gap = largestGap([...props.map((p) => p.box), ...fixed], height);
    if (gap.size <= height * maxEmptyFrac) break;
    const mid = (gap.y0 + gap.y1) / 2;
    const band = bands.find((b) => mid >= b.top && mid < b.bottom) || bands.reduce((a, b) => (Math.abs((b.top + b.bottom) / 2 - mid) < Math.abs((a.top + a.bottom) / 2 - mid) ? b : a));
    // Choose a baseline that puts the prop across the gap's middle.
    const placed = place(band, Math.max(band.y0, mid + 4), Math.min(band.y1, mid + 40), 30) || place(band, band.y0, band.y1, 30);
    if (!placed) break;
  }
  props.sort((a, b) => a.y - b.y);
  for (const p of props) delete p.band;
  return props;
}

// Rows are filled where any box covers them; returns the tallest empty run.
export function largestGap(boxes, height, step = DENSITY.rowStep) {
  const rows = Math.ceil(height / step);
  const filled = new Uint8Array(rows);
  for (const b of boxes) {
    const r0 = Math.max(0, Math.floor(b.y / step)), r1 = Math.min(rows - 1, Math.floor((b.y + b.h - 1) / step));
    for (let r = r0; r <= r1; r++) filled[r] = 1;
  }
  let best = { size: 0, y0: 0, y1: 0 }, run = 0;
  for (let r = 0; r <= rows; r++) {
    if (r < rows && !filled[r]) run++;
    else {
      if (run * step > best.size) best = { size: run * step, y0: (r - run) * step, y1: r * step };
      run = 0;
    }
  }
  return best;
}

export function dressingChecks(props, { clear = [], fixed = [], height = 720, maxEmptyFrac = DENSITY.maxEmptyFrac }) {
  const problems = [];
  const layers = new Set(props.map((p) => p.layer));
  for (const l of ['far', 'mid', 'near']) if (!layers.has(l)) problems.push(`no ${l} layer`);
  const gap = largestGap([...props.map((p) => p.box), ...fixed], height);
  if (gap.size > height * maxEmptyFrac) problems.push(`empty band ${gap.size}px at y ${gap.y0}`);
  for (const p of props) for (const c of clear) if (boxesOverlap(p.box, c)) problems.push(`${p.name} covers ${c.label || 'a clear zone'}`);
  return problems;
}
