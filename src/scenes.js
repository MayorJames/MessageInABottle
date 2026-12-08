// Scene painters shared by the game and the viewer. Each scene has
// prepare(day, opts) -> ctx and draw(g, ctx, t, opts). Drawing depends only
// on the day and the time, so the same day always looks the same, and the
// viewer can show any moment.
import { W, H, PAL, SPRITES, drawSprite, spriteBox, bands, rect, ease, clamp01, makeCanvas, VIEW } from './gfx.js';
import { dressScene } from './dress.js';
import { stream, hashString, Rng } from './rng.js';
import { TAG_BIOMES, entryFor } from './lore.js';
import { drawText, measure } from './font.js';
import { MAP_RECT } from './map.js';
import { renderMap } from './maprender.js';

export const HORIZON = 300;
export const SHORE = 520;
export const TITLE_LOOP = 16;
export const PICKUP_LEN = 8.6;
export const TRANSITION_LEN = 3.6;
export const ARRIVAL_LEN = 7.5;
export const REEL_FRAME_LEN = 4.5;
export const FAILURE_LEN = 7.5;

const GROUND = {
  sand: ['s', 'S', 'Y'],
  reef: ['s', 'S', 'R'],
  rock: ['P', 'p', 'x'],
  ice: ['i', 'I', 'f'],
  mangrove: ['o', 'd', 'G'],
};
const FAR_LAND = { palms: 'G', dunes: 'S', mangroves: 'o', conifers: 'G', ice: 'I' };
const FAR_PLANT = { palms: 'palm', dunes: 'cactus', mangroves: 'mangrove', conifers: 'conifer', ice: 'conifer_small' };

// ---------------- shared layers ----------------

export function drawSky(g, kind = 'day') {
  if (kind === 'dusk') {
    bands(g, 0, 0, W, HORIZON + 30, ['z', 'Z', 'e', 'y', 'Y'], { step: 6 });
  } else {
    bands(g, 0, 0, W, HORIZON, ['j', 'j', 'J'], { step: 6 });
  }
}

export function drawSea(g, t, { top = HORIZON, bottom = H, kind = 'day', speed = 1 } = {}) {
  bands(g, 0, top, W, bottom - top, kind === 'dusk' ? ['T', 'T', 't', 't'] : ['t', 't', 'a', 'a'], { step: 6 });
  // Wave dashes drifting sideways; the pattern repeats every 256 px.
  const rng = new Rng(77);
  for (let i = 0; i < 70; i++) {
    const y = top + 8 + rng.float() * (bottom - top - 16);
    const depth = (y - top) / (bottom - top);
    const len = 6 + Math.round(depth * 18);
    const x0 = rng.float() * W;
    const x = (((x0 + t * speed * (10 + depth * 18)) % (W + 64)) + W + 64) % (W + 64) - 32;
    g.fillStyle = PAL[kind === 'dusk' && depth < 0.4 ? 'e' : depth > 0.6 ? 'f' : 'a'];
    g.fillRect(Math.round(x), Math.round(y), len, 2);
  }
}

function drawFarIsland(g, beach) {
  const { x0, w, h } = beach.island;
  g.fillStyle = PAL[FAR_LAND[beach.tag]];
  for (let x = 0; x < w; x += 2) {
    const t = x / w;
    const hh = Math.round(h * Math.sin(Math.PI * t) * (0.8 + 0.2 * Math.sin(t * 9 + x0)));
    g.fillRect(Math.round(x0 + x), HORIZON - hh, 2, hh + 2);
  }
}

export function shoreY(beach, x) {
  return SHORE + Math.sin(x / 170 + beach.shorePhase) * beach.shoreAmp + Math.sin(x / 61 + beach.shorePhase * 2) * 3;
}

function drawShore(g, beach, t) {
  const [base, speck, edge] = GROUND[beach.ground];
  const foam = Math.sin(t * 1.6) * 3;
  for (let x = 0; x < W; x += 4) {
    const y = Math.round(shoreY(beach, x) / 4) * 4;
    g.fillStyle = PAL.f;
    g.fillRect(x, y - 6 + Math.round(foam / 2) * 2, 4, 6);
    g.fillStyle = PAL[edge];
    g.fillRect(x, y, 4, 8);
    g.fillStyle = PAL[base];
    g.fillRect(x, y + 8, 4, H - y - 8);
  }
  g.fillStyle = PAL[speck];
  const rng = new Rng(hashString(beach.label));
  for (let i = 0; i < 260; i++) {
    const x = Math.round(rng.float() * W / 4) * 4;
    const y = Math.round((shoreY(beach, x) + 14 + rng.float() * (H - SHORE)) / 4) * 4;
    g.fillRect(x, y, 4, 4);
  }
}

export function drawProps(g, props, t, { alpha = 1, layer = null } = {}) {
  for (const p of props) {
    if (layer && p.layer !== layer) continue;
    if (VIEW.hiddenLayers.has(p.layer)) continue;
    let name = p.name, y = p.y;
    if (name === 'gull1' || name === 'gull2') name = Math.floor(t * 3 + p.phase) % 2 ? 'gull1' : 'gull2';
    if (name === 'fish1' || name === 'fish2') name = Math.floor(t * 4 + p.phase) % 2 ? 'fish1' : 'fish2';
    if (p.zone === 'sea' || p.zone === 'shallows') y += Math.round(Math.sin(t * 2 + p.phase) * 2);
    drawSprite(g, name, p.x, y, { scale: p.scale, flip: p.flip, alpha });
  }
}

function beachBands({ island, shipLane = false, groundOnly = false, sharedOnly = false }) {
  const all = [
    { zone: 'sky', layer: 'far', top: 0, bottom: HORIZON - 40, y0: 40, y1: HORIZON - 50, pools: ['sky'], shared: true, min: 4 },
    { zone: 'shore', layer: 'far', top: HORIZON - 40, bottom: HORIZON + 6, y0: HORIZON - 4, y1: HORIZON - 1, pools: ['plants'], x0: island.x0 + 30, x1: island.x0 + island.w - 30, min: 3 },
    { zone: 'sea', layer: 'mid', top: HORIZON, bottom: SHORE - 40, y0: shipLane ? 462 : HORIZON + 40, y1: SHORE - 40, pools: ['water', 'fish', 'debris', 'artifacts'], shared: true, min: shipLane ? 3 : 6 },
    { zone: 'shallows', layer: 'mid', top: SHORE - 40, bottom: SHORE + 30, y0: SHORE - 16, y1: SHORE + 6, pools: ['plants', 'fish', 'water'], min: 3 },
    { zone: 'shore', layer: 'near', top: SHORE + 30, bottom: H, y0: SHORE + 70, y1: H + 20, pools: ['plants', 'plants', 'beaches', 'artifacts', 'treasure', 'debris', 'fish'], min: 10 },
  ];
  if (groundOnly) return all.filter((b) => !b.shared);
  if (sharedOnly) return all.filter((b) => b.shared);
  return all;
}

export function composeBeach(seed, label, tag, { clear = [], fixed = [], shipLane = false, groundOnly = false, count = [3, 6], extraFar = null, island: islandOverride = null } = {}) {
  const rng = stream(seed, `beach:${label}`);
  const biomes = TAG_BIOMES[tag];
  const island = { x0: Math.round(rng.range(-60, 700)), w: Math.round(rng.range(360, 620)), h: Math.round(rng.range(16, 34)), ...(islandOverride || {}) };
  const beach = { label, tag, biomes, ground: biomes[0], island, shorePhase: rng.range(0, 6.28), shoreAmp: rng.range(6, 16), clear, fixed };
  const bandsList = beachBands({ island, shipLane, groundOnly });
  // The far island always carries one region plant.
  const farFixed = [];
  beach.farPlant = { name: FAR_PLANT[tag], x: island.x0 + island.w * 0.5, y: HORIZON - Math.round(island.h * 0.8), scale: 2 };
  farFixed.push(spriteBox(beach.farPlant.name, beach.farPlant.x, beach.farPlant.y, 2));
  if (extraFar) farFixed.push(extraFar);
  beach.props = dressScene(rng, { bands: bandsList, biomes, clear, fixed: [...fixed, ...farFixed], count, decorate: !groundOnly });
  beach.fixed = [...fixed, ...farFixed];
  return beach;
}

export function composeShared(seed, label, { clear = [], fixed = [] } = {}) {
  const rng = stream(seed, `shared:${label}`);
  const bandsList = beachBands({ island: { x0: 0, w: 0 }, shipLane: true, sharedOnly: true });
  return dressScene(rng, { bands: bandsList, biomes: ['sand', 'reef', 'rock', 'mangrove', 'ice'], clear, fixed, count: [0, 0] });
}

export function composeSharedFor(beach) {
  return beach.props.filter((p) => p.zone === 'sky' || p.zone === 'sea');
}

export function drawBeachGround(g, beach, t, { alpha = 1 } = {}) {
  drawFarIsland(g, beach);
  drawSprite(g, beach.farPlant.name, beach.farPlant.x, beach.farPlant.y, { scale: 2 });
  if (beach.landmark) drawSprite(g, beach.landmark.name, beach.landmark.x, beach.landmark.y, { scale: beach.landmark.scale });
  drawProps(g, beach.props.filter((p) => p.layer === 'far'), t, { alpha });
  drawShoreAndRest(g, beach, t, alpha);
}

function drawShoreAndRest(g, beach, t, alpha) {
  drawProps(g, beach.props.filter((p) => p.layer === 'mid' && p.zone === 'sea'), t, { alpha });
  drawShore(g, beach, t);
  drawProps(g, beach.props.filter((p) => p.layer === 'mid' && p.zone !== 'sea'), t, { alpha });
  drawProps(g, beach.props.filter((p) => p.layer === 'near'), t, { alpha });
}

// ---------------- the explorer ----------------

function walkFrame(t) { return Math.floor(t * 6) % 2 ? 'wren_walk1' : 'wren_walk2'; }

function drawExplorer(g, pose, x, feetY, { flip = false, waterY = null, scale = 4 } = {}) {
  drawSprite(g, pose, x, feetY + 4, { scale, flip });
  if (waterY !== null && waterY < feetY) {
    // Water over the legs while wading.
    g.globalAlpha = 0.85;
    rect(g, 'a', x - 40, waterY, 80, feetY + 6 - waterY);
    g.globalAlpha = 1;
    rect(g, 'f', x - 40, waterY, 80, 4);
  }
}

// ---------------- the ship ----------------

function drawShip(g, x, waterY, t, { furl = 0, wakeFrom = null, scale = 3 } = {}) {
  const bob = Math.round(Math.sin(t * 2.2) * 2);
  if (wakeFrom !== null) {
    for (let wx = x - 70; wx > wakeFrom; wx -= 14) {
      const age = (x - 70 - wx) / 900;
      g.globalAlpha = Math.max(0.15, 0.9 - age);
      rect(g, (wx / 14) % 2 ? 'f' : 'w', wx, waterY - 2 + ((wx / 14) % 3), 10, 3);
      rect(g, 'f', wx + 4, waterY + 6 + age * 10, 6, 2);
    }
    g.globalAlpha = 1;
  }
  if (furl <= 0) drawSprite(g, 'ship', x, waterY + bob, { scale });
  else {
    drawSprite(g, 'ship_furled', x, waterY + bob, { scale });
    if (furl < 1) drawSprite(g, 'ship', x, waterY + bob, { scale, clipTop: Math.min(0.7, furl * 0.7) });
  }
  rect(g, 'a', x - 66, waterY + bob - 3, 132, 3);
}

// ---------------- flag ----------------

export function flagFor(name) {
  const rng = new Rng(hashString(`flag:${name}`));
  const colours = ['r', 'u', 'c', 'g', 'b', 'G', 't', 'M', 'y', 'w'];
  const a = rng.pick(colours);
  let b = rng.pick(colours); while (b === a) b = rng.pick(colours);
  let c = rng.pick(colours); while (c === a || c === b) c = rng.pick(colours);
  return { a, b, c, split: rng.pick(['h', 'v', 'diag', 'cross', 'canton']), emblem: rng.pick(['none', 'disc', 'star', 'anchor']) };
}

export function drawFlag(g, f, x, y, w = 96, h = 64) {
  rect(g, f.a, x, y, w, h);
  if (f.split === 'h') rect(g, f.b, x, y + h / 2, w, h / 2);
  if (f.split === 'v') rect(g, f.b, x + w / 2, y, w / 2, h);
  if (f.split === 'cross') { rect(g, f.b, x + w * 0.35, y, w * 0.15, h); rect(g, f.b, x, y + h * 0.42, w, h * 0.16); }
  if (f.split === 'canton') rect(g, f.b, x, y, w * 0.45, h * 0.5);
  if (f.split === 'diag') { g.fillStyle = PAL[f.b]; for (let i = 0; i < h; i += 4) g.fillRect(x + (i / h) * w, y + i, w - (i / h) * w, 4); }
  if (f.emblem === 'disc') { g.fillStyle = PAL[f.c]; g.beginPath(); g.arc(x + w / 2, y + h / 2, h / 5, 0, Math.PI * 2); g.fill(); }
  if (f.emblem === 'star') drawText(g, '+', x + w / 2, y + h / 2 - 10, { scale: 3, color: PAL[f.c], align: 'center' });
  if (f.emblem === 'anchor') drawSprite(g, 'anchor', x + w / 2, y + h / 2, { scale: 3, anchor: 'center' });
  g.strokeStyle = PAL.k; g.lineWidth = 4; g.strokeRect(x - 2, y - 2, w + 4, h + 4);
}

// ---------------- scenes ----------------

export const SCENES = {};

SCENES.title = {
  id: 'title', title: 'Opening', stage: 'Stage 1', duration: TITLE_LOOP, loop: true, cue: 'title',
  prepare(day) {
    const rng = stream(day.seed, 'title');
    const drifters = [];
    const layers = [
      { layer: 'far', scale: 2, y: [HORIZON + 28, HORIZON + 50], names: ['buoy', 'barrel', 'lantern', 'plank'], n: 4 },
      { layer: 'far', scale: 2, y: [40, 90], names: ['gull1'], n: 3, sky: true },
      { layer: 'far', scale: 2, y: [236, 280], names: ['gull1', 'cloud'], n: 3, sky: true },
      { layer: 'mid', scale: 3, y: [HORIZON + 80, HORIZON + 150], names: ['lantern', 'barrel', 'driftwood', 'crate', 'buoy'], n: 4 },
      { layer: 'near', scale: 4, y: [600, 700], names: ['life_ring', 'crate', 'plank', 'barrel', 'lantern', 'driftwood'], n: 3 },
    ];
    for (const L of layers) for (let i = 0; i < L.n; i++) {
      drifters.push({ name: rng.pick(L.names), layer: L.layer, scale: L.scale, y: Math.round(rng.range(L.y[0], L.y[1])), x0: (i + rng.float() * 0.6) * ((W + 160) / L.n), k: L.layer === 'near' ? 2 : 1, phase: rng.range(0, 6.28), sky: !!L.sky, flip: rng.chance(0.5) });
    }
    const bottle = { x: 640, y: 520, scale: 5 };
    return { drifters, bottle, fixed: [{ x: 300, y: 112, w: 680, h: 110, label: 'title card' }, { ...spriteBox('bottle', bottle.x, bottle.y, 5), label: 'bottle' }] };
  },
  draw(g, ctx, t) {
    const L = TITLE_LOOP, tt = ((t % L) + L) % L;
    drawSky(g, 'dusk');
    // Low sun on the horizon.
    g.fillStyle = PAL.y; g.beginPath(); g.arc(880, HORIZON + 30, 70, Math.PI, 0); g.fill();
    g.fillStyle = PAL.Y; g.beginPath(); g.arc(880, HORIZON + 30, 48, Math.PI, 0); g.fill();
    drawSea(g, tt * (256 / L) / 10, { top: HORIZON + 30, kind: 'dusk', speed: 0 });
    // Sun glitter, periodic in the loop.
    for (let i = 0; i < 12; i++) {
      const on = (Math.floor(tt * 2 + i * 0.7) % 3) === 0;
      if (on) rect(g, 'Y', 820 + ((i * 37) % 120), HORIZON + 40 + i * 12, 14 + (i % 3) * 6, 3);
    }
    const span = W + 160;
    const at = (d) => ((((d.x0 + (d.k * span * tt) / L) % span) + span) % span) - 80;
    const bob = (d) => (d.sky ? Math.round(Math.sin((tt / L) * Math.PI * 2 * 4 + d.phase) * 3) : Math.round(Math.sin((tt / L) * Math.PI * 2 * 4 + d.phase) * 4));
    const drawD = (d) => {
      if (VIEW.hiddenLayers.has(d.layer)) return;
      let name = d.name;
      if (name === 'gull1') name = Math.floor(tt * 3 + d.phase) % 2 ? 'gull1' : 'gull2';
      drawSprite(g, name, at(d), d.y + bob(d), { scale: d.scale, flip: d.flip });
    };
    ctx.drifters.filter((d) => d.layer === 'far').forEach(drawD);
    ctx.drifters.filter((d) => d.layer === 'mid').forEach(drawD);
    // The bottle bobs on a 4 s period (four bobs per loop).
    const b = ctx.bottle;
    const by = b.y + Math.round(Math.sin((tt / L) * Math.PI * 2 * 4) * 8);
    const tilt = Math.sin((tt / L) * Math.PI * 2 * 4 + 1) > 0;
    drawSprite(g, 'bottle', b.x + (tilt ? 2 : -2), by, { scale: b.scale });
    rect(g, 'f', b.x - 44, by - 12, 88, 4);
    ctx.drifters.filter((d) => d.layer === 'near').forEach(drawD);
    // Title card.
    drawText(g, 'MESSAGE IN A BOTTLE', 640, 124, { scale: 7, color: PAL.c, outline: PAL.k, align: 'center' });
    drawText(g, 'A DAILY VOYAGE', 640, 196, { scale: 3, color: PAL.B, outline: PAL.k, align: 'center' });
    if (Math.floor(tt * 1.5) % 3 !== 2) drawText(g, 'CLICK ANYWHERE TO SET SAIL', 640, 676, { scale: 3, color: PAL.c, outline: PAL.k, align: 'center' });
  },
};

function drawDesk(g) {
  rect(g, 'm', 0, 0, W, H);
  for (let y = 0; y < H; y += 36) {
    rect(g, 'M', 0, y, W, 4);
    rect(g, 'v', 0, y + 8, W, 2);
    for (let x = ((y / 36) % 2) * 180; x < W; x += 360) rect(g, 'M', x, y, 4, 36);
  }
}

function drawChartFrame(g) {
  const r = MAP_RECT;
  rect(g, 'n', r.x - 12, r.y - 12, r.w + 24, r.h + 24);
  rect(g, 'b', r.x - 8, r.y - 8, r.w + 16, r.h + 16);
  rect(g, 'B', r.x - 8, r.y - 8, r.w + 16, 2);
  rect(g, 'k', r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  for (const [x, y] of [[r.x - 12, r.y - 12], [r.x + r.w - 4, r.y - 12], [r.x - 12, r.y + r.h - 4], [r.x + r.w - 4, r.y + r.h - 4]]) rect(g, 'B', x, y, 16, 16);
}

function frameBands() {
  const r = MAP_RECT;
  const side = (layer, y0, y1, scale) => [
    { zone: 'frame', layer, top: y0, bottom: y1, y0: y0 + 30, y1, x0: 12, x1: 44, pools: ['artifacts', 'treasure', 'beaches', 'debris'], scale },
    { zone: 'frame', layer, top: y0, bottom: y1, y0: y0 + 30, y1, x0: W - 44, x1: W - 12, pools: ['artifacts', 'treasure', 'beaches', 'debris'], scale },
  ];
  return [
    { zone: 'frame', layer: 'far', top: r.y + r.h + 12, bottom: H, y0: H - 6, y1: H - 2, x0: 20, x1: W - 20, pools: ['artifacts', 'treasure', 'beaches', 'debris'], scale: 2 },
    ...side('mid', r.y, r.y + r.h / 2, 2),
    ...side('near', r.y + r.h / 2, r.y + r.h, 3),
  ];
}

function composeFrame(seed, label, extraClear = []) {
  const rng = stream(seed, `frame:${label}`);
  const r = MAP_RECT;
  const clear = [{ x: r.x - 12, y: r.y - 12, w: r.w + 24, h: r.h + 24, label: 'map' }, ...extraClear];
  const props = dressScene(rng, { bands: frameBands(), biomes: ['sand', 'reef', 'rock', 'mangrove', 'ice'], clear, fixed: [{ x: r.x, y: r.y, w: r.w, h: r.h }, { x: 0, y: 0, w: W, h: r.y - 16 }], count: [6, 10] });
  return { props, clear };
}

SCENES.menu = {
  id: 'menu', title: 'Menu', stage: 'Stage 2', duration: 4, loop: true, cue: 'title',
  prepare(day) {
    const frame = composeFrame(day.seed, 'menu', [{ x: 0, y: 0, w: W, h: MAP_RECT.y - 16, label: 'menu bar' }]);
    return { day, frame, fixed: [{ ...MAP_RECT }, { x: 0, y: 0, w: W, h: 76 }], mapCanvas: null };
  },
  draw(g, ctx, t) {
    drawDesk(g);
    rect(g, 'M', 0, 0, W, 76);
    rect(g, 'b', 0, 76, W, 4);
    drawChartFrame(g);
    if (!ctx.mapCanvas) ctx.mapCanvas = renderMap(ctx.day.map);
    g.drawImage(ctx.mapCanvas, MAP_RECT.x, MAP_RECT.y);
    drawProps(g, ctx.frame.props, t);
    drawText(g, 'MESSAGE IN A BOTTLE', 32, 22, { scale: 4, color: PAL.c, outline: PAL.k });
  },
};

SCENES.rounds = {
  id: 'rounds', title: 'Bottle rounds', stage: 'Stage 4', duration: 4, loop: true, cue: 'rounds',
  prepare(day) {
    const frame = composeFrame(day.seed, 'rounds', [{ x: 0, y: 0, w: W, h: MAP_RECT.y - 16, label: 'HUD' }]);
    return { day, frame, fixed: [{ ...MAP_RECT }, { x: 0, y: 0, w: W, h: 76 }], mapCanvas: null };
  },
  draw(g, ctx, t, { shake = 0, overlays = [] } = {}) {
    drawDesk(g);
    rect(g, 'M', 0, 0, W, 76);
    rect(g, 'b', 0, 76, W, 4);
    const dx = Math.round(shake ? Math.sin(t * 70) * 8 * shake : 0);
    g.save();
    g.translate(dx, 0);
    drawChartFrame(g);
    if (!ctx.mapCanvas) ctx.mapCanvas = renderMap(ctx.day.map);
    g.drawImage(ctx.mapCanvas, MAP_RECT.x, MAP_RECT.y);
    for (const o of overlays) {
      g.globalAlpha = o.alpha ?? 0.55;
      g.drawImage(o.canvas, MAP_RECT.x, MAP_RECT.y);
      g.globalAlpha = 1;
    }
    g.restore();
    drawProps(g, ctx.frame.props, t);
    drawText(g, `CHART OF THE ${ctx.day.puzzle.facts.sea.toUpperCase()}`, 640, 30, { scale: 3, color: PAL.B, outline: PAL.k, align: 'center' });
  },
};

function pickupLayout(day) {
  const rng = stream(day.seed, 'pickup-layout');
  const side = day.pickup.side;
  const spotX = Math.round(640 + rng.range(-140, 140));
  const startX = side === 'left' ? -60 : W + 60;
  const standX = spotX + (side === 'left' ? -36 : 36);
  return { side, spotX, startX, standX, walkY: 650, wadeY: SHORE + 30, bottleY: SHORE - 6 };
}

SCENES.pickup = {
  id: 'pickup', title: 'Pickup', stage: 'Stage 3', duration: PICKUP_LEN, loop: false, cue: 'pickup',
  prepare(day) {
    const L = pickupLayout(day);
    const pathX0 = Math.min(L.startX, L.standX) - 40, pathX1 = Math.max(L.startX, L.standX) + 40;
    const clear = [
      { x: pathX0, y: L.walkY - 104, w: pathX1 - pathX0, h: 112, label: 'explorer path' },
      { x: L.standX - 48, y: L.wadeY - 110, w: 96, h: L.walkY - L.wadeY + 120, label: 'explorer wade' },
      { x: L.spotX - 70, y: L.bottleY - 90, w: 140, h: 110, label: 'bottle' },
    ];
    const beach = composeBeach(day.seed, 'pickup', day.pickup.tag, { clear, fixed: clear });
    return { day, L, beach, clear, props: beach.props, fixed: beach.fixed };
  },
  draw(g, ctx, t) {
    const { L, beach } = ctx;
    drawSky(g, 'day');
    drawProps(g, beach.props.filter((p) => p.zone === 'sky'), t);
    drawSea(g, t, { top: HORIZON });
    drawBeachGround(g, beach, t);
    const flip = L.side === 'right';
    // Timeline: walk 0-4, wade 4-5.4, pick up 5.4-6.4, hold 6.4-end.
    const picked = t >= 5.9;
    if (!picked) {
      const by = L.bottleY + Math.round(Math.sin(t * 2.5) * 4);
      drawSprite(g, 'bottle', L.spotX, by, { scale: 4 });
      rect(g, 'a', L.spotX - 30, by - 14, 60, 14);
      rect(g, 'f', L.spotX - 30, by - 16, 60, 3);
    }
    if (t < 4) {
      const x = L.startX + (L.standX - L.startX) * ease(t / 4);
      drawExplorer(g, walkFrame(t), x, L.walkY, { flip });
    } else if (t < 5.4) {
      const y = L.walkY + (L.wadeY - L.walkY) * ease((t - 4) / 1.4);
      drawExplorer(g, walkFrame(t), L.standX, y, { flip, waterY: y < SHORE + 70 ? y - 30 : null });
    } else if (t < 6.4) {
      drawExplorer(g, 'wren_pickup', L.standX, L.wadeY, { flip, waterY: L.wadeY - 30 });
    } else {
      drawExplorer(g, 'wren_hold', L.standX, L.wadeY, { flip, waterY: L.wadeY - 30 });
      const hx = L.standX + (flip ? -20 : 20);
      drawSprite(g, 'bottle', hx, L.wadeY - 86, { scale: 3 });
    }
  },
};

function transitionLayout(day, fromId, toId, label) {
  const ship = { y: 432, clear: { x: -200, y: 320, w: W + 400, h: 124, label: 'ship lane' } };
  const fromTag = day.map.countries[fromId].tag, toTag = day.map.countries[toId].tag;
  const a = composeBeach(day.seed, `beach:${fromId}`, fromTag, { clear: [ship.clear], fixed: [ship.clear], shipLane: true, groundOnly: true });
  const b = composeBeach(day.seed, `beach:${toId}`, toTag, { clear: [ship.clear], fixed: [ship.clear], shipLane: true, groundOnly: true });
  const shared = composeShared(day.seed, label, { clear: [ship.clear], fixed: [ship.clear, ...a.fixed, ...a.props.map((p) => p.box), ...b.props.map((p) => p.box)] });
  return { ship, a, b, shared };
}

SCENES.transition = {
  id: 'transition', title: 'Transition', stage: 'Stage 4', duration: TRANSITION_LEN, loop: false, cue: 'rounds',
  prepare(day, { from = 0 } = {}) {
    const ids = [...day.bottles, day.treasure];
    const fromId = ids[from], toId = from < 2 ? ids[from + 1] : day.treasure;
    const T = transitionLayout(day, fromId, toId, `t${from}`);
    return { day, from, fromId, toId, ...T, layerA: null, layerB: null, props: [...T.shared, ...T.a.props, ...T.b.props], clear: [T.ship.clear], fixed: [T.ship.clear, ...T.a.fixed] };
  },
  draw(g, ctx, t) {
    const u = clamp01(t / TRANSITION_LEN);
    drawSky(g, 'day');
    drawProps(g, ctx.shared.filter((p) => p.zone === 'sky'), t);
    drawSea(g, t, { top: HORIZON });
    drawProps(g, ctx.shared.filter((p) => p.zone !== 'sky'), t);
    // Each beach's own layer, then a soft wipe from A to B.
    const layer = (beach, key) => {
      const cv = ctx[key] || (ctx[key] = makeCanvas(W, H));
      const lg = cv.getContext('2d');
      lg.clearRect(0, 0, W, H);
      drawBeachGround(lg, beach, t);
      return cv;
    };
    const A = layer(ctx.a, 'layerA'), B = layer(ctx.b, 'layerB');
    const edge = -240 + (W + 480) * ease(u);
    g.drawImage(A, 0, 0);
    const mk = ctx.maskCv || (ctx.maskCv = makeCanvas(W, H));
    const mg = mk.getContext('2d');
    mg.globalCompositeOperation = 'source-over';
    mg.clearRect(0, 0, W, H);
    mg.drawImage(B, 0, 0);
    mg.globalCompositeOperation = 'destination-in';
    const grad = mg.createLinearGradient(edge - 240, 0, edge, 0);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = grad;
    mg.fillRect(0, 0, W, H);
    mg.globalCompositeOperation = 'source-over';
    g.drawImage(mk, 0, 0);
    // The ship crosses the full width, its wake left on the water.
    const sx = -150 + (W + 300) * u;
    drawShip(g, sx, ctx.ship.y, t, { wakeFrom: -200 });
  },
};

function arrivalLayout(day) {
  const country = day.map.countries[day.treasure];
  const entry = entryFor(country);
  const lm = entry.landmarks[0];
  const landmark = { name: `lm_${lm.kind}`, x: 1040, y: HORIZON + 6, scale: 3 };
  const lmBox = spriteBox(landmark.name, landmark.x, landmark.y, 3);
  const path = { x: -80, y: 560, w: 760, h: 112, label: 'explorer path' };
  const chest = { x: 760, y: 660 };
  const chestBox = { ...spriteBox('chest_open', chest.x, chest.y, 5), label: 'chest' };
  const flagBox = { x: 24, y: 96, w: 420, h: 112, label: 'flag and name' };
  const clear = [path, { x: chestBox.x - 20, y: chestBox.y - 20, w: chestBox.w + 40, h: chestBox.h + 40, label: 'chest' }, flagBox, { ...lmBox, label: 'landmark' }];
  const beach = composeBeach(day.seed, 'arrival', country.tag, { clear, fixed: [path, chestBox, flagBox], extraFar: lmBox, island: { x0: 760, w: 560, h: 26 } });
  beach.landmark = landmark;
  return { country, entry, beach, chest, flag: flagFor(country.name), clear, props: beach.props, fixed: beach.fixed };
}

SCENES.arrival = {
  id: 'arrival', title: 'Arrival', stage: 'Stage 5', duration: ARRIVAL_LEN, loop: false, cue: 'arrival',
  prepare(day) { return { day, ...arrivalLayout(day) }; },
  draw(g, ctx, t) {
    const { beach, chest } = ctx;
    drawSky(g, 'day');
    drawProps(g, beach.props.filter((p) => p.zone === 'sky'), t);
    drawSea(g, t, { top: HORIZON });
    drawBeachGround(g, beach, t);
    drawSprite(g, t > 4.2 ? 'chest_open' : 'chest', chest.x, chest.y, { scale: 5 });
    if (t > 4.2) drawSprite(g, 'coins', chest.x + 70, chest.y, { scale: 4 });
    const x = -60 + 660 * ease(t / 3.6);
    if (t < 3.6) drawExplorer(g, walkFrame(t), x, 660);
    else drawExplorer(g, t > 4.2 && Math.floor(t * 3) % 2 ? 'wren_cheer' : 'wren_idle', 600, 660);
    // Flag and country name.
    const a = clamp01((t - 0.6) / 0.6);
    g.globalAlpha = a;
    drawFlag(g, ctx.flag, 40, 108, 96, 64);
    drawText(g, ctx.country.name.toUpperCase(), 160, 112, { scale: 5, color: PAL.c, outline: PAL.k });
    drawText(g, ctx.entry.title.toUpperCase(), 162, 164, { scale: 2, color: PAL.B, outline: PAL.k });
    g.globalAlpha = 1;
  },
};

function composePhoto(day, entry, i, tag) {
  const lm = entry.landmarks[i];
  const seed = day.seed;
  const rng = stream(seed, `photo:${i}`);
  return {
    landmark: lm,
    sprite: `lm_${lm.kind}`,
    lmX: Math.round(rng.range(380, 460)),
    wrenX: Math.round(rng.range(140, 220)),
    pose: i === 1 ? 'wren_reel' : i === 2 ? 'wren_cheer' : 'wren_idle',
    plants: [0, 1, 2].map(() => ({ name: rng.pick(['palm', 'palm_lean', 'conifer', 'conifer_small', 'cactus', 'mangrove', 'reeds', 'snow_shrub', 'dune_grass'].filter((n) => (SPRITES[n].region || []).includes(tag) || SPRITES[n].biomes.some((b) => TAG_BIOMES[tag].includes(b)))), x: Math.round(rng.range(30, 610)), flip: rng.chance(0.5) })),
    ground: TAG_BIOMES[tag][0],
  };
}

export const PHOTO = { x: 320, y: 96, w: 640, h: 400, border: 20 };

function drawPhoto(g, ctx, photo, t) {
  const P = PHOTO;
  rect(g, 'k', P.x - P.border - 4, P.y - P.border - 4, P.w + 2 * P.border + 8, P.h + 2 * P.border + 96);
  rect(g, 'c', P.x - P.border, P.y - P.border, P.w + 2 * P.border, P.h + 2 * P.border + 88);
  g.save();
  g.beginPath(); g.rect(P.x, P.y, P.w, P.h); g.clip();
  g.translate(P.x, P.y);
  bands(g, 0, 0, P.w, 240, ['j', 'J'], { step: 6 });
  bands(g, 0, 240, P.w, 70, ['t', 'a'], { step: 6 });
  const [base, speck] = GROUND[photo.ground];
  rect(g, 'f', 0, 304, P.w, 6);
  rect(g, base, 0, 310, P.w, 90);
  for (let i = 0; i < 40; i++) rect(g, speck, (i * 97) % P.w, 320 + ((i * 53) % 70), 4, 4);
  drawSprite(g, photo.sprite, photo.lmX, 300, { scale: 5 });
  for (const p of photo.plants.slice(0, 2)) drawSprite(g, p.name, p.x, 330, { scale: 3, flip: p.flip });
  drawSprite(g, photo.pose === 'wren_cheer' && Math.floor(t * 3) % 2 ? 'wren_idle' : photo.pose, photo.wrenX, 380, { scale: 4 });
  drawSprite(g, photo.plants[2].name, photo.plants[2].x, 410, { scale: 4, flip: photo.plants[2].flip });
  g.restore();
  // Caption, in the letter's hand.
  g.fillStyle = PAL.k;
  g.font = '26px "IM Fell English", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  wrapText(g, photo.landmark.caption, P.x + P.w / 2, P.y + P.h + 18, P.w - 20, 30);
  g.textAlign = 'left';
}

export function wrapText(g, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, cx, y); y += lh; line = w; }
    else line = test;
  }
  if (line) g.fillText(line, cx, y);
}

SCENES.reel = {
  id: 'reel', title: 'Photo reel', stage: 'Stage 5', duration: REEL_FRAME_LEN * 3, loop: false, cue: 'reel',
  prepare(day) {
    const A = arrivalLayout(day);
    const photos = [0, 1, 2].map((i) => composePhoto(day, A.entry, i, A.country.tag));
    const photoBox = { x: PHOTO.x - PHOTO.border - 4, y: PHOTO.y - PHOTO.border - 4, w: PHOTO.w + 2 * PHOTO.border + 8, h: PHOTO.h + 2 * PHOTO.border + 96, label: 'photo' };
    return { day, ...A, photos, fixed: [...A.fixed, photoBox] };
  },
  draw(g, ctx, t, { frame = null } = {}) {
    SCENES.arrival.draw(g, ctx, ARRIVAL_LEN + t);
    g.globalAlpha = 0.35; rect(g, 'z', 0, 0, W, H); g.globalAlpha = 1;
    const i = frame ?? Math.min(2, Math.floor(t / REEL_FRAME_LEN));
    drawPhoto(g, ctx, ctx.photos[i], t);
  },
};

function failureLayout(day) {
  const rng = stream(day.seed, 'failure');
  const harbour = [
    { name: 'lm_dock', x: 1010, y: 470, scale: 3 },
    { name: 'lm_hut', x: 1140, y: 400, scale: 3 },
    { name: 'lm_lighthouse', x: 1220, y: 330, scale: 3 },
  ];
  const ship = { y: 452, stopX: 760, clear: { x: -200, y: 330, w: 1100, h: 130, label: 'ship lane' } };
  const fixed = [ship.clear, ...harbour.map((h) => spriteBox(h.name, h.x, h.y, h.scale))];
  const beach = composeBeach(day.seed, 'harbour', 'conifers', { clear: [ship.clear, ...fixed.slice(1)], fixed, shipLane: true, island: { x0: 120, w: 520, h: 30 } });
  return { beach, harbour, ship, fixed: beach.fixed, props: beach.props, clear: [ship.clear], rng };
}

SCENES.failure = {
  id: 'failure', title: 'Failure ending', stage: 'Stage 5b', duration: FAILURE_LEN, loop: false, cue: 'rounds',
  prepare(day) { return { day, ...failureLayout(day) }; },
  draw(g, ctx, t) {
    const { beach, harbour, ship } = ctx;
    drawSky(g, 'dusk');
    drawProps(g, beach.props.filter((p) => p.zone === 'sky'), t);
    drawSea(g, t, { top: HORIZON + 30, kind: 'dusk' });
    drawFarIsland(g, beach);
    drawProps(g, beach.props.filter((p) => p.layer === 'far'), t);
    for (const h of harbour) drawSprite(g, h.name, h.x, h.y, { scale: h.scale });
    drawProps(g, beach.props.filter((p) => p.layer === 'mid' && p.zone === 'sea'), t);
    const u = clamp01(t / 4.5);
    const x = -150 + (ship.stopX + 150) * (1 - (1 - u) * (1 - u));
    const furl = clamp01((t - 4.8) / 1.6);
    drawShip(g, x, ship.y, t, { furl, wakeFrom: -200 });
    drawShoreAndRest(g, beach, t, 1);
    if (t > 6.4) drawText(g, 'HOME FOR TONIGHT', 640, 120, { scale: 5, color: PAL.c, outline: PAL.k, align: 'center' });
  },
};

export const SCENE_ORDER = ['title', 'menu', 'pickup', 'rounds', 'transition', 'arrival', 'reel', 'failure'];
