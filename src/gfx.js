// Sprite drawing: text grids become small canvases once, then blit with
// nearest-neighbour scaling so pixels stay crisp.
import { SPRITE_DATA } from './sprite-data.js';

export const PAL = SPRITE_DATA.palette;
export const SPRITES = SPRITE_DATA.sprites;
export const W = 1280, H = 720;

const cache = new Map();

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export { makeCanvas };

export function spriteCanvas(name, flip = false) {
  const key = name + (flip ? '|f' : '');
  if (cache.has(key)) return cache.get(key);
  const s = SPRITES[name];
  if (!s) throw new Error(`unknown sprite ${name}`);
  const c = makeCanvas(s.w, s.h);
  const g = c.getContext('2d');
  for (let y = 0; y < s.h; y++) {
    const row = s.rows[y];
    for (let x = 0; x < s.w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      g.fillStyle = PAL[ch];
      g.fillRect(flip ? s.w - 1 - x : x, y, 1, 1);
    }
  }
  cache.set(key, c);
  return c;
}

// The viewer's scene scan sets VIEW.record to a Set to list sprites drawn;
// VIEW.hiddenLayers hides dressing layers (far, mid, near).
export const VIEW = { record: null, hiddenLayers: new Set() };

// (x, y) is the sprite's bottom centre unless anchor says otherwise.
export function drawSprite(g, name, x, y, { scale = 4, flip = false, anchor = 'bottom', alpha = 1, clipTop = 0 } = {}) {
  const s = SPRITES[name];
  if (VIEW.record) VIEW.record.add(name);
  const c = spriteCanvas(name, flip);
  const w = s.w * scale, h = s.h * scale;
  let dx = Math.round(x - w / 2), dy = Math.round(anchor === 'bottom' ? y - h : anchor === 'center' ? y - h / 2 : y);
  if (anchor === 'topleft') dx = Math.round(x);
  const prev = g.globalAlpha;
  g.globalAlpha = prev * alpha;
  g.imageSmoothingEnabled = false;
  const sy = Math.floor(clipTop * s.h);
  g.drawImage(c, 0, sy, s.w, s.h - sy, dx, dy + sy * scale, w, h - sy * scale);
  g.globalAlpha = prev;
  return { x: dx, y: dy, w, h };
}

export function spriteBox(name, x, y, scale = 4, anchor = 'bottom') {
  const s = SPRITES[name];
  const w = s.w * scale, h = s.h * scale;
  return { x: Math.round(x - w / 2), y: Math.round(anchor === 'bottom' ? y - h : anchor === 'center' ? y - h / 2 : y), w, h };
}

// Banded, dithered gradient between palette colours (no smooth gradients:
// every pixel stays a palette colour).
export function bands(g, x, y, w, h, codes, { step = 4, dither = true } = {}) {
  const n = codes.length;
  for (let yy = 0; yy < h; yy += step) {
    const t = (yy / h) * (n - 1);
    const i = Math.min(n - 2, Math.floor(t));
    const f = t - i;
    g.fillStyle = PAL[codes[i]];
    g.fillRect(x, y + yy, w, step);
    if (dither && f > 0.5 && n > 1) {
      g.fillStyle = PAL[codes[i + 1]];
      for (let xx = (yy / step) % 2 ? 0 : step; xx < w; xx += step * 2) g.fillRect(x + xx, y + yy, step, step);
    }
  }
}

export function rect(g, code, x, y, w, h) {
  g.fillStyle = PAL[code];
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
