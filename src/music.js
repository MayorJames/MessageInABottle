// Music: composed loops only. No synth music, no synth effects, no runtime
// audio generation. Each cue is written note by note in a compose.py script
// and rendered on sampled instruments by the music-production skill, then
// copied to music/<cue>/<key>/loop.ogg. Until those renders exist the game
// is silent and says so.

export const CUES = {
  title: { scene: 'Opening (title)', feel: 'Night Forger intro style, a loop that comes in and out', shanty: true, file: 'title' },
  pickup: { scene: 'Pickup', feel: 'Bossa nova, cozy yacht', shanty: true, file: 'pickup' },
  rounds: { scene: 'Bottle rounds and transitions', feel: 'Untimed, no pulse; never ticks with the timer', shanty: true, file: 'rounds' },
  arrival: { scene: 'Arrival', feel: 'Ballad, on land', shanty: false, file: 'arrival' },
  reel: { scene: 'Photo reel', feel: 'Bossa nova, on land', shanty: false, file: 'reel' },
};

export const STINGERS = {
  'bottle-open': 'Bottle opens',
  correct: 'Correct pick',
  wrong: 'Wrong pick',
  reader: 'Reader toggle',
  treasure: 'Treasure found',
};

export const SHANTY_INSTRUMENTS = ['concertina', 'hurdy-gurdy', 'fiddle', 'snare drum', 'bodhran or bass drum', 'tin whistle', 'accordion'];

// Filled in as renders land: { cues: { title: { C: 'music/title/C/loop.ogg', ... } }, stingers: { correct: 'music/stingers/correct.ogg' } }
export const RENDERED = { cues: {}, stingers: {} };

export function renderedCount() {
  return Object.values(RENDERED.cues).reduce((n, keys) => n + Object.keys(keys).length, 0) + Object.keys(RENDERED.stingers).length;
}

export class Music {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.current = null;
    this.key = 'C';
    this.buffers = new Map();
    this.node = null;
  }
  // Browsers only allow audio after a click: call this from the first one.
  unlock() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try { this.ctx = new AudioContext(); } catch { this.ctx = null; }
  }
  setKey(key) { this.key = key; }
  async load(url) {
    if (this.buffers.has(url)) return this.buffers.get(url);
    const res = await fetch(url);
    const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
    this.buffers.set(url, buf);
    return buf;
  }
  // Switch cue: the outgoing loop fades out under the incoming one.
  async cue(id) {
    if (this.current === id) return;
    this.current = id;
    const url = RENDERED.cues[id]?.[this.key];
    const old = this.node;
    if (old && this.ctx) {
      old.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      setTimeout(() => { try { old.src.stop(); } catch { /* already stopped */ } }, 2500);
      this.node = null;
    }
    if (!url || !this.ctx || !this.enabled) return;
    try {
      const buf = await this.load(url);
      if (this.current !== id) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.6);
      src.connect(gain).connect(this.ctx.destination);
      src.start();
      this.node = { src, gain };
    } catch { /* a missing render stays silent */ }
  }
  fadeOut() { this.cue(null); }
  async stinger(id) {
    const url = RENDERED.stingers[id];
    if (!url || !this.ctx || !this.enabled) return;
    try {
      const buf = await this.load(url);
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.6;
      src.buffer = buf;
      src.connect(gain).connect(this.ctx.destination);
      src.start();
    } catch { /* silent */ }
  }
  status() {
    return renderedCount() ? `Music: ${this.current || 'none'} in ${this.key}` : 'Music: loops not rendered yet';
  }
}
