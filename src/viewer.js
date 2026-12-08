// Message in a Bottle viewer. The catalogue is built from the game's own
// code every load: scenes from the scene registry, sprites from the sprite
// data, days from the generators, lore from the lore bank, sections from the
// brief. Comments live in this browser and export as one JSON file.
import { todayKey, shiftDay, hashString } from './rng.js';
import { makeDay } from './day.js';
import { SCENES } from './scenes.js';
import { SPRITES, PAL, spriteCanvas, VIEW, makeCanvas } from './gfx.js';
import { MAP_RECT, mapChecks, generateMap, SIZE_RULE } from './map.js';
import { renderMap } from './maprender.js';
import { checkShape, checkReject, syllableCount, generateName, STYLES } from './names.js';
import { puzzleChecks, matchingNames, buildPuzzle, FRAMES } from './quotes.js';
import { LORE, entryFor } from './lore.js';
import { BRIEF } from './brief-data.js';
import { dressingChecks, largestGap } from './dress.js';
import { CUES, STINGERS, RENDERED, SHANTY_INSTRUMENTS, Music } from './music.js';
import { MUSIC_KEYS } from './day.js';

{
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } },
  };
  const KEYS = { comments: 'miab-viewer-comments-v1', seen: 'miab-viewer-seen-v1', folds: 'miab-viewer-folds-v1' };
  const today = todayKey();
  const DAYS = Array.from({ length: 7 }, (_, i) => shiftDay(today, -i));
  const main = $('#main'), tree = $('#tree'), toolNote = $('#tool-note');
  const music = new Music();
  let soundOn = false;

  // ---------- catalogue ----------
  const folders = [];
  const items = new Map();
  const folderOf = new Map();
  function folder(id, title, note) { const f = { id, title, note, items: [] }; folders.push(f); folderOf.set(id, f); return f; }
  function item(f, it) { it.folder = f.id; it.state = it.state || {}; f.items.push(it); items.set(it.id, it); return it; }
  const src = (fn) => (typeof fn === 'function' ? fn.toString() : JSON.stringify(fn));
  const ver = (...parts) => hashString(parts.map(src).join('|')).toString(36);

  const STAGES = [
    ['title', 'Stage 1 · Opening animation'],
    ['menu', 'Stage 2 · Menu'],
    ['pickup', 'Stage 3 · Pickup scene'],
    ['rounds', 'Stage 4 · Bottle rounds'],
    ['transition', 'Stage 4 · Transition between rounds'],
    ['arrival', 'Stage 5 · Arrival'],
    ['reel', 'Stage 5 · Photo reel'],
    ['failure', 'Stage 5b · Failure ending'],
  ];

  function build() {
    const fStages = folder('stages', 'Stages 1 to 5', 'Each scene as the game draws it, for any day and any moment. The cue named under each is the loop it plays.');
    for (const [id, title] of STAGES) {
      const S = SCENES[id];
      item(fStages, { id: `stage-${id}`, title, kind: 'scene', scene: id, version: ver(S.prepare, S.draw), state: { day: today, t: S.duration / 2, from: 0, frame: 0 } });
    }
    item(fStages, { id: 'play', title: 'Play the game (practice)', kind: 'play', version: ver('play') });

    const fScenes = folder('scenes', 'Scenes and dressing', 'Dressing layers switch on and off. Red boxes are clear zones; the bar shows the tallest empty band against the one-fifth limit.');
    for (const [id, title] of STAGES) {
      const S = SCENES[id];
      item(fScenes, { id: `scene-${id}`, title: title.split(' · ')[1], kind: 'dressing', scene: id, version: ver(S.prepare, S.draw), state: { day: today, t: S.duration / 2, from: 0, frame: 0, far: true, mid: true, near: true, zones: true } });
    }

    const fNames = folder('names', 'Country names', 'The day\'s generated names with the shape rules and reject list checked.');
    for (const d of DAYS) item(fNames, { id: `names-${d}`, title: d === today ? `${d} (today)` : d, kind: 'names', day: d, version: ver(generateName, STYLES, d) });

    const fMaps = folder('maps', 'Maps', 'Overlays show each country\'s inscribed circle (10 px rule) and its largest square hit area (24 px rule).');
    for (const d of DAYS) item(fMaps, { id: `map-${d}`, title: d === today ? `${d} (today)` : d, kind: 'map', day: d, version: ver(generateMap, d), state: { circles: false, squares: false, bottles: true } });

    const fQuotes = folder('quotes', 'Quotes and blanks', 'The day\'s letter, its three fragments and their patterns, with the uniqueness check.');
    for (const d of DAYS) item(fQuotes, { id: `quote-${d}`, title: d === today ? `${d} (today)` : d, kind: 'quote', day: d, version: ver(buildPuzzle, FRAMES, d) });

    const fSprites = folder('sprites', 'Sprites', 'Every sprite from the sprite data. Names ending 1/2 play as one animated item.');
    item(fSprites, { id: 'sprite-palette', title: 'Palette', kind: 'palette', version: ver(PAL) });
    const done = new Set();
    for (const name of Object.keys(SPRITES)) {
      if (done.has(name)) continue;
      const m = name.match(/^(.*?)([12AB])$/);
      let frames = [name];
      if (m) {
        const sib = Object.keys(SPRITES).filter((n) => n.startsWith(m[1]) && /^[12AB]$/.test(n.slice(m[1].length)));
        if (sib.length > 1) frames = sib.sort();
      }
      frames.forEach((n) => done.add(n));
      const title = frames.length > 1 ? `${m[1].replace(/_$/, '')} (${frames.length} frames)` : name;
      item(fSprites, { id: `sprite-${slug(frames.length > 1 ? m[1] : name)}`, title, kind: 'sprite', frames, version: ver(frames.map((n) => SPRITES[n])), state: { frame: 0, flip: false } });
    }

    const fMusic = folder('music', 'Music', 'Composed loops only. Each cue is a compose.py score rendered on sampled instruments by the music-production skill, in four keys; the day seed picks one. None are rendered yet.');
    for (const [id, c] of Object.entries(CUES)) for (const k of MUSIC_KEYS) item(fMusic, { id: `music-${id}-${slug(k)}`, title: `${c.scene} · ${k}`, kind: 'music', cue: id, key: k, version: ver(c, RENDERED.cues[id]?.[k] || '') });
    for (const [id, label] of Object.entries(STINGERS)) item(fMusic, { id: `stinger-${id}`, title: `Stinger · ${label}`, kind: 'stinger', stinger: id, version: ver(label, RENDERED.stingers[id] || '') });

    const fLore = folder('lore', 'Lore', 'The lore bank: the explorer, the story, 40+ places and the generic region entries.');
    item(fLore, { id: 'lore-wren', title: 'Captain Wren Halloway · voice guide', kind: 'md', md: LORE.protagonist.guide, version: ver(LORE.protagonist.guide) });
    item(fLore, { id: 'lore-story', title: 'Story', kind: 'md', md: LORE.story, version: ver(LORE.story) });
    for (const e of LORE.entries) item(fLore, { id: `lore-${e.id}`, title: e.title, kind: 'lore', entry: e, version: ver(e) });
    for (const e of Object.values(LORE.generic)) item(fLore, { id: `lore-${e.id}`, title: `Generic · ${e.title}`, kind: 'lore', entry: e, version: ver(e) });

    const fBrief = folder('brief', 'Brief', 'The build brief, one item per section, so comments can point at a section.');
    for (const sec of briefSections()) item(fBrief, { id: `brief-${sec.slug}`, title: sec.title, kind: 'md', md: sec.md, version: ver(sec.md), depth: sec.depth });

    const fChecks = folder('checks', 'Rule checks', 'The acceptance checks run live in this page over 50 seeds.');
    item(fChecks, { id: 'check-maps', title: 'Maps, names and patterns · 50 seeds', kind: 'check', check: 'gen', version: ver(generateMap, buildPuzzle, generateName) });
    item(fChecks, { id: 'check-dressing', title: 'Scene dressing · 10 days', kind: 'check', check: 'dress', version: ver(dressingChecks, SCENES.pickup.prepare) });
  }

  function briefSections() {
    const out = [];
    let cur = null;
    const used = new Set();
    for (const line of BRIEF.split('\n')) {
      const h = line.match(/^(#{2,4})\s+(.*)$/);
      if (h) {
        let s = slug(h[2]);
        while (used.has(s)) s += '-x';
        used.add(s);
        cur = { title: h[2], depth: h[1].length, slug: s, md: line + '\n' };
        out.push(cur);
      } else if (cur) cur.md += line + '\n';
      else {
        if (!out.length) { cur = { title: 'Introduction', depth: 2, slug: 'introduction', md: '' }; out.push(cur); used.add('introduction'); }
      }
    }
    return out;
  }

  // ---------- comments ----------
  const comments = () => store.get(KEYS.comments, []);
  const saveComments = (list) => store.set(KEYS.comments, list);
  const countFor = (id) => comments().filter((c) => c.itemId === id && c.status !== 'resolved').length;

  // ---------- new since you last looked ----------
  const seenBefore = store.get(KEYS.seen, null);
  const isNew = new Set();

  // ---------- sidebar ----------
  let current = null;
  function renderTree() {
    const folds = store.get(KEYS.folds, { stages: true });
    const virt = [];
    if (isNew.size) virt.push({ id: 'new', title: 'New since you last looked', items: [...isNew].map((id) => items.get(id)).filter(Boolean) });
    const commented = [...new Set(comments().map((c) => c.itemId))].map((id) => items.get(id)).filter(Boolean);
    if (commented.length) virt.push({ id: 'commented', title: 'Commented on', items: commented });
    const q = $('#find').value.trim().toLowerCase();
    if (q) virt.unshift({ id: 'found', title: `Found: “${q}”`, items: [...items.values()].filter((i) => i.title.toLowerCase().includes(q) || i.id.includes(q)) });
    tree.innerHTML = [...virt, ...folders].map((f) => {
      const open = f.id === 'found' || folds[f.id];
      const lis = f.items.map((it) => {
        const n = countFor(it.id);
        return `<li><a href="#${it.id}" ${current === it.id ? 'aria-current="true"' : ''}><span>${esc(it.title)}</span>${isNew.has(it.id) ? '<span class="badge">new</span>' : ''}${n ? `<span class="badge c">${n}</span>` : ''}</a></li>`;
      }).join('');
      return `<div class="fold${open ? ' open' : ''}" data-f="${f.id}"><button type="button" aria-expanded="${open ? 'true' : 'false'}"><span>${esc(f.title)}</span><span class="count">${f.items.length}</span></button><ul>${lis}<li><a href="#folder-${f.id}"><span>Open folder</span></a></li></ul></div>`;
    }).join('');
    tree.querySelectorAll('.fold > button').forEach((b) => b.addEventListener('click', () => {
      const el = b.parentElement, id = el.dataset.f;
      const fl = store.get(KEYS.folds, { stages: true });
      fl[id] = !el.classList.contains('open');
      store.set(KEYS.folds, fl);
      el.classList.toggle('open');
      b.setAttribute('aria-expanded', el.classList.contains('open'));
    }));
  }
  $('#find').addEventListener('input', renderTree);

  // ---------- routing ----------
  function route() {
    const h = location.hash.slice(1);
    stopPlayers();
    if (h.startsWith('folder-')) renderFolder(h.slice(7));
    else if (items.has(h)) renderItem(items.get(h));
    else renderHome();
    renderTree();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // ---------- players and thumbnails ----------
  let players = [];
  function stopPlayers() { players.forEach((p) => { p.stop = true; }); players = []; }
  const sceneCtx = new Map();
  function prepared(sceneId, day, from = 0) {
    const key = `${sceneId}|${day}|${from}`;
    if (!sceneCtx.has(key)) sceneCtx.set(key, SCENES[sceneId].prepare(makeDay(day), { from }));
    return sceneCtx.get(key);
  }
  function drawScene(g, it, s) {
    const S = SCENES[it.scene];
    const ctx = prepared(it.scene, s.day, s.from);
    g.imageSmoothingEnabled = false;
    if (it.scene === 'rounds') S.draw(g, ctx, s.t, {});
    else if (it.scene === 'reel') S.draw(g, ctx, s.t, { frame: s.frame });
    else S.draw(g, ctx, s.t);
    return ctx;
  }

  const thumbQueue = [];
  let thumbBusy = false;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); thumbQueue.push(e.target); }
    pumpThumbs();
  }, { rootMargin: '200px' });
  function pumpThumbs() {
    if (thumbBusy || !thumbQueue.length) return;
    thumbBusy = true;
    setTimeout(() => {
      const cv = thumbQueue.shift();
      try { drawThumb(cv, items.get(cv.dataset.item)); } catch (err) { console.warn('thumb', err); }
      thumbBusy = false;
      pumpThumbs();
    }, 16);
  }
  function drawThumb(cv, it) {
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (it.kind === 'scene' || it.kind === 'dressing') {
      const big = makeCanvas(1280, 720);
      drawScene(big.getContext('2d'), it, it.state);
      g.drawImage(big, 0, 0, cv.width, cv.height);
    } else if (it.kind === 'map' || it.kind === 'names' || it.kind === 'quote') {
      const day = makeDay(it.day);
      const m = mapCanvas(day);
      g.fillStyle = PAL.T; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(m, 0, (cv.height - cv.width / 2) / 2, cv.width, cv.width / 2);
    } else if (it.kind === 'sprite') {
      const s = SPRITES[it.frames[0]];
      const k = Math.max(1, Math.floor(Math.min((cv.width - 20) / s.w, (cv.height - 20) / s.h)));
      g.drawImage(spriteCanvas(it.frames[0]), (cv.width - s.w * k) / 2, (cv.height - s.h * k) / 2, s.w * k, s.h * k);
    } else if (it.kind === 'lore') {
      const lm = SPRITES[`lm_${it.entry.landmarks[0].kind}`];
      const k = Math.floor(Math.min((cv.width - 20) / lm.w, (cv.height - 20) / lm.h));
      g.drawImage(spriteCanvas(`lm_${it.entry.landmarks[0].kind}`), (cv.width - lm.w * k) / 2, (cv.height - lm.h * k) / 2, lm.w * k, lm.h * k);
    } else {
      g.fillStyle = PAL.c; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = PAL.m; g.font = '600 18px "Pixelify Sans", sans-serif'; g.textAlign = 'center';
      g.fillText(it.kind === 'music' || it.kind === 'stinger' ? '♪ not rendered yet' : it.kind, cv.width / 2, cv.height / 2);
    }
  }
  const mapCache = new Map();
  function mapCanvas(day) {
    if (!mapCache.has(day.dateKey)) mapCache.set(day.dateKey, renderMap(day.map));
    return mapCache.get(day.dateKey);
  }

  // ---------- views ----------
  function shell(it, bodyHtml) {
    const f = folderOf.get(it.folder);
    const idx = f.items.indexOf(it);
    const prev = f.items[idx - 1], next = f.items[idx + 1];
    main.innerHTML = `<div class="crumbs"><span class="path"><a href="#folder-${f.id}">${esc(f.title)}</a> · ${idx + 1} of ${f.items.length}</span><span class="nav"><button type="button" id="prev" ${prev ? '' : 'disabled'}>← Prev</button><button type="button" id="next" ${next ? '' : 'disabled'}>Next →</button></span></div>
      <div class="head"><h2>${esc(it.title)}</h2>${isNew.has(it.id) ? '<span class="badge">new since you last looked</span>' : ''}<span class="ver">version ${esc(it.version)}</span></div>
      <div class="item"><div class="stage" id="body">${bodyHtml}</div><aside class="thread" id="thread"></aside></div>`;
    $('#prev').addEventListener('click', () => { location.hash = prev.id; });
    $('#next').addEventListener('click', () => { location.hash = next.id; });
    renderThread(it.id, it);
    return $('#body');
  }

  function renderItem(it) {
    current = it.id;
    const view = VIEWS[it.kind];
    view(it);
  }

  const VIEWS = {};

  function dayPicker(value, id = 'day') {
    const opts = [...new Set([...DAYS, value])].sort().reverse().map((d) => `<option value="${d}" ${d === value ? 'selected' : ''}>${d}${d === today ? ' (today)' : ''}</option>`).join('');
    return `<label>Day <select id="${id}">${opts}</select></label><label><span class="sr">Any date</span><input type="date" id="${id}-any" value="${value}"></label>`;
  }

  function scenePlayer(it, { dressing = false } = {}) {
    const S = SCENES[it.scene];
    const s = it.state;
    const fromSel = it.scene === 'transition' ? `<label>Leg <select id="from">${['Bottle 1 to 2', 'Bottle 2 to 3', 'Bottle 3 to treasure'].map((l, i) => `<option value="${i}" ${s.from === i ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : '';
    const frameSel = it.scene === 'reel' ? `<label>Photo <select id="frame">${[0, 1, 2].map((i) => `<option value="${i}" ${s.frame === i ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>` : '';
    const layers = dressing ? ['far', 'mid', 'near'].map((l) => `<label><input type="checkbox" data-layer="${l}" ${s[l] ? 'checked' : ''}> ${l}</label>`).join('') + `<label><input type="checkbox" id="zones" ${s.zones ? 'checked' : ''}> clear zones</label>` : '';
    const html = `<div class="screen"><canvas width="1280" height="720"></canvas></div>
      <div class="controls">${dayPicker(s.day)}${fromSel}${frameSel}<button type="button" id="play" aria-pressed="false">Play</button><label><span class="sr">Time</span><input type="range" id="t" min="0" max="${S.duration}" step="0.05" value="${s.t}"></label><span class="t" id="tl">${s.t.toFixed(2)} s</span>${layers}</div>`;
    const body = shell(it, html + '<div id="info"></div>');
    const cv = $('canvas', body), g = cv.getContext('2d');
    const player = { stop: false, playing: false };
    players.push(player);
    const paint = () => {
      VIEW.hiddenLayers = new Set(dressing ? ['far', 'mid', 'near'].filter((l) => !s[l]) : []);
      const ctx = drawScene(g, it, s);
      VIEW.hiddenLayers = new Set();
      if (dressing && s.zones) {
        for (const z of ctx.clear || ctx.frame?.clear || []) { g.strokeStyle = '#ff2e2e'; g.lineWidth = 3; g.setLineDash([10, 6]); g.strokeRect(z.x, z.y, z.w, z.h); }
        g.setLineDash([]);
      }
      $('#tl').textContent = `${s.t.toFixed(2)} s`;
      $('#t').value = s.t;
    };
    const loop = (now) => {
      if (player.stop || !cv.isConnected) return;
      if (player.playing) {
        s.t += (now - (player.last || now)) / 1000;
        if (s.t > S.duration) s.t = S.loop ? s.t % S.duration : 0;
      }
      player.last = now;
      paint();
      if (player.playing) requestAnimationFrame(loop);
    };
    const setDay = (d) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { s.day = d; $('#info').innerHTML = ''; paint(); info(); } };
    $('#day').addEventListener('change', (e) => setDay(e.target.value));
    $('#day-any').addEventListener('change', (e) => setDay(e.target.value));
    $('#from')?.addEventListener('change', (e) => { s.from = Number(e.target.value); paint(); info(); });
    $('#frame')?.addEventListener('change', (e) => { s.frame = Number(e.target.value); paint(); });
    $('#t').addEventListener('input', (e) => { s.t = Number(e.target.value); paint(); });
    body.querySelectorAll('[data-layer]').forEach((c) => c.addEventListener('change', () => { s[c.dataset.layer] = c.checked; paint(); }));
    $('#zones')?.addEventListener('change', (e) => { s.zones = e.target.checked; paint(); });
    $('#play').addEventListener('click', (e) => {
      player.playing = !player.playing;
      e.target.setAttribute('aria-pressed', player.playing);
      e.target.textContent = player.playing ? 'Pause' : 'Play';
      player.last = performance.now();
      if (player.playing) requestAnimationFrame(loop);
    });
    const info = () => (dressing ? dressingInfo(it, s) : stageInfo(it, s));
    paint();
    info();
  }

  function stageInfo(it, s) {
    const S = SCENES[it.scene];
    const day = makeDay(s.day);
    const cue = CUES[S.cue];
    let extra = '';
    if (it.scene === 'rounds') {
      extra = `<h3>Bottle 1 fragment as the reader shows it</h3>${fragmentHtml(day.puzzle.fragments[0])}`;
    }
    $('#info').innerHTML = `<div class="facts"><div class="fact"><b>${S.duration}s</b><span>${S.loop ? 'loop length' : 'scene length'}</span></div><div class="fact"><b>${esc(S.cue)}</b><span>music cue · ${esc(cue?.feel || '')}</span></div><div class="fact"><b>${esc(day.musicKey)}</b><span>key the day seed picks</span></div><div class="fact"><b>${RENDERED.cues[S.cue] ? 'rendered' : 'silent'}</b><span>loop status</span></div></div>${extra}<p class="note">Item note: ${soundOn ? (RENDERED.cues[S.cue] ? `playing ${esc(S.cue)} in ${esc(day.musicKey)}` : `sound is on, but the ${esc(S.cue)} loop is not rendered yet, so nothing plays`) : 'sound is off'}.</p>`;
  }

  // Scene scan: render the scene in steps and list every sprite it draws.
  const scanCache = new Map();
  function scanScene(it, s) {
    const key = `${it.scene}|${s.day}|${s.from}`;
    if (scanCache.has(key)) return scanCache.get(key);
    const S = SCENES[it.scene];
    const cv = makeCanvas(1280, 720), g = cv.getContext('2d', { willReadFrequently: true });
    const set = new Set();
    VIEW.record = set;
    const colours = new Set();
    let off = 0;
    const palHex = new Set(Object.values(PAL).map((h) => h.toLowerCase()));
    const steps = Math.max(4, Math.ceil(S.duration / 1.5));
    for (let i = 0; i <= steps; i++) {
      drawScene(g, it, { ...s, t: (S.duration * i) / steps, frame: i % 3 });
      if (i === Math.floor(steps / 2)) {
        const d = g.getImageData(0, 0, 1280, 720).data;
        for (let p = 0; p < d.length; p += 16) {
          const hex = '#' + [d[p], d[p + 1], d[p + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
          if (palHex.has(hex)) colours.add(hex); else off++;
        }
      }
    }
    VIEW.record = null;
    const res = { sprites: [...set].sort(), colours: [...colours], off };
    scanCache.set(key, res);
    return res;
  }

  function dressingInfo(it, s) {
    const ctx = prepared(it.scene, s.day, s.from);
    let props = ctx.props, clear = ctx.clear || [], fixed = ctx.fixed || [];
    if (it.scene === 'menu' || it.scene === 'rounds') { props = ctx.frame.props; clear = ctx.frame.clear; }
    if (it.scene === 'transition') props = [...ctx.shared, ...ctx.a.props];
    if (it.scene === 'title') props = ctx.drifters.map((d) => ({ layer: d.layer, name: d.name, box: { x: d.x0 - 20, y: d.y - 40, w: 40, h: 40 } }));
    const probs = it.scene === 'title' ? [] : dressingChecks(props, { clear, fixed });
    const gap = largestGap([...props.map((p) => p.box), ...fixed], 720);
    const byLayer = ['far', 'mid', 'near'].map((l) => `${l}: ${props.filter((p) => p.layer === l).length}`).join(' · ');
    const scan = scanScene(it, s);
    $('#info').innerHTML = `<div class="facts"><div class="fact"><b class="${probs.length ? 'fail' : 'pass'}">${probs.length ? 'Fails' : 'Passes'}</b><span>dressing check</span></div><div class="fact"><b>${props.length}</b><span>props · ${byLayer}</span></div><div class="fact"><b>${gap.size}px</b><span>tallest empty band (limit ${720 / 5}px)</span></div><div class="fact"><b class="${scan.colours.length > 24 ? 'fail' : 'pass'}">${scan.colours.length}</b><span>palette colours in one frame (target 16 to 24)</span></div></div>
      ${probs.length ? `<p class="fail">${probs.map(esc).join('<br>')}</p>` : ''}
      <h3>Sprites this scene draws (scene scan)</h3><div class="chips">${scan.sprites.map((n) => `<span>${esc(n)}</span>`).join('')}</div>
      <h3>Colours</h3><div class="swatches">${scan.colours.map((c) => `<span style="background:${c}" title="${c}"></span>`).join('')}</div>
      <p class="note">${scan.off ? `${scan.off} sampled pixels are blends or text, not palette colours.` : 'Every sampled pixel is a palette colour.'}</p>`;
  }

  VIEWS.scene = (it) => scenePlayer(it);
  VIEWS.dressing = (it) => scenePlayer(it, { dressing: true });

  VIEWS.play = (it) => {
    shell(it, `<div class="screen"><iframe src="game.html#practice" title="Message in a Bottle, practice mode" loading="lazy"></iframe></div><p class="note">Practice mode: runs here are not logged, so the day can be replayed. The real game allows one voyage per day. <a href="game.html">Open the game on its own</a>.</p>`);
  };

  function fragmentHtml(f) {
    const tiles = [...f.name].map((ch, i) => `<span class="${f.shown[i] ? '' : 'blank'}">${f.shown[i] ? esc(ch.toUpperCase()) : ''}</span>`).join('');
    return `<p class="letter">${esc(f.text.slice(0, f.nameStart))}<span class="tiles">${tiles}</span>${esc(f.text.slice(f.nameEnd))}</p>`;
  }

  VIEWS.names = (it) => {
    const s = it.state; s.day = s.day || it.day;
    const body = shell(it, `<div class="controls">${dayPicker(s.day)}</div><div id="info"></div>`);
    const paint = () => {
      const day = makeDay(s.day);
      const names = day.map.countries.map((c) => c.name);
      const rows = day.map.countries.map((c) => {
        const fails = [...checkShape(c.name), ...checkReject(c.name, names.filter((n) => n !== c.name))];
        return `<tr><td>${esc(c.name)}</td><td>${esc(c.tag)}</td><td class="num">${c.name.length}</td><td class="num">${syllableCount(c.name)}</td><td class="${fails.length ? 'fail' : 'pass'}">${fails.length ? esc(fails.join(', ')) : 'pass'}</td></tr>`;
      }).join('');
      const bad = day.map.countries.filter((c) => checkShape(c.name).length || checkReject(c.name, names.filter((n) => n !== c.name)).length).length;
      $('#info', body).innerHTML = `<div class="facts"><div class="fact"><b>${names.length}</b><span>names</span></div><div class="fact"><b class="${bad ? 'fail' : 'pass'}">${bad}</b><span>rule failures</span></div><div class="fact"><b>${new Set(names.map((n) => n.slice(0, 3).toLowerCase())).size}</b><span>distinct first-three prefixes</span></div></div><p class="note">Read them aloud: the brief's test is that under 1 in 5 sound unpronounceable or silly. Comment on any that do.</p><div class="scroll"><table class="data"><thead><tr><th>Name</th><th>Region</th><th class="num">Letters</th><th class="num">Syllables</th><th>Rules</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    };
    const set = (d) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { s.day = d; paint(); } };
    $('#day').addEventListener('change', (e) => set(e.target.value));
    $('#day-any').addEventListener('change', (e) => set(e.target.value));
    paint();
  };

  VIEWS.map = (it) => {
    const s = it.state; s.day = s.day || it.day;
    const opts = [['circles', 'Inscribed circles'], ['squares', '24 px hit squares'], ['bottles', 'Bottle countries']].map(([k, l]) => `<label><input type="checkbox" data-o="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`).join('');
    const body = shell(it, `<div class="screen" style="aspect-ratio:2/1"><canvas width="1152" height="576"></canvas></div><div class="controls">${dayPicker(s.day)}${opts}</div><div id="info"></div>`);
    const cv = $('canvas', body), g = cv.getContext('2d');
    const paint = () => {
      const day = makeDay(s.day);
      g.imageSmoothingEnabled = false;
      g.drawImage(mapCanvas(day), 0, 0);
      for (const c of day.map.countries) {
        if (s.circles) { g.strokeStyle = c.inR >= SIZE_RULE.minInscribedRadius ? '#f0d27a' : '#ff2e2e'; g.lineWidth = 2; g.beginPath(); g.arc(c.pole.x, c.pole.y, c.inR, 0, Math.PI * 2); g.stroke(); }
        if (s.squares) { g.strokeStyle = c.hit.side >= 24 ? '#24456b' : '#ff2e2e'; g.lineWidth = 2; g.strokeRect(c.hit.x, c.hit.y, c.hit.side, c.hit.side); g.strokeStyle = '#fff8ec'; g.strokeRect(c.hit.x + c.hit.side / 2 - 12, c.hit.y + c.hit.side / 2 - 12, 24, 24); }
      }
      if (s.bottles) day.bottles.forEach((id, i) => {
        const c = day.map.countries[id];
        g.fillStyle = '#b5473a'; g.fillRect(c.pole.x - 14, c.pole.y - 34, 28, 22);
        g.fillStyle = '#fff8ec'; g.font = '700 16px "Pixelify Sans", sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), c.pole.x, c.pole.y - 17);
      });
      const probs = mapChecks(day.map);
      const hidden = day.map.countries.filter((c) => c.label.hidden).length, short = day.map.countries.filter((c) => c.label.shortened).length;
      const minR = Math.min(...day.map.countries.map((c) => c.inR)), minSq = Math.min(...day.map.countries.map((c) => c.hit.side));
      $('#info', body).innerHTML = `<div class="facts"><div class="fact"><b>${day.map.countries.length}</b><span>countries · ${day.map.seedsPlaced} seeds · ${day.map.lloydPasses} Lloyd passes</span></div><div class="fact"><b class="${probs.length ? 'fail' : 'pass'}">${probs.length ? 'Fails' : 'Passes'}</b><span>size rule · ${day.map.merges} merges · ${day.map.tries} tries</span></div><div class="fact"><b>${minR.toFixed(1)}px</b><span>smallest inscribed radius (min 10)</span></div><div class="fact"><b>${minSq}px</b><span>smallest hit square (min 24)</span></div><div class="fact"><b>${hidden} / ${short}</b><span>labels hidden / shortened</span></div><div class="fact"><b>${esc(day.bottles.map((id) => day.map.countries[id].name).join(', '))}</b><span>bottle countries (no shared borders)</span></div></div>${probs.length ? `<p class="fail">${probs.map(esc).join('<br>')}</p>` : ''}`;
    };
    body.querySelectorAll('[data-o]').forEach((c) => c.addEventListener('change', () => { s[c.dataset.o] = c.checked; paint(); }));
    const set = (d) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { s.day = d; paint(); } };
    $('#day').addEventListener('change', (e) => set(e.target.value));
    $('#day-any').addEventListener('change', (e) => set(e.target.value));
    paint();
  };

  VIEWS.quote = (it) => {
    const s = it.state; s.day = s.day || it.day;
    const body = shell(it, `<div class="controls">${dayPicker(s.day)}</div><div id="info"></div>`);
    const paint = () => {
      const day = makeDay(s.day);
      const p = day.puzzle;
      const names = day.map.countries.map((c) => c.name);
      const probs = puzzleChecks(p, day.map);
      const frags = p.fragments.map((f, i) => {
        const m = matchingNames(f.name, f.shown, names);
        return `<h3>Bottle ${i + 1} · ${esc(f.pattern)}</h3>${fragmentHtml(f)}<p class="note">Answer ${esc(f.name)} · shows ${f.shown.filter(Boolean).length} of ${f.name.length} letters (${Math.round((100 * f.shown.filter(Boolean).length) / f.name.length)}%) · first letter ${f.shown[0] ? '<span class="fail">shown</span>' : 'hidden'} · pattern matches <span class="${m.length === 1 ? 'pass' : 'fail'}">${m.length}</span> name${m.length === 1 ? '' : 's'} (${esc(m.join(', '))})</p>`;
      }).join('');
      const tname = day.map.countries[day.treasure].name;
      $('#info', body).innerHTML = `<div class="facts"><div class="fact"><b class="${probs.length ? 'fail' : 'pass'}">${probs.length ? 'Fails' : 'Passes'}</b><span>uniqueness and cut checks</span></div><div class="fact"><b>${p.message.length}</b><span>characters (120 to 180)</span></div><div class="fact"><b>${esc(tname)}</b><span>treasure country (bottle ${'ABC'.indexOf(p.treasureSlot) + 1})</span></div><div class="fact"><b>#${p.frameId + 1}</b><span>sentence frame of ${FRAMES.length}</span></div></div>${probs.length ? `<p class="fail">${probs.map(esc).join('<br>')}</p>` : ''}<h3>The full letter (shown only at arrival)</h3><p class="letter">${esc(p.message)}</p>${frags}<p class="note">Facts: ${esc(p.facts.sea)}, ${esc(p.facts.animal)}, ${esc(p.facts.weather)}, near ${esc(p.facts.near)}.</p>`;
    };
    const set = (d) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { s.day = d; paint(); } };
    $('#day').addEventListener('change', (e) => set(e.target.value));
    $('#day-any').addEventListener('change', (e) => set(e.target.value));
    paint();
  };

  VIEWS.palette = (it) => {
    shell(it, `<div class="swatches" style="gap:8px">${Object.entries(PAL).map(([k, h]) => `<span style="width:64px;height:64px;background:${h}" title="${esc(k)} ${h}"></span>`).join('')}</div><div class="scroll"><table class="data"><thead><tr><th>Code</th><th>Hex</th><th class="num">Sprites using it</th></tr></thead><tbody>${Object.entries(PAL).map(([k, h]) => `<tr><td><code>${esc(k)}</code></td><td><code>${h}</code></td><td class="num">${Object.values(SPRITES).filter((s) => s.rows.some((r) => r.includes(k))).length}</td></tr>`).join('')}</tbody></table></div><p class="note">${Object.keys(PAL).length} colours in the master palette. Each scene should use 16 to 24 of them: the Scenes folder counts them per scene.</p>`);
  };

  VIEWS.sprite = (it) => {
    const s = it.state;
    const first = SPRITES[it.frames[0]];
    const k = Math.max(2, Math.min(12, Math.floor(320 / Math.max(first.w, first.h))));
    const body = shell(it, `<div class="spr"><canvas width="${first.w * k}" height="${first.h * k}"></canvas></div><div class="controls">${it.frames.length > 1 ? `<button type="button" id="anim" aria-pressed="false">Play cycle</button><label>Frame <select id="fr">${it.frames.map((f, i) => `<option value="${i}" ${s.frame === i ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>` : ''}<label><input type="checkbox" id="flip" ${s.flip ? 'checked' : ''}> Flip</label></div><div id="info"></div>`);
    const cv = $('canvas', body), g = cv.getContext('2d');
    const paint = () => { g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false; g.drawImage(spriteCanvas(it.frames[s.frame], s.flip), 0, 0, cv.width, cv.height); };
    const player = { stop: false };
    players.push(player);
    $('#flip').addEventListener('change', (e) => { s.flip = e.target.checked; paint(); });
    $('#fr')?.addEventListener('change', (e) => { s.frame = Number(e.target.value); paint(); });
    $('#anim')?.addEventListener('click', (e) => {
      player.on = !player.on;
      e.target.setAttribute('aria-pressed', player.on);
      const step = () => { if (!player.on || player.stop || !cv.isConnected) return; s.frame = (s.frame + 1) % it.frames.length; $('#fr').value = s.frame; paint(); setTimeout(step, 220); };
      step();
    });
    paint();
    const used = new Set(first.rows.join('').replace(/\./g, ''));
    const inScenes = [];
    for (const [k2, v] of scanCache) if (it.frames.some((f) => v.sprites.includes(f))) inScenes.push(k2.split('|')[0]);
    $('#info', body).innerHTML = `<div class="facts"><div class="fact"><b>${first.w} × ${first.h}</b><span>pixels</span></div><div class="fact"><b>${esc(first.pool)}</b><span>pool</span></div><div class="fact"><b>${esc(first.biomes.join(', '))}</b><span>biomes</span></div><div class="fact"><b>${esc(first.size)} · ${esc(first.zone)}</b><span>size class · zone</span></div>${first.pose ? `<div class="fact"><b>${esc(first.pose)}</b><span>explorer pose</span></div>` : ''}${first.region ? `<div class="fact"><b>${esc(first.region.join(', '))}</b><span>region pool</span></div>` : ''}${first.kind ? `<div class="fact"><b>${esc(first.kind)}</b><span>landmark kind</span></div>` : ''}</div><h3>Colours (${used.size})</h3><div class="swatches">${[...used].map((c) => `<span style="background:${PAL[c]}" title="${esc(c)}"></span>`).join('')}</div><p class="note">${inScenes.length ? `Seen in scanned scenes: ${esc([...new Set(inScenes)].join(', '))}.` : 'Open a scene in the Scenes folder to scan which scenes draw it.'}</p>`;
  };

  VIEWS.music = (it) => {
    const c = CUES[it.cue];
    const file = `music/${c.file}/${it.key}/loop.ogg`;
    const rendered = RENDERED.cues[it.cue]?.[it.key];
    shell(it, `<div class="facts"><div class="fact"><b>${rendered ? 'Rendered' : 'Not rendered'}</b><span>status</span></div><div class="fact"><b>${esc(it.key)}</b><span>key</span></div><div class="fact"><b>${c.shanty ? 'Yes' : 'No'}</b><span>shanty layer</span></div></div><div class="prose"><p><b>Scene:</b> ${esc(c.scene)}. <b>Feel:</b> ${esc(c.feel)}.</p><p><b>File when rendered:</b> <code>${esc(file)}</code> and <code>loop.wav</code>, with loop points set, from <code>music/${esc(c.file)}/compose.py</code>.</p>${c.shanty ? `<p><b>Shanty layer:</b> call and response, a 4-bar leader phrase answered by the chorus; stamp on beats 1 and 3 with loose timing; wordless "hey" and "ho" only. Instruments, if the skill's sound banks have them: ${esc(SHANTY_INSTRUMENTS.join(', '))}.</p>` : ''}${it.cue === 'rounds' ? '<p><b>Untimed:</b> long, uneven phrases and no steady pulse, so the loop never ticks with the timer.</p>' : ''}<p class="note">The game is silent until this loop is rendered. Rendering runs the music-production skill (FluidSynth and sampled sound banks) on James's computer, not in this page. ${soundOn ? 'Sound is on; nothing to play yet.' : 'Sound is off.'}</p></div>`);
  };

  VIEWS.stinger = (it) => {
    shell(it, `<div class="facts"><div class="fact"><b>${RENDERED.stingers[it.stinger] ? 'Rendered' : 'Not rendered'}</b><span>status</span></div><div class="fact"><b>under 3 s</b><span>length target</span></div></div><div class="prose"><p>${esc(STINGERS[it.stinger])}: a short composed stinger, rendered from the same skill workflow as the loops. No synth sweeps or noise bursts.</p><p><b>File when rendered:</b> <code>music/stingers/${esc(it.stinger)}.ogg</code></p></div>`);
  };

  VIEWS.lore = (it) => {
    const e = it.entry;
    const day = makeDay(today);
    const here = day.map.countries.filter((c) => c.loreId === e.id).map((c) => c.name);
    const lms = e.landmarks.map((l) => `<tr><td><canvas width="${SPRITES['lm_' + l.kind].w * 2}" height="${SPRITES['lm_' + l.kind].h * 2}" data-lm="${esc(l.kind)}" style="image-rendering:pixelated;max-width:96px"></canvas></td><td><b>${esc(l.name)}</b><br><span class="note">${esc(l.kind)}</span></td><td>${esc(l.caption)}</td></tr>`).join('');
    const body = shell(it, `<div class="facts"><div class="fact"><b>${esc(e.tags.join(', '))}</b><span>region tags</span></div><div class="fact"><b>${esc(e.animal)}</b><span>local animal</span></div><div class="fact"><b>${esc(e.weather)}</b><span>weather word</span></div><div class="fact"><b>${here.length ? esc(here.join(', ')) : '–'}</b><span>today's country with this entry</span></div></div><div class="prose"><p><b>Hook:</b> ${esc(e.hook)}</p><p><b>${esc(e.character.name)}</b>, ${esc(e.character.role)}: “${esc(e.character.line)}”</p></div><h3>Landmarks (reel locations)</h3><div class="scroll"><table class="data"><tbody>${lms}</tbody></table></div><p class="note">Source: <code>${esc(e.file)}</code></p>`);
    body.querySelectorAll('[data-lm]').forEach((cv) => { const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(spriteCanvas('lm_' + cv.dataset.lm), 0, 0, cv.width, cv.height); });
  };

  function md(text) {
    const lines = text.split('\n');
    const out = [];
    const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/(^|\s)(https:\/\/[^\s<)]+)/g, '$1<a href="$2">$2</a>');
    let list = null, table = null;
    const flush = () => {
      if (list) { out.push(`<${list.t}>${list.items.map((i) => `<li>${i}</li>`).join('')}</${list.t}>`); list = null; }
      if (table) { out.push(`<div class="scroll"><table><thead><tr>${table[0].map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${table.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); table = null; }
    };
    for (const raw of lines) {
      const l = raw.trimEnd();
      let m;
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { flush(); out.push(`<h3>${inline(m[2])}</h3>`); }
      else if (/^\|/.test(l)) { if (/^\|[\s|:-]+\|$/.test(l)) continue; const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); if (!table) { flush(); table = []; } table.push(cells); }
      else if ((m = l.match(/^\s*[-*]\s+(.*)$/))) { if (table) flush(); if (!list || list.t !== 'ul') { flush(); list = { t: 'ul', items: [] }; } list.items.push(inline(m[1])); }
      else if ((m = l.match(/^\s*\d+\.\s+(.*)$/))) { if (table) flush(); if (!list || list.t !== 'ol') { flush(); list = { t: 'ol', items: [] }; } list.items.push(inline(m[1])); }
      else if (/^---+$/.test(l)) { flush(); out.push('<hr>'); }
      else if (!l.trim()) flush();
      else { flush(); out.push(`<p>${inline(l)}</p>`); }
    }
    flush();
    return out.join('');
  }
  VIEWS.md = (it) => { shell(it, `<div class="prose">${md(it.md)}</div>`); };

  VIEWS.check = (it) => {
    const body = shell(it, `<div class="controls"><button type="button" class="primary" id="run">Run the check</button><span class="note" id="prog"></span></div><div id="info"><p class="note">Runs in this page. The map check takes about 20 seconds for 50 seeds.</p></div>`);
    $('#run').addEventListener('click', () => {
      $('#run').disabled = true;
      const out = [];
      const N = it.check === 'gen' ? 50 : 10;
      let i = 0, mapFails = 0, nameFails = 0, patFails = 0, dressFails = 0, bottleFails = 0;
      const step = () => {
        if (!body.isConnected) return;
        const key = shiftDay('2027-01-01', i);
        const day = makeDay(key);
        if (it.check === 'gen') {
          const p1 = mapChecks(day.map);
          const names = day.map.countries.map((c) => c.name);
          const p2 = day.map.countries.flatMap((c) => [...checkShape(c.name), ...checkReject(c.name, names.filter((n) => n !== c.name))].map((x) => `${c.name}: ${x}`));
          const p3 = puzzleChecks(day.puzzle, day.map);
          const [a, b, c] = day.bottles;
          const nb = day.map.countries[a].neighbors[b] !== undefined || day.map.countries[a].neighbors[c] !== undefined || day.map.countries[b].neighbors[c] !== undefined;
          mapFails += p1.length ? 1 : 0; nameFails += p2.length ? 1 : 0; patFails += p3.length ? 1 : 0; bottleFails += nb ? 1 : 0;
          out.push(`<tr><td>${key}</td><td class="num">${day.map.countries.length}</td><td class="${p1.length ? 'fail' : 'pass'}">${p1.length ? esc(p1.join('; ')) : 'pass'}</td><td class="${p2.length ? 'fail' : 'pass'}">${p2.length ? esc(p2.join('; ')) : 'pass'}</td><td class="${p3.length ? 'fail' : 'pass'}">${p3.length ? esc(p3.join('; ')) : 'pass'}</td><td class="${nb ? 'fail' : 'pass'}">${nb ? 'share a border' : 'pass'}</td></tr>`);
        } else {
          const res = [];
          const pk = SCENES.pickup.prepare(day); res.push(['pickup', dressingChecks(pk.props, { clear: pk.clear, fixed: pk.fixed })]);
          const ar = SCENES.arrival.prepare(day); res.push(['arrival', dressingChecks(ar.props, { clear: ar.clear, fixed: ar.fixed })]);
          const fl = SCENES.failure.prepare(day); res.push(['failure', dressingChecks(fl.props, { clear: fl.clear, fixed: fl.fixed })]);
          for (const [n, p] of res) { if (p.length) dressFails++; out.push(`<tr><td>${key}</td><td>${n}</td><td class="${p.length ? 'fail' : 'pass'}">${p.length ? esc(p.join('; ')) : 'pass'}</td></tr>`); }
        }
        i++;
        $('#prog').textContent = `${i} of ${N}`;
        if (i < N) setTimeout(step, 0);
        else {
          const head = it.check === 'gen' ? `<div class="facts"><div class="fact"><b class="${mapFails ? 'fail' : 'pass'}">${mapFails}</b><span>maps below the size rule</span></div><div class="fact"><b class="${nameFails ? 'fail' : 'pass'}">${nameFails}</b><span>maps with a name failure</span></div><div class="fact"><b class="${patFails ? 'fail' : 'pass'}">${patFails}</b><span>days with a pattern failure</span></div><div class="fact"><b class="${bottleFails ? 'fail' : 'pass'}">${bottleFails}</b><span>days with neighbouring bottles</span></div></div><div class="scroll"><table class="data"><thead><tr><th>Day</th><th class="num">Countries</th><th>Size rule</th><th>Names</th><th>Patterns</th><th>Bottles</th></tr></thead><tbody>${out.join('')}</tbody></table></div>`
            : `<div class="facts"><div class="fact"><b class="${dressFails ? 'fail' : 'pass'}">${dressFails}</b><span>scenes failing the dressing check</span></div></div><div class="scroll"><table class="data"><thead><tr><th>Day</th><th>Scene</th><th>Result</th></tr></thead><tbody>${out.join('')}</tbody></table></div>`;
          $('#info').innerHTML = head;
          $('#run').disabled = false;
        }
      };
      step();
    });
  };

  // ---------- folder and home views ----------
  function cards(list) {
    return `<div class="grid">${list.map((it) => `<a class="card" href="#${it.id}"><div class="th"><canvas width="320" height="180" data-item="${it.id}"></canvas></div><div class="lbl"><span>${esc(it.title)}</span>${isNew.has(it.id) ? '<span class="badge">new</span>' : ''}${countFor(it.id) ? `<span class="badge c">${countFor(it.id)}</span>` : ''}</div></a>`).join('')}</div>`;
  }
  function observeThumbs() { main.querySelectorAll('canvas[data-item]').forEach((cv) => io.observe(cv)); }

  function renderFolder(id) {
    const f = folderOf.get(id) || { id, title: id, items: [] };
    current = `folder:${id}`;
    main.innerHTML = `<div class="head"><h2>${esc(f.title)}</h2><span class="ver">${f.items.length} items</span></div><div class="item"><div class="stage"><p class="note">${esc(f.note || '')}</p>${id === 'brief' ? `<ol>${f.items.map((it) => `<li style="margin-left:${(it.depth - 2) * 18}px"><a href="#${it.id}">${esc(it.title)}</a>${countFor(it.id) ? ` <span class="badge c">${countFor(it.id)}</span>` : ''}</li>`).join('')}</ol>` : cards(f.items)}</div><aside class="thread" id="thread"></aside></div>`;
    renderThread(`folder:${id}`, null, f.title);
    observeThumbs();
  }

  function renderHome() {
    current = null;
    const day = makeDay(today);
    const newList = [...isNew].map((i) => items.get(i)).filter(Boolean);
    main.innerHTML = `<div class="head"><h2>Today's build</h2><span class="ver">${esc(today)}</span></div>
      <div class="facts"><div class="fact"><b>${items.size}</b><span>items in ${folders.length} folders</span></div><div class="fact"><b>${day.map.countries.length}</b><span>countries on today's map</span></div><div class="fact"><b>${esc(day.map.countries[day.treasure].name)}</b><span>today's treasure country</span></div><div class="fact"><b>${comments().filter((c) => c.status !== 'resolved').length}</b><span>open comments</span></div></div>
      <p class="note">Every item has a comment thread. Comments stay in this browser; use Export comments to hand them to Claude.</p>
      ${newList.length ? `<h3>New since you last looked</h3>${cards(newList.slice(0, 12))}` : ''}
      <h3>Stages</h3>${cards(folderOf.get('stages').items)}`;
    observeThumbs();
  }

  // ---------- comment threads ----------
  function snapshotOf(it) {
    if (!it) return null;
    const s = { ...it.state };
    if (it.kind === 'sprite') s.frameName = it.frames[s.frame || 0];
    if (it.day && !s.day) s.day = it.day;
    if (it.kind === 'scene' || it.kind === 'dressing') s.scene = it.scene;
    return s;
  }
  function renderThread(itemId, it, title) {
    const el = $('#thread');
    if (!el) return;
    const list = comments().filter((c) => c.itemId === itemId);
    el.innerHTML = `<h3>Comments</h3>${list.length ? `<ol>${list.map((c) => `<li class="${c.status}" data-id="${c.id}"><p>${esc(c.text)}</p><div class="meta"><span>${esc(new Date(c.at).toLocaleString())}</span><span>v ${esc(c.version)}</span>${c.snapshot ? `<span title="${esc(JSON.stringify(c.snapshot))}">with snapshot</span>` : ''}<button type="button" data-act="toggle">${c.status === 'resolved' ? 'Reopen' : 'Resolve'}</button><button type="button" data-act="del">Delete</button></div></li>`).join('')}</ol>` : '<p class="empty">No comments yet.</p>'}
      <form id="cform"><label for="ctext" class="sr">New comment</label><textarea id="ctext" placeholder="Comment on ${esc(it ? it.title : title || 'this folder')}"></textarea><div class="row"><button type="submit" class="primary">Add comment</button></div></form><p class="note">${it ? 'Saves the current view with it (day, time, frame, overlays).' : 'A comment on the whole folder.'}</p>`;
    el.querySelector('#cform').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.querySelector('#ctext').value.trim();
      if (!text) return;
      const all = comments();
      all.push({ id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, itemId, folder: it ? it.folder : itemId.slice(7), title: it ? it.title : title, text, status: 'open', at: new Date().toISOString(), version: it ? it.version : 'folder', snapshot: snapshotOf(it) });
      saveComments(all);
      renderThread(itemId, it, title);
      renderTree();
    });
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const id = b.closest('li').dataset.id;
      let all = comments();
      if (b.dataset.act === 'del') all = all.filter((c) => c.id !== id);
      else all = all.map((c) => (c.id === id ? { ...c, status: c.status === 'resolved' ? 'open' : 'resolved' } : c));
      saveComments(all);
      renderThread(itemId, it, title);
      renderTree();
    }));
  }

  // ---------- tools: sound, export, clear ----------
  $('#sound').addEventListener('click', (e) => {
    soundOn = !soundOn;
    if (soundOn) music.unlock();
    music.enabled = soundOn;
    e.target.setAttribute('aria-pressed', soundOn);
    e.target.textContent = soundOn ? 'Sound on' : 'Sound off';
    toolNote.textContent = soundOn ? (Object.keys(RENDERED.cues).length ? 'Sound on.' : 'Sound on, but no loops are rendered yet.') : 'Sound off.';
    if (current && items.has(current)) route();
  });

  let downloads = null;
  try { window.claude?.use?.('downloads')?.then((d) => { downloads = d; }).catch(() => {}); } catch { /* not in Claude */ }

  $('#export').addEventListener('click', async () => {
    const list = comments();
    const payload = {
      format: 'message-in-a-bottle-viewer-comments',
      version: 1,
      exportedAt: new Date().toISOString(),
      count: list.length,
      comments: list.map((c) => ({ ...c, item: { id: c.itemId, title: c.title, folder: c.folder } })),
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `miab-comments-${today}.json`;
    if (downloads) {
      try { await downloads.save({ filename, data: json }); toolNote.textContent = `Saved ${list.length} comments.`; return; } catch (err) { if (err?.code === 'declined') { toolNote.textContent = 'Save declined.'; return; } }
    }
    if (window.showSaveFilePicker && window.top === window) {
      try { const h = await window.showSaveFilePicker({ suggestedName: filename }); const w = await h.createWritable(); await w.write(json); await w.close(); toolNote.textContent = `Saved ${list.length} comments.`; return; } catch { /* fall through */ }
    }
    if (window.top === window) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = filename; a.click();
      toolNote.textContent = `Downloaded ${list.length} comments.`;
      return;
    }
    try { await navigator.clipboard.writeText(json); toolNote.textContent = `Copied ${list.length} comments as JSON to the clipboard.`; } catch {
      toolNote.textContent = 'Could not save or copy: the JSON is shown in the page.';
      main.insertAdjacentHTML('afterbegin', `<pre class="copy">${esc(json)}</pre>`);
    }
  });

  let clearArmed = 0;
  $('#clear').addEventListener('click', (e) => {
    const now = Date.now();
    if (now - clearArmed < 3000) {
      saveComments([]);
      clearArmed = 0;
      e.target.textContent = 'Clear comments';
      toolNote.textContent = 'Comments cleared. Assets untouched.';
      route();
      return;
    }
    clearArmed = now;
    e.target.textContent = 'Sure?';
    setTimeout(() => { if (Date.now() - clearArmed >= 2900) e.target.textContent = 'Clear comments'; }, 3000);
  });

  document.addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') $('#prev')?.click();
    if (e.key === 'ArrowRight') $('#next')?.click();
  });

  // ---------- boot ----------
  setTimeout(() => {
    makeDay(today);
    build();
    const versions = Object.fromEntries([...items.values()].map((i) => [i.id, i.version]));
    if (seenBefore) for (const [id, v] of Object.entries(versions)) if (seenBefore[id] !== v) isNew.add(id);
    store.set(KEYS.seen, versions);
    route();
  }, 20);
}
