// Country names: syllable tables, shape rules and a reject list.
// Shape rules (from the brief): 2 or 3 syllables, 5 to 12 letters, no more
// than two consonants in a row, no triple vowels, patterns common in English,
// Romance and Nordic place names, and no two names on one map sharing their
// first three letters.

export const STYLES = {
  romance: {
    onsets: ['b', 'c', 'd', 'f', 'g', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'br', 'tr', 'pr', 'gr'],
    nuclei: ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o'],
    codas: ['', '', '', '', 'n', 'r', 'l', 's'],
    prefixes: ['cal', 'mar', 'sol', 'val', 'bel', 'por', 'san', 'cor', 'mon', 'ser', 'tal', 'ver'],
    stemSyllables: 2,
    endings: ['ia', 'ona', 'era', 'ano', 'ella', 'ino', 'essa', 'ara', 'ola', 'enza', 'ago', 'ura', 'ida', 'ena', 'ossa', 'ante', 'oria', 'esca'],
  },
  nordic: {
    onsets: ['b', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'r', 's', 't', 'v', 'sk', 'st', 'sv', 'br', 'gr', 'tr', 'fr'],
    nuclei: ['a', 'e', 'i', 'o', 'u', 'y', 'a', 'o', 'ei', 'au'],
    codas: ['', '', '', 'n', 'r', 'l', 's', 'rk', 'nd', 'ld'],
    prefixes: ['nor', 'ast', 'ul', 'tor', 'hal', 'ris', 'sol', 'eid', 'kal', 'ost', 'vin', 'ar'],
    stemSyllables: 1,
    endings: ['vik', 'heim', 'mark', 'sund', 'holm', 'lund', 'by', 'stad', 'dal', 'ness', 'fjord', 'borg', 'vang', 'havn', 'ey', 'oy', 'strand'],
  },
  english: {
    onsets: ['b', 'c', 'd', 'f', 'g', 'h', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w', 'br', 'cr', 'st', 'th', 'sh'],
    nuclei: ['a', 'e', 'i', 'o', 'u', 'ea', 'ai'],
    codas: ['', '', 'n', 'r', 'l', 's', 'm'],
    prefixes: ['ash', 'elm', 'wy', 'ald', 'ever', 'pen', 'hay', 'kes', 'whit', 'brad', 'tam', 'lin'],
    stemSyllables: 1,
    endings: ['ton', 'ford', 'wick', 'ley', 'more', 'dale', 'port', 'mere', 'combe', 'bury', 'stow', 'mouth', 'den', 'holt', 'cliffe', 'by'],
  },
};

const STYLE_KEYS = Object.keys(STYLES);

// Real countries, written lower case without spaces or punctuation.
export const REAL_COUNTRIES = `afghanistan albania algeria andorra angola antigua argentina armenia australia austria azerbaijan bahamas bahrain bangladesh barbados belarus belgium belize benin bhutan bolivia bosnia botswana brazil brunei bulgaria burkina burundi cambodia cameroon canada capeverde chad chile china colombia comoros congo costarica croatia cuba cyprus czechia denmark djibouti dominica ecuador egypt elsalvador england eritrea estonia eswatini ethiopia fiji finland france gabon gambia georgia germany ghana greece grenada guatemala guinea guyana haiti honduras hungary iceland india indonesia iran iraq ireland israel italy jamaica japan jordan kazakhstan kenya kiribati kosovo kuwait kyrgyzstan laos latvia lebanon lesotho liberia libya liechtenstein lithuania luxembourg madagascar malawi malaysia maldives mali malta mauritania mauritius mexico micronesia moldova monaco mongolia montenegro morocco mozambique myanmar namibia nauru nepal netherlands holland newzealand nicaragua niger nigeria northkorea norway oman pakistan palau palestine panama paraguay peru philippines poland portugal qatar romania russia rwanda samoa sanmarino saudiarabia scotland senegal serbia seychelles sierraleone singapore slovakia slovenia somalia southafrica spain srilanka sudan suriname sweden switzerland syria taiwan tajikistan tanzania thailand timor togo tonga trinidad tunisia turkey turkmenistan tuvalu uganda ukraine uruguay uzbekistan vanuatu vatican venezuela vietnam wales yemen zambia zimbabwe greenland gibraltar bermuda aruba curacao corsica sicily sardinia crete tasmania borneo sumatra java bali madeira azores faroe iberia persia prussia burma ceylon siam zaire rhodesia gaul albion caledonia hibernia scandinavia lapland sardegna andalusia catalonia galicia bavaria saxony lombardy tuscany provence brittany normandy cornwall devon dorset kent essex sussex york durham bristol oxford cambridge stockholm oslo bergen malmo lisbon porto verona padua florida lorida everton della sienna milano roma napoli genoa torino palermo marseille lyon bordeaux nantes calais dover brighton reading`.split(/\s+/);

// Common English words that could fall out of the tables.
export const COMMON_WORDS = `about above after again along among apple arena armor ashore banana barber barrel barren basil batter beacon bearer beaten bedlam belong bellow better binder bitter blunder bodega bolero bonbon border bottle bounty bowl brandy bravo breaker bridle broken bundle burden burrow butter cabana cabin calla camera camper candle canter canto carbon cargo carton casino castle cellar cement center cinema citadel coffee comet common cooler copper corner cotton county cover crater credit damper dancer danger debtor dental dinner doctor dollar donor dormer dragon drama ember enter error fabric falcon fallen farmer fennel ferry fester fiddle finder finger fodder folder fondue forbid forest former fossil founder garden garter gender ginger golden gonna gopher gospel guitar hammer hamlet harbor harder hello helmet hermit hinder holder hollow honest honey horror hunter kennel kernel kettle killer kingdom kitten ladder lagoon lambda lancer larder later latter leader leather lemon lesson letter liner litter lobster locker lodger lumber manner manor marble marina marker market marrow master matter meadow medal member mentor mercy merger metal meter middle mirror mister mitten modern molten monster morrow motor murder muster mutton napkin nectar netter number oven paddle palace palm panel panda pardon parlor parrot pastor patter pebble pellet pepper petal pillow pirate planet plaster pocket poker polka potter powder prison puddle punter rabbit racer radar raider rambler ranger rascal rattle raven reason rebel record relic remedy render renter rescue ribbon riddle ripple river robber rocket roster rubber rudder ruler saddle sailor salad salmon salon salter sandal sander santa saver scholar seller senior settle shelter silver simmer singer sister soda solder sonnet spider spinner spoon summer sunder super surfer tailor talent tango tandem tanner temper tender tennis terror thunder ticket timber tinder toddler tomato tonne torso tower trader trolley tundra modal tunnel turban turtle under valley velvet vendor venom verbal villa vinegar violin wander wanton warden warmer weather wedding winter wonder yonder bandana cabaret calamari camembert cantina carousel caravan casserole colander corridor dandelion domino fandango galleon gondola halloween limbo lasagna macaroni mandolin marinara mascara mozzarella oregano panorama piano piazza pizza poncho rodeo romeo salsa sombrero sonata stiletto tornado umbrella vanilla verandah volcano harbour holland lander hottest bottom button cotton hammock seaport sunderland shores morning evening someone anyone nobody wholesome handsome lonesome welcome become sesame banner barter garner larger mortar porter sorter sorrow borrow barrow narrow farrow fellow mellow yellow willow pillow window minnow shallow swallow wallow tallow`.split(/\s+/);

// Substrings that make a name read as a word nobody wants on a map.
export const BAD_SUBSTRINGS = ['fuk', 'fuc', 'shit', 'cunt', 'dick', 'cock', 'puss', 'slut', 'whor', 'nazi', 'rape', 'anal', 'anus', 'tit', 'butt', 'poo', 'pee', 'fart', 'piss', 'dung', 'turd', 'bum', 'sex', 'nig', 'fag', 'kill', 'dead', 'die', 'damn', 'hell', 'crap', 'snot', 'puke', 'vomit', 'mucus', 'pus'];

const REJECT = new Set([...REAL_COUNTRIES, ...COMMON_WORDS]);

const VOWELS = 'aeiouy';
const isVowel = (ch) => VOWELS.includes(ch);
const GOOD_VOWEL_PAIRS = ['ai', 'au', 'ea', 'ei', 'ia', 'io', 'ou', 'ey', 'oy', 'ay', 'ie', 'ua'];

export function syllableCount(name) {
  const s = name.toLowerCase();
  let count = 0, prev = false;
  for (let i = 0; i < s.length; i++) {
    const v = isVowel(s[i]);
    if (v && !prev) count++;
    prev = v;
  }
  // A silent final e after a consonant ("more", "dale") is not a syllable.
  if (/[^aeiouy]e$/.test(s) && count > 1) count--;
  return count;
}

// Returns a list of rule failures (empty when the name passes).
export function checkShape(name) {
  const s = name.toLowerCase();
  const fails = [];
  if (!/^[a-z]+$/.test(s)) fails.push('letters only');
  if (s.length < 5 || s.length > 12) fails.push('length 5-12');
  const syl = syllableCount(s);
  if (syl < 2 || syl > 3) fails.push('2-3 syllables');
  if (/[^aeiouy]{3}/.test(s)) fails.push('max two consonants in a row');
  if (/[aeiouy]{3}/.test(s)) fails.push('no triple vowels');
  if (/h[^aeiouy]/.test(s)) fails.push('h before a consonant');
  if (/w[^aeiouyr]/.test(s)) fails.push('w before a consonant');
  if (/v[^aeiouyr]/.test(s)) fails.push('v before a consonant');
  if (/(..+)\1/.test(s)) fails.push('repeated syllable');
  if (/^(.)\1/.test(s)) fails.push('doubled first letter');
  if (/([^aeiouy])\1[^aeiouy]/.test(s)) fails.push('double consonant cluster');
  const pairs = s.match(/[aeiouy]{2}/g) || [];
  if (pairs.some((p) => !GOOD_VOWEL_PAIRS.includes(p))) fails.push('awkward vowel pair');
  if (/([bcdfgkmnpt])([bcdfgkmnpt])$/.test(s) && !/(nd|nt|rk|rd|ld|ck|mb|mp|nk)$/.test(s)) fails.push('hard final cluster');
  return fails;
}

export function checkReject(name, others = []) {
  const s = name.toLowerCase();
  const fails = [];
  if (REJECT.has(s)) fails.push('reject list');
  for (const bad of BAD_SUBSTRINGS) if (s.includes(bad)) { fails.push('bad substring'); break; }
  for (const o of others) {
    const t = o.toLowerCase();
    if (t === s) fails.push('already on map');
    else if (t.slice(0, 3) === s.slice(0, 3)) fails.push('shares first three letters');
  }
  return fails;
}

const SINGLE_VOWELS = ['a', 'e', 'i', 'o', 'u'];

// A stem (a fixed prefix, or one or two built syllables) plus an ending.
function buildCandidate(rng, style) {
  const t = STYLES[style];
  let stem;
  if (rng.chance(0.3)) {
    stem = rng.pick(t.prefixes);
  } else {
    const syllables = t.stemSyllables > 1 && rng.chance(0.35) ? 2 : 1;
    stem = '';
    for (let i = 0; i < syllables; i++) {
      const nucleus = syllables > 1 ? rng.pick(SINGLE_VOWELS) : rng.pick(t.nuclei);
      const coda = i === syllables - 1 ? rng.pick(t.codas) : '';
      stem += rng.pick(t.onsets) + nucleus + coda;
    }
  }
  const ending = rng.pick(t.endings);
  // "Dogo" + "ena" reads badly: drop the stem's last vowel before a vowel ending.
  if (isVowel(ending[0]) && isVowel(stem[stem.length - 1])) stem = stem.slice(0, -1);
  const s = stem + ending;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function generateName(rng, existing = [], styleWeights = null) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const style = styleWeights ? rng.weighted(STYLE_KEYS, (k) => styleWeights[k] ?? 1) : rng.pick(STYLE_KEYS);
    const name = buildCandidate(rng, style);
    if (checkShape(name).length) continue;
    if (checkReject(name, existing).length) continue;
    return name;
  }
  throw new Error('name generator exhausted');
}

// Region tags lean the style: cold places sound Nordic, warm ones Romance.
export const STYLE_BY_TAG = {
  ice: { nordic: 5, english: 1, romance: 0.3 },
  conifers: { nordic: 3, english: 2, romance: 0.5 },
  palms: { romance: 3, english: 1, nordic: 0.3 },
  dunes: { romance: 3, english: 1, nordic: 0.3 },
  mangroves: { romance: 2, english: 2, nordic: 0.3 },
};

export function generateNames(rng, count, tagsFor = () => null) {
  const names = [];
  for (let i = 0; i < count; i++) {
    const tag = tagsFor(i);
    names.push(generateName(rng, names, tag ? STYLE_BY_TAG[tag] : null));
  }
  return names;
}
