// Quotes and blanks. The three answer countries are chosen first; then a
// hand-written frame is filled with them (in order A, B, C) and the day's
// facts, the full message is cut mid-word into three fragments (one name in
// each), and each name gets a pattern that shows about 40% of its letters,
// never the first, and matches exactly one country on the map.
import { stream } from './rng.js';

// t: which answer the letter names as the treasure country.
export const FRAMES = [
  { t: 'C', text: 'Third night of {weather} off {A}. Traded rope for bread in {B}, then buried the chest on {C} beneath a rock shaped like a {animal}.' },
  { t: 'A', text: 'The gold is on {A}, not where the old chart says. We fled the {weather} past {B} and lost the mate near {C}. Tell nobody on the {sea}.' },
  { t: 'B', text: 'If the {weather} holds, row from {A} to {B} and dig where the {animal} sleeps. Skip {C} entirely, the cook there is a liar.' },
  { t: 'C', text: 'Left {A} at dawn, sold the parrot in {B}, and through the {weather} we made {C}. The chest lies three paces from the old {animal} nest.' },
  { t: 'A', text: 'Mother, the treasure stays on {A} till I return. The {sea} was cruel, {B} was crueller, and {C} was simply dull.' },
  { t: 'B', text: 'Ignore {A}, it is all gulls and gossip. The coin is buried on {B} by the tall stone. We sail for {C} when the {weather} lifts.' },
  { t: 'C', text: 'Do not trust the harbour-master of {A}. Stock water in {B}. The chest sleeps on {C} where the {animal} tracks end at the tide.' },
  { t: 'A', text: 'Buried our share on {A} below the third ridge. Then the {weather} chased us past {B} and all the way to {C}. Bring a good spade.' },
  { t: 'B', text: 'We waited out the {weather} on {A}, then hid the strongbox on {B} near {near}. {C} would not let us land, rude people.' },
  { t: 'C', text: 'The map burned at {A}. I remember only this: past {B}, round the reef, and the treasure on {C}, under the {animal} rock.' },
  { t: 'A', text: 'The {sea} took our mast but not our luck. It is all on {A}, wrapped in sailcloth. Tell {B} nothing, and tell {C} even less.' },
  { t: 'B', text: 'Cargo of tea from {A}, and a fiddler on {B} who guards the gold for us now. On to {C} if the {weather} allows.' },
  { t: 'C', text: 'From {A} with love. The tide at {B} nearly had us. The chest is safe on {C}, two hundred steps from the {animal} pool.' },
  { t: 'A', text: 'Hid the brass box on {A} by the {animal} burrows. We drank to it in {B} and slept it off in {C}. Mind the {weather}.' },
  { t: 'B', text: 'Never sail {A} in the {weather}. The chest is on {B}, behind the chapel. And never trust a map bought in {C}.' },
  { t: 'C', text: 'Finder, if this reaches you: {A} is watched, {B} is flooded, so the gold went to {C}, near {near}. Love from the {sea}.' },
  { t: 'A', text: 'The prize is on {A}, in a cave the {animal} uses. Mapped it twice, lost the map at {B}, and drew it again in {C}.' },
  { t: 'B', text: 'Rowed past {A} in the {weather}, counted gulls at {B}, and buried the lot there by the leaning post. {C} was a mistake.' },
  { t: 'C', text: 'Too much {weather} at {A}, too many cousins at {B}. The chest is hidden on {C}, under the stone with a {animal} carved in it.' },
  { t: 'A', text: 'Whoever finds this: dig on {A}, by the {animal} rocks. We were chased by the {weather} to {B} and then to {C}. Good luck.' },
  { t: 'B', text: 'The crew sang from {A} to {B}, where we buried the gold, and sulked from there to {C}. The {sea} was calm, the captain was not.' },
  { t: 'C', text: 'Sold the map in {A}, bought it back in {B}, and followed it to {C}. The chest is still there under the {animal} tree.' },
  { t: 'A', text: 'On {A} we buried it, under the {animal} rock. The {weather} kept us from {B}, and {C} we only saw by moonlight.' },
  { t: 'B', text: 'Bread from {A}, the chest left with friends on {B}, and a sore head from {C}. That is the whole voyage, more or less.' },
  { t: 'C', text: 'Cross the {sea} from {A}, keep {B} to port, and land on {C} where the {animal} gathers. Dig where the shadows meet at noon.' },
  { t: 'A', text: 'Remember {A}. That is where it lies. The rest of the voyage was {weather}, then {B}, then bad soup, then {C}, then more {weather}.' },
  { t: 'B', text: 'My dear, I left {A} too soon and hid our savings on {B}, near {near}. Do not come looking in {C}. It rains there.' },
  { t: 'C', text: 'Out of {A} on the morning tide, out of luck by {B}, and out of the {weather} at last on {C}, where the chest is buried deep.' },
  { t: 'A', text: 'The old pirate of {A} kept his gold in a {animal} burrow there, and there it stays. We tried {B} first, then {C}, then went back.' },
  { t: 'B', text: 'Tell the harbour of {A} we are well. The chest is on {B}, beneath the bell tower. We winter in {C} if the {weather} turns.' },
  { t: 'C', text: 'First {A}, then {B}, then the long {weather} to {C}, where we put the chest under a cairn and a very cross {animal}.' },
  { t: 'A', text: 'Gold on {A}, buried by the well. Do not believe the stories from {B}. Do not eat the fish in {C}. Do enjoy the {sea}.' },
  { t: 'B', text: 'Escaped {A} in the {weather}, found {B} quiet and kind, buried the chest by its lighthouse, and left for {C} at dawn.' },
  { t: 'C', text: 'We paid the ferry at {A}, the toll at {B}, and the price of the {weather} at {C}, where the treasure waits under the {animal} stone.' },
  { t: 'A', text: 'Our treasure stays on {A}. {B} tried to buy it. {C} tried to steal it. A {animal} has been guarding it ever since.' },
  { t: 'B', text: 'Charted {A} in the {weather}, then landed on {B} and buried the chest by the old fort. {C} had nothing for us at all.' },
];

export const SEA_WORDS = ['Tallow', 'Pewter', 'Lantern', 'Saffron', 'Copper', 'Gannet', 'Velvet', 'Marrow', 'Hollow', 'Brine', 'Kelp', 'Amber', 'Glass', 'Cobalt', 'Oyster', 'Bellwether', 'Mizzen', 'Halyard'];
export const SEA_KINDS = ['Sea', 'Reach', 'Sound', 'Deep'];

export const MESSAGE_LEN = { min: 120, max: 180 };
export const REVEAL_RATE = 0.4;

const isLetter = (ch) => /[A-Za-z]/.test(ch || '');

export function fillFrame(frame, names, facts) {
  // Returns the text and the [start, end) span of each slot as filled.
  const spans = {};
  let out = '';
  const re = /\{(\w+)\}/g;
  let last = 0, m;
  while ((m = re.exec(frame.text))) {
    out += frame.text.slice(last, m.index);
    const key = m[1];
    const value = key === 'A' || key === 'B' || key === 'C' ? names[key] : facts[key];
    if (!spans[key]) spans[key] = [];
    spans[key].push([out.length, out.length + value.length]);
    out += value;
    last = m.index + m[0].length;
  }
  out += frame.text.slice(last);
  return { text: out, spans };
}

function cutCandidates(text, from, to, avoid) {
  // Positions p (cut before text[p]) strictly inside a word of 4+ letters.
  const c = [];
  for (let p = from + 1; p < to; p++) {
    if (!isLetter(text[p - 1]) || !isLetter(text[p])) continue;
    if (avoid.some(([a, b]) => p > a && p < b)) continue;
    let s = p; while (isLetter(text[s - 1])) s--;
    let e = p; while (isLetter(text[e])) e++;
    if (e - s >= 4) c.push(p);
  }
  return c;
}

export function patternMatches(name, shown, candidate) {
  if (candidate.length !== name.length) return false;
  const a = name.toLowerCase(), b = candidate.toLowerCase();
  for (let i = 0; i < a.length; i++) if (shown[i] && a[i] !== b[i]) return false;
  return true;
}

export function matchingNames(name, shown, allNames) {
  return allNames.filter((n) => patternMatches(name, shown, n));
}

export function makePattern(rng, name, allNames, rate = REVEAL_RATE) {
  const L = name.length;
  const base = Math.max(1, Math.round(L * rate));
  const ks = [base, base + 1, base - 1, base + 2];
  for (let k = base + 3; k < L; k++) ks.push(k);
  for (const k of ks) {
    if (k < 1 || k > L - 1) continue;
    for (let t = 0; t < 300; t++) {
      const pos = rng.shuffle([...Array(L - 1).keys()].map((i) => i + 1)).slice(0, k);
      const shown = Array.from({ length: L }, (_, i) => pos.includes(i));
      if (matchingNames(name, shown, allNames).length === 1) return shown;
    }
  }
  return null;
}

// A name can only get a unique pattern if no other name of the same length
// differs from it in the first letter alone (the first letter is never shown).
export function canBeUnique(name, allNames) {
  const tail = name.slice(1).toLowerCase();
  return !allNames.some((n) => n !== name && n.length === name.length && n.slice(1).toLowerCase() === tail);
}

export function patternString(name, shown) {
  return [...name].map((ch, i) => (shown[i] ? ch.toUpperCase() : '_')).join('');
}

// answers: three country ids (in bottle order); facts: { sea, animal,
// weather, near } where near is a country name.
export function buildPuzzle(seed, map, answers, factsFor) {
  const rng = stream(seed, 'quotes');
  const allNames = map.countries.map((c) => c.name);
  const names = { A: map.countries[answers[0]].name, B: map.countries[answers[1]].name, C: map.countries[answers[2]].name };
  const frames = rng.shuffle(FRAMES.map((f, i) => ({ ...f, id: i })));
  let best = null;
  for (const frame of frames) {
    const treasureId = answers['ABC'.indexOf(frame.t)];
    const facts = factsFor(treasureId, rng);
    const { text, spans } = fillFrame(frame, names, facts);
    const [a] = spans.A, [b] = spans.B, [c] = spans.C;
    const avoid = [a, b, c, ...(spans.near || [])];
    const c1 = cutCandidates(text, a[1], b[0], avoid);
    const c2 = cutCandidates(text, b[1], c[0], avoid);
    if (!c1.length || !c2.length) continue;
    const inRange = text.length >= MESSAGE_LEN.min && text.length <= MESSAGE_LEN.max;
    const cand = { frame, treasureId, facts, text, spans, c1, c2 };
    if (inRange) { best = cand; break; }
    if (!best || Math.abs(text.length - 150) < Math.abs(best.text.length - 150)) best = cand;
  }
  if (!best) throw new Error('no frame fits');
  const { frame, treasureId, facts, text, spans } = best;
  const cut1 = rng.pick(best.c1), cut2 = rng.pick(best.c2);
  const bounds = [[0, cut1], [cut1, cut2], [cut2, text.length]];
  const fragments = bounds.map(([s, e], i) => {
    const key = 'ABC'[i];
    const [ns, ne] = spans[key][0];
    const name = names[key];
    const shown = makePattern(rng, name, allNames);
    return {
      index: i,
      answer: answers[i],
      text: text.slice(s, e),
      start: s,
      end: e,
      nameStart: ns - s,
      nameEnd: ne - s,
      name,
      shown,
      pattern: shown ? patternString(name, shown) : null,
    };
  });
  return {
    frameId: frame.id,
    treasureSlot: frame.t,
    treasureId,
    message: text,
    facts,
    fragments,
  };
}

export function rebuildMessage(fragments) {
  return fragments.map((f) => f.text).join('');
}

// The letter names its treasure country: read it back from the rebuilt text.
export function treasureFromMessage(puzzle, map) {
  const full = rebuildMessage(puzzle.fragments);
  const name = map.countries[puzzle.treasureId].name;
  return full.includes(name) ? puzzle.treasureId : -1;
}

export function puzzleChecks(puzzle, map) {
  const problems = [];
  const allNames = map.countries.map((c) => c.name);
  const full = rebuildMessage(puzzle.fragments);
  if (full !== puzzle.message) problems.push('fragments do not rebuild the message');
  if (full.length < MESSAGE_LEN.min || full.length > MESSAGE_LEN.max) problems.push(`message length ${full.length}`);
  puzzle.fragments.forEach((f, i) => {
    if (!f.shown) { problems.push(`fragment ${i + 1}: no unique pattern`); return; }
    if (f.shown[0]) problems.push(`fragment ${i + 1}: first letter shown`);
    const m = matchingNames(f.name, f.shown, allNames);
    if (m.length !== 1) problems.push(`fragment ${i + 1}: pattern matches ${m.length} names`);
    if (f.text.slice(f.nameStart, f.nameEnd) !== f.name) problems.push(`fragment ${i + 1}: name not inside`);
    const firstCut = i > 0, lastCut = i < 2;
    if (firstCut && !(isLetter(full[f.start - 1]) && isLetter(full[f.start]))) problems.push(`fragment ${i + 1}: starts on a clean break`);
    if (lastCut && !(isLetter(full[f.end - 1]) && isLetter(full[f.end]))) problems.push(`fragment ${i + 1}: ends on a clean break`);
  });
  if (treasureFromMessage(puzzle, map) !== puzzle.treasureId) problems.push('message does not name the treasure');
  return problems;
}
