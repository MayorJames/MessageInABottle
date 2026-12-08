// Message in a Bottle: the game. Scenes are painted by src/scenes.js; this
// file runs the loop, the HUD, the reader, input, saving and the endings.
import { todayKey, daySeed, shiftDay } from './src/rng.js';
import { makeDay } from './src/day.js';
import { SCENES, PICKUP_LEN, TRANSITION_LEN, ARRIVAL_LEN, REEL_FRAME_LEN, FAILURE_LEN } from './src/scenes.js';
import { MAP_RECT, countryAt } from './src/map.js';
import { countryOverlay } from './src/maprender.js';
import { drawSprite } from './src/gfx.js';
import { rebuildMessage } from './src/quotes.js';
import { newRun, openBottle, pick, giveUp, pauseRound, roundTime, totalTime, allSolved, formatTime, summary } from './src/run.js';
import { Music } from './src/music.js';

{
  const $ = (id) => document.getElementById(id);
  const canvas = $('screen'), g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const hud = $('hud'), hudL = $('hud-left'), hudM = $('hud-mid'), hudR = $('hud-right');
  const overlay = $('overlay'), reader = $('reader'), status = $('status'), loading = $('loading');
  const music = new Music();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- date, practice and the run log ----------
  const hash = location.hash.slice(1);
  const practice = hash === 'practice';
  const hashDay = /^day-\d{4}-\d{2}-\d{2}$/.test(hash) ? hash.slice(4) : null;
  const today = todayKey();
  let dateKey = hashDay && hashDay <= today ? hashDay : today;
  const LOG_KEY = 'miab-runs-v1';
  const readLog = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '{}'); } catch { return {}; } };
  const writeLog = (log) => { try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch { /* storage off: play on */ } };
  const saved = (key) => readLog()[key] || null;
  function saveRun() {
    if (practice || !run) return;
    const log = readLog();
    const now = performance.now();
    const copy = JSON.parse(JSON.stringify(run));
    // Store elapsed time so far, not a clock reading.
    copy.rounds.forEach((r, i) => { if (run.rounds[i].openedAt !== null) { r.elapsed += now - run.rounds[i].openedAt; r.openedAt = null; } });
    log[run.dateKey] = { run: copy, result: run.finished ? summary(copy) : null, savedAt: Date.now() };
    writeLog(log);
  }

  // ---------- day (generated after the first frame so the title shows fast) ----------
  let day = null;
  const dayFor = (key) => (day && day.dateKey === key ? day : (day = makeDay(key)));

  // ---------- layout: the screen keeps 16:9 and leaves room for HUD and reader ----------
  function layout() {
    const vw = window.innerWidth - 16, vh = window.innerHeight - 16;
    const chrome = (hud.hidden ? 0 : hud.offsetHeight + 8) + (reader.hidden ? 0 : reader.offsetHeight + 8);
    const w = Math.max(280, Math.min(vw, ((vh - chrome) * 16) / 9));
    document.documentElement.style.setProperty('--w', `${Math.floor(w)}px`);
  }
  window.addEventListener('resize', layout);

  function toScreen(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1280, y: ((e.clientY - r.top) / r.height) * 720 };
  }
  const say = (msg) => { status.textContent = ''; setTimeout(() => { status.textContent = msg; }, 30); };

  // ---------- HUD helpers ----------
  function setHud(left, mid, buttons = []) {
    hud.hidden = false;
    hudL.textContent = left;
    hudM.innerHTML = mid;
    hudR.replaceChildren(...buttons, soundButton());
    layout();
  }
  function btn(label, onClick, cls = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = label;
    if (cls) b.className = cls;
    b.addEventListener('click', (e) => { e.stopPropagation(); music.unlock(); onClick(e); });
    return b;
  }
  function soundButton() {
    const b = btn(music.enabled ? 'Sound on' : 'Sound off', () => {
      music.enabled = !music.enabled;
      if (!music.enabled) music.fadeOut();
      b.textContent = music.enabled ? 'Sound on' : 'Sound off';
      say(music.status());
    }, 'quiet');
    b.title = music.status();
    return b;
  }
  function showCard(html, focusSel = 'button') {
    overlay.innerHTML = `<div class="card" role="dialog">${html}</div>`;
    overlay.hidden = false;
    const f = overlay.querySelector(focusSel);
    if (f) f.focus();
    return overlay.firstElementChild;
  }
  const hideCard = () => { overlay.hidden = true; overlay.innerHTML = ''; };

  // ---------- scene manager ----------
  let scene = null, sceneT0 = 0, run = null;
  function go(id, opts = {}) {
    if (scene?.exit) scene.exit();
    hideCard();
    scene = CONTROLLERS[id];
    scene.id = id;
    sceneT0 = performance.now();
    scene.enter(opts);
    layout();
  }
  const sceneTime = () => (performance.now() - sceneT0) / 1000;

  function frame() {
    const t = sceneTime();
    if (scene) {
      scene.update?.(t);
      scene.draw(t);
    }
    requestAnimationFrame(frame);
  }

  // ---------- the controllers ----------
  const CONTROLLERS = {};

  CONTROLLERS.title = {
    enter() {
      hud.hidden = true;
      reader.hidden = true;
      this.ctx = SCENES.title.prepare({ seed: daySeed(dateKey) });
      say('Message in a Bottle. Click or press any key to set sail.');
    },
    draw(t) { SCENES.title.draw(g, this.ctx, t); },
    start() {
      music.unlock();
      music.cue('title');
      go('menu');
    },
    click() { this.start(); },
    key(e) { if (!e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); this.start(); } },
  };

  CONTROLLERS.menu = {
    enter() {
      reader.hidden = true;
      loading.hidden = false;
      this.ctx = null;
      setHud(longDate(dateKey), '', []);
      // Let the loading line paint before the map is generated.
      setTimeout(() => {
        dayFor(dateKey);
        music.setKey(day.musicKey);
        this.ctx = SCENES.menu.prepare(day);
        loading.hidden = true;
        this.buttons();
      }, 30);
    },
    buttons() {
      const entry = saved(dateKey);
      const label = dateKey === today ? "Today's voyage" : 'Sail this day';
      const b = [btn('Past voyages', () => showArchive(), 'quiet')];
      if (entry?.result && !practice) b.push(btn('See the log', () => showScore(entry.run, entry.result), 'primary'));
      else if (entry?.run && !practice) b.push(btn('Resume voyage', () => startVoyage(entry.run), 'primary'));
      else b.push(btn(label, () => startVoyage(null), 'primary'));
      setHud(longDate(dateKey) + (practice ? ' · practice' : ''), '', b);
      hudR.querySelector('.primary')?.focus();
      say(`${day.map.countries.length} countries on today's map.`);
    },
    draw(t) {
      if (!this.ctx) { g.fillStyle = '#1a1420'; g.fillRect(0, 0, 1280, 720); return; }
      SCENES.menu.draw(g, this.ctx, t);
    },
  };

  function longDate(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function showArchive() {
    const log = readLog();
    const rows = [];
    for (let i = 0; i < 7; i++) {
      const key = shiftDay(today, -i);
      const e = log[key];
      const st = e?.result ? (e.result.arrived ? `Treasure found · ${formatTime(e.result.total)}` : `Home · ${e.result.solved.filter(Boolean).length} of 3`) : e?.run ? 'Under way' : 'Not sailed';
      rows.push(`<li><span><b>${esc(longDate(key))}</b><br><span class="small">${esc(st)}</span></span><button type="button" data-day="${key}">${e?.result ? 'View' : 'Open'}</button></li>`);
    }
    const card = showCard(`<h2>Past voyages</h2><p class="small">One run per day. Fastest times are kept in this browser only.</p><ul class="list">${rows.join('')}</ul><div class="actions"><button type="button" id="close">Close</button></div>`);
    card.querySelector('#close').addEventListener('click', hideCard);
    card.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
      dateKey = b.dataset.day;
      hideCard();
      go('menu');
    }));
  }

  function startVoyage(savedRun) {
    run = savedRun ? JSON.parse(JSON.stringify(savedRun)) : newRun(day);
    run.rounds.forEach((r) => { r.openedAt = null; });
    if (savedRun) {
      const next = run.rounds.findIndex((r) => r.solved === null);
      go('rounds', { round: next < 0 ? 2 : next });
    } else {
      saveRun();
      go('pickup');
    }
  }

  CONTROLLERS.pickup = {
    enter() {
      reader.hidden = true;
      music.cue('pickup');
      this.ctx = SCENES.pickup.prepare(day);
      setHud('A bottle on the beach', '', [btn('Skip <kbd>Space</kbd>', () => this.done())]);
      say('Captain Wren walks down to the water. Something is bobbing in the shallows.');
    },
    draw(t) { SCENES.pickup.draw(g, this.ctx, Math.min(t, PICKUP_LEN)); },
    update(t) { if (t > PICKUP_LEN + 0.4) this.done(); },
    done() { if (scene === this) go('rounds', { round: 0 }); },
    click() { this.done(); },
    key(e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.done(); } },
  };

  // ---------- rounds ----------
  CONTROLLERS.rounds = {
    enter({ round }) {
      this.round = round;
      this.ctx = SCENES.rounds.prepare(day);
      this.sel = -1;
      this.hover = -1;
      this.flash = null;
      this.shakeUntil = 0;
      this.locked = false;
      this.readerOpen = true;
      music.cue('rounds');
      openBottle(run, round, performance.now());
      saveRun();
      music.stinger('bottle-open');
      this.renderReader();
      this.renderHud();
      canvas.focus();
      say(`Bottle ${round + 1} of 3 opened. ${this.fragmentSpoken()}`);
    },
    exit() { reader.hidden = true; },
    fragment() { return day.puzzle.fragments[this.round]; },
    fragmentSpoken() {
      const f = this.fragment();
      return `${f.text.slice(0, f.nameStart)} [${[...f.name].map((c, i) => (f.shown[i] ? c : 'blank')).join(' ')}] ${f.text.slice(f.nameEnd)}`;
    },
    renderHud() {
      const r = run.rounds[this.round];
      const buttons = [
        btn(`${this.readerOpen ? 'Hide' : 'Show'} letter <kbd>R</kbd>`, () => this.toggleReader()),
        btn('Give up', () => this.giveUp()),
      ];
      if (r.solved !== null) buttons.forEach((b) => { b.disabled = true; });
      setHud(`Bottle ${this.round + 1} of 3`, '', buttons);
      this.tick();
    },
    tick() {
      const now = performance.now();
      const r = run.rounds[this.round];
      const pen = r.penalty ? `<span class="pen">+${r.penalty / 1000}s</span>` : '';
      const html = `${formatTime(totalTime(run, now))}${pen}`;
      if (hudM.innerHTML !== html) hudM.innerHTML = html;
    },
    renderReader() {
      const f = this.fragment();
      const r = run.rounds[this.round];
      const reveal = r.solved !== null;
      const tiles = [...f.name].map((ch, i) => {
        const show = f.shown[i] || reveal;
        return `<span class="${show ? (f.shown[i] ? '' : 'reveal') : 'blank'}" aria-label="${show ? esc(ch) : 'blank'}">${show ? esc(ch.toUpperCase()) : ''}</span>`;
      }).join('');
      const before = esc(f.text.slice(0, f.nameStart)), after = esc(f.text.slice(f.nameEnd));
      const lead = this.round > 0 ? '<span class="torn" aria-hidden="true">~ </span>' : '';
      const tail = this.round < 2 ? '<span class="torn" aria-hidden="true"> ~</span>' : '';
      reader.innerHTML = `<div class="head"><span>Bottle ${this.round + 1} of 3 · the sea has eaten some letters</span><span>Click the country that fits</span></div><p class="frag">${lead}${before}<span class="tiles" role="img" aria-label="${esc(f.pattern.replace(/_/g, ' blank ').trim())}">${tiles}</span>${after}${tail}</p>`;
      reader.hidden = !this.readerOpen;
      layout();
    },
    toggleReader() {
      this.readerOpen = !this.readerOpen;
      music.stinger('reader');
      this.renderReader();
      this.renderHud();
      say(this.readerOpen ? 'Letter shown.' : 'Letter hidden.');
    },
    choose(id) {
      if (this.locked || id < 0) return;
      const now = performance.now();
      const res = pick(run, id, now);
      const c = day.map.countries[id];
      if (res === 'wrong') {
        music.stinger('wrong');
        this.flash = { id, code: 'r', until: now + 700 };
        this.shakeUntil = now + 420;
        say(`Not ${c.name}. Five seconds added.`);
        saveRun();
        this.renderHud();
      } else if (res === 'correct') {
        music.stinger('correct');
        this.flash = { id, code: 'B', until: now + 1400 };
        this.locked = true;
        say(`${c.name}. Correct.`);
        saveRun();
        this.renderReader();
        this.renderHud();
        setTimeout(() => this.next(), 1300);
      }
    },
    giveUp() {
      if (this.locked) return;
      const now = performance.now();
      if (!giveUp(run, now)) return;
      this.locked = true;
      const ans = day.map.countries[run.rounds[this.round].answer];
      this.flash = { id: ans.id, code: 'Y', until: now + 2200 };
      say(`The answer was ${ans.name}.`);
      saveRun();
      this.readerOpen = true;
      this.renderReader();
      this.renderHud();
      setTimeout(() => this.next(), 2200);
    },
    next() {
      if (scene !== this) return;
      if (this.round < 2) go('transition', { from: this.round });
      else if (allSolved(run)) go('transition', { from: 2 });
      else finish();
    },
    update() { this.tick(); },
    draw(t) {
      const now = performance.now();
      const overlays = [];
      const show = this.sel >= 0 ? this.sel : this.hover;
      if (show >= 0 && !this.locked) overlays.push({ canvas: countryOverlay(day.map, show, 'B'), alpha: 0.4 });
      if (this.flash && now < this.flash.until) overlays.push({ canvas: countryOverlay(day.map, this.flash.id, this.flash.code), alpha: 0.35 + 0.3 * Math.abs(Math.sin(now / 120)) });
      const shake = now < this.shakeUntil ? (this.shakeUntil - now) / 420 : 0;
      SCENES.rounds.draw(g, this.ctx, t, { shake, overlays });
      // Pennants on countries already answered.
      run.rounds.forEach((r, i) => {
        if (i >= this.round && !(i === this.round && r.solved !== null)) return;
        const c = day.map.countries[r.answer];
        drawSprite(g, 'pennant_pole', MAP_RECT.x + c.label.x + 6, MAP_RECT.y + c.label.y - 10, { scale: 2 });
      });
      if (show >= 0 && !this.locked) {
        const c = day.map.countries[show];
        g.strokeStyle = '#f0d27a'; g.lineWidth = 2;
        if (this.sel >= 0) g.strokeRect(MAP_RECT.x + c.hit.x - 2, MAP_RECT.y + c.hit.y - 2, c.hit.side + 4, c.hit.side + 4);
      }
    },
    countryUnder(e) {
      const p = toScreen(e);
      return countryAt(day.map, p.x - MAP_RECT.x, p.y - MAP_RECT.y);
    },
    move(e) {
      const id = this.countryUnder(e);
      if (id !== this.hover) { this.hover = id; this.sel = -1; }
      canvas.style.cursor = id >= 0 ? 'pointer' : 'default';
    },
    click(e) { this.choose(this.countryUnder(e)); },
    key(e) {
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); this.toggleReader(); return; }
      if (document.activeElement !== canvas) return;
      const cs = day.map.countries;
      const cur = this.sel >= 0 ? cs[this.sel] : null;
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (dirs[e.key]) {
        e.preventDefault();
        if (!cur) { this.sel = cs.reduce((b, c) => (Math.hypot(c.pole.x - 576, c.pole.y - 288) < Math.hypot(b.pole.x - 576, b.pole.y - 288) ? c : b)).id; }
        else {
          const [dx, dy] = dirs[e.key];
          let best = -1, bd = Infinity;
          for (const c of cs) {
            if (c.id === cur.id) continue;
            const vx = c.pole.x - cur.pole.x, vy = c.pole.y - cur.pole.y;
            const along = vx * dx + vy * dy;
            if (along <= 0) continue;
            const across = Math.abs(vx * dy - vy * dx);
            const score = along + across * 2.2;
            if (score < bd) { bd = score; best = c.id; }
          }
          if (best >= 0) this.sel = best;
        }
        this.hover = -1;
        say(cs[this.sel].name);
      } else if ((e.key === 'Enter' || e.key === ' ') && this.sel >= 0) {
        e.preventDefault();
        this.choose(this.sel);
      }
    },
  };

  CONTROLLERS.transition = {
    enter({ from }) {
      this.from = from;
      reader.hidden = true;
      this.ctx = SCENES.transition.prepare(day, { from });
      const toTreasure = from === 2;
      setHud(toTreasure ? 'Sailing for the treasure' : `Sailing to bottle ${from + 2}`, `${formatTime(totalTime(run, performance.now()))}`, []);
      say(toTreasure ? 'All three bottles read. The Gilded Gull sails for the treasure.' : 'The Gilded Gull sails on. The timer is stopped.');
    },
    draw(t) { SCENES.transition.draw(g, this.ctx, Math.min(t, TRANSITION_LEN)); },
    update(t) {
      if (t < TRANSITION_LEN + 0.15 || this.done) return;
      this.done = true;
      if (this.from < 2) go('rounds', { round: this.from + 1 });
      else go('letter');
    },
    exit() { this.done = false; },
  };

  // The three fragments rebuilt into one letter, which names the treasure.
  CONTROLLERS.letter = {
    enter() {
      this.ctx = SCENES.transition.prepare(day, { from: 2 });
      const p = day.puzzle;
      const full = rebuildMessage(p.fragments);
      const names = p.fragments.map((f) => f.name);
      const treasure = day.map.countries[day.treasure].name;
      let html = esc(full);
      for (const n of new Set(names)) html = html.split(esc(n)).join(n === treasure ? `<b>${esc(n)}</b>` : `<u>${esc(n)}</u>`);
      setHud('The whole letter', formatTime(totalTime(run, performance.now())), []);
      const card = showCard(`<h2>The whole letter</h2><p class="letter">${html}</p><p class="small">Three pieces, one letter. It names <b>${esc(treasure)}</b>.</p><div class="actions"><button type="button" class="primary" id="ashore">Go ashore on ${esc(treasure)}</button></div>`);
      card.querySelector('#ashore').addEventListener('click', () => go('arrival'));
      say(`The whole letter: ${full}`);
    },
    draw() { SCENES.transition.draw(g, this.ctx, TRANSITION_LEN); },
  };

  CONTROLLERS.arrival = {
    enter() {
      reader.hidden = true;
      music.cue('arrival');
      this.ctx = SCENES.arrival.prepare(day);
      this.stung = false;
      setHud(`${this.ctx.country.name} · ${this.ctx.entry.title}`, '', [btn('Skip <kbd>Space</kbd>', () => this.done())]);
      say(`Captain Wren goes ashore on ${this.ctx.country.name}. ${this.ctx.entry.hook}`);
    },
    draw(t) { SCENES.arrival.draw(g, this.ctx, Math.min(t, ARRIVAL_LEN)); },
    update(t) {
      if (t > 4.2 && !this.stung) { this.stung = true; music.stinger('treasure'); }
      if (t > ARRIVAL_LEN + 0.5) this.done();
    },
    done() { if (scene === this) go('reel'); },
    click() { this.done(); },
    key(e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.done(); } },
  };

  CONTROLLERS.reel = {
    enter() {
      music.cue('reel');
      this.ctx = SCENES.reel.prepare(day);
      this.i = 0;
      this.t0 = 0;
      this.hud();
    },
    hud() {
      const lm = this.ctx.photos[this.i].landmark;
      setHud(`Photo ${this.i + 1} of 3 · ${lm.name}`, '', [btn(this.i < 2 ? 'Next photo' : 'Finish', () => this.next(), 'primary')]);
      say(lm.caption);
    },
    next() {
      if (this.i < 2) { this.i++; this.t0 = sceneTime(); this.hud(); }
      else finish();
    },
    draw(t) { SCENES.reel.draw(g, this.ctx, t, { frame: this.i }); },
    update(t) { if (t - this.t0 > REEL_FRAME_LEN + 1.5) this.next(); },
    click() { this.next(); },
    key(e) { if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); this.next(); } },
  };

  CONTROLLERS.failure = {
    enter() {
      reader.hidden = true;
      music.fadeOut();
      this.ctx = SCENES.failure.prepare(day);
      setHud('Turning for home', formatTime(totalTime(run, 0)), []);
      say('A bottle went unread. The Gilded Gull turns for home.');
    },
    draw(t) { SCENES.failure.draw(g, this.ctx, Math.min(t, FAILURE_LEN)); },
    update(t) { if (t > FAILURE_LEN + 0.3 && !this.shown) { this.shown = true; showScore(run, summary(run)); } },
    exit() { this.shown = false; },
  };

  function finish() {
    run.finished = true;
    pauseRound(run, performance.now());
    saveRun();
    if (allSolved(run)) showScore(run, summary(run));
    else go('failure');
  }

  function showScore(r, res) {
    const rows = r.rounds.map((x, i) => {
      const c = day.map.countries[x.answer];
      return `<tr><td>${i + 1}</td><td>${esc(c.name)}</td><td class="${x.solved ? 'ok' : 'no'}">${x.solved ? 'Solved' : 'Given up'}</td><td class="num">${formatTime(x.elapsed)}</td><td class="num">${x.penalty ? '+' + x.penalty / 1000 + 's' : '–'}</td></tr>`;
    }).join('');
    const treasure = day.map.countries[day.treasure].name;
    const head = res.arrived ? `Treasure found on ${esc(treasure)}` : 'Home for tonight';
    const line = res.arrived ? 'All three bottles read. The voyage is logged.' : `${res.solved.filter(Boolean).length} of 3 bottles read. The treasure stays buried until tomorrow's tide.`;
    setHud(longDate(r.dateKey), formatTime(res.total), []);
    reader.hidden = true;
    const card = showCard(`<h2>${head}</h2><p>${line}</p><table><thead><tr><th>Bottle</th><th>Answer</th><th>Result</th><th class="num">Time</th><th class="num">Penalty</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="3">Total</td><td class="num" colspan="2">${formatTime(res.total)}</td></tr></tfoot></table><p class="small">${practice ? 'Practice run: not logged.' : 'One voyage per day. A new map washes up tomorrow.'}</p><div class="actions"><button type="button" class="primary" id="back">Back to menu</button></div>`);
    card.querySelector('#back').addEventListener('click', () => go('menu'));
  }

  // ---------- input ----------
  canvas.addEventListener('click', (e) => { music.unlock(); scene?.click?.(e); });
  canvas.addEventListener('mousemove', (e) => scene?.move?.(e));
  canvas.addEventListener('mouseleave', () => { if (scene) scene.hover = -1; });
  document.addEventListener('click', (e) => { if (scene?.id === 'title' && e.target !== canvas) scene.click(e); });
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
    scene?.key?.(e);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });

  // ---------- boot ----------
  window.claude?.hot?.snapshot?.(() => ({ dateKey }));
  // For the screenshot checks in tools/: read-only handles on the live game.
  window.__miab = { get day() { return day; }, get run() { return run; }, get scene() { return scene?.id; }, go };
  loading.hidden = true;
  layout();
  go('title');
  requestAnimationFrame(frame);
  // Generate the day while the title plays.
  setTimeout(() => dayFor(dateKey), 200);
}
