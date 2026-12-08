// Draws a generated map as a nautical chart, in palette colours only, with
// labels in the pixel font. Also places the chart's own dressing (waves,
// fish, a compass rose) on open sea, never over a country.
import { GW, GH, CELL, MAP_RECT } from './map.js';
import { PAL, makeCanvas, SPRITES } from './gfx.js';
import { drawText } from './font.js';
import { stream } from './rng.js';

export const LAND_CODES = {
  palms: ['g', 'l'],
  dunes: ['s', 'Y'],
  mangroves: ['o', 'd'],
  conifers: ['G', 'g'],
  ice: ['i', 'I'],
};

function seaDistance(map) {
  // Cells of sea: distance (in cells) to the nearest land, capped.
  const d = new Uint8Array(GW * GH).fill(255);
  const q = [];
  for (let i = 0; i < d.length; i++) if (map.owner[i] >= 0) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % GW, y = (c / GW) | 0;
    if (d[c] >= 40) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (d[j] > d[c] + 1) { d[j] = d[c] + 1; q.push(j); }
    }
  }
  return d;
}

function shadeOf(map) {
  // Two shades per tag, coloured so neighbours of the same tag differ.
  const shade = new Array(map.countries.length).fill(0);
  for (const c of map.countries) {
    const used = new Set(Object.keys(c.neighbors).map(Number).filter((n) => n < c.id && map.countries[n].tag === c.tag).map((n) => shade[n]));
    shade[c.id] = used.has(0) ? 1 : 0;
  }
  return shade;
}

export function renderMap(map, { labels = true, dressing = true } = {}) {
  const cv = makeCanvas(MAP_RECT.w, MAP_RECT.h);
  const g = cv.getContext('2d');
  const sd = seaDistance(map);
  const shade = shadeOf(map);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, o = map.owner[i];
    let code;
    if (o < 0) {
      const d = sd[i];
      code = d <= 1 ? 'f' : d <= 4 ? 'a' : d <= 14 ? 't' : 'T';
      if (d > 4 && d <= 14 && ((x * 3 + y * 7) % 23 === 0)) code = 'a';
    } else {
      const c = map.countries[o];
      code = LAND_CODES[c.tag][shade[o]];
      // Coast and borders.
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= GW || ny >= GH ? -1 : map.owner[ny * GW + nx];
      });
      if (nb.some((n) => n < 0)) code = 'k';
      else if (nb[0] !== o || nb[2] !== o) code = (x + y) % 2 ? 'M' : 'x';
    }
    g.fillStyle = PAL[code];
    g.fillRect(x * CELL, y * CELL, CELL, CELL);
  }
  // Chart grid lines over the sea only.
  g.fillStyle = PAL.t;
  for (let gx = 96; gx < MAP_RECT.w; gx += 192) for (let y = 0; y < GH; y++) if (map.owner[y * GW + ((gx / CELL) | 0)] < 0 && sd[y * GW + ((gx / CELL) | 0)] > 5 && y % 2) g.fillRect(gx, y * CELL, 1, CELL);
  for (let gy = 96; gy < MAP_RECT.h; gy += 192) for (let x = 0; x < GW; x++) if (map.owner[((gy / CELL) | 0) * GW + x] < 0 && sd[((gy / CELL) | 0) * GW + x] > 5 && x % 2) g.fillRect(x * CELL, gy, CELL, 1);
  if (dressing) for (const p of mapDressing(map, sd)) drawMapProp(g, p);
  if (labels) drawLabels(g, map);
  return cv;
}

export function drawLabels(g, map, { except = null } = {}) {
  for (const c of map.countries) {
    if (c.label.hidden || c.id === except) continue;
    drawText(g, c.label.text, c.label.x, c.label.y - (7 * c.label.scale) / 2, { scale: c.label.scale, color: PAL.c, outline: PAL.k, align: 'center' });
  }
}

// Sea props on the chart: boxes must sit on open sea (2 cells from land).
export function mapDressing(map, sd = seaDistance(map)) {
  const rng = stream(map.seed, 'chart-dressing');
  const props = [];
  const fits = (x, y, w, h) => {
    const x0 = Math.floor(x / CELL) - 2, y0 = Math.floor(y / CELL) - 2;
    const x1 = Math.floor((x + w) / CELL) + 2, y1 = Math.floor((y + h) / CELL) + 2;
    if (x0 < 0 || y0 < 0 || x1 >= GW || y1 >= GH) return false;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (map.owner[cy * GW + cx] >= 0) return false;
    return !props.some((p) => x < p.x + p.w + 8 && x + w + 8 > p.x && y < p.y + p.h + 8 && y + h + 8 > p.y);
  };
  // Compass rose in the emptiest corner.
  for (const [cx, cy] of [[70, 70], [MAP_RECT.w - 70, MAP_RECT.h - 70], [MAP_RECT.w - 70, 70], [70, MAP_RECT.h - 70]]) {
    if (fits(cx - 34, cy - 34, 68, 68)) { props.push({ name: 'compass', x: cx - 34, y: cy - 34, w: 68, h: 68 }); break; }
  }
  const names = ['wave', 'wave', 'fish1', 'fish2', 'ship', 'buoy', 'ripple'];
  for (let t = 0; t < 400 && props.length < 18; t++) {
    const name = rng.pick(names);
    const s = SPRITES[name];
    const scale = name === 'ship' ? 1 : 2;
    const w = s.w * scale, h = s.h * scale;
    const x = Math.round(rng.range(0, MAP_RECT.w - w)), y = Math.round(rng.range(0, MAP_RECT.h - h));
    if (fits(x, y, w, h)) props.push({ name, x, y, w, h, scale, flip: rng.chance(0.5) });
  }
  return props;
}

function drawMapProp(g, p) {
  if (p.name === 'compass') {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    g.fillStyle = PAL.f;
    for (let a = 0; a < 16; a++) {
      const r = a % 4 === 0 ? 32 : a % 2 === 0 ? 20 : 12;
      const ang = (a / 16) * Math.PI * 2;
      for (let s = 0; s < r; s += 2) g.fillRect(Math.round(cx + Math.cos(ang) * s), Math.round(cy + Math.sin(ang) * s), 2, 2);
    }
    g.fillStyle = PAL.b; g.fillRect(cx - 3, cy - 3, 6, 6);
    drawText(g, 'N', cx, cy - 46, { scale: 2, color: PAL.c, outline: PAL.k, align: 'center' });
    return;
  }
  const s = SPRITES[p.name];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const ch = s.rows[y][x];
    if (ch === '.') continue;
    g.fillStyle = PAL[ch];
    g.fillRect(p.x + (p.flip ? s.w - 1 - x : x) * p.scale, p.y + y * p.scale, p.scale, p.scale);
  }
}

// A country's silhouette in one colour (cached), for hover and flashes.
const overlayCache = new Map();
export function countryOverlay(map, id, code) {
  const key = `${map.seed}|${id}|${code}`;
  if (overlayCache.has(key)) return overlayCache.get(key);
  const cv = makeCanvas(MAP_RECT.w, MAP_RECT.h);
  const g = cv.getContext('2d');
  g.fillStyle = PAL[code];
  for (let i = 0; i < map.owner.length; i++) if (map.owner[i] === id) g.fillRect((i % GW) * CELL, ((i / GW) | 0) * CELL, CELL, CELL);
  overlayCache.set(key, cv);
  return cv;
}
