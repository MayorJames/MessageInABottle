# Message in a Bottle: build brief

A daily puzzle built on generated maps and generated quotes. Each day one seed makes one map, three bottles, a pickup scene, and (if you solve all three) an arrival scene and a three-photo reel of the pirate explorer on the treasure country.

Look: pirate explorer meets cozy yacht chic. 16-bit sprites, simple backgrounds, a limited palette per scene (16 to 24 colours). Palette leans on deep teal sea, cream sails, varnished mahogany, brass fittings, faded red pennants, and striped awnings.

Same seed, same day, same everything: the map, the bottles, the pickup beach, the arrival.

Each item below has three parts:
- **Build:** what to create.
- **Execute:** how it runs in the game.
- **Test:** how we know it works.

---

## Stage 1: Opening animation

A looping animation: dusk sea, a bottle bobbing, a title card. Dressed with floating sprites (see Scene dressing). It runs with the title loop (see Music).

### Build
- Sea and sky layers, a bottle sprite with a bob animation, a title card, and the title loop asset.
- Floating props from the sea pools, in three depth layers.

### Execute
- The animation loops forever until the player clicks.
- Click anywhere to go to the menu. The first click also unlocks audio (browser rule), so the title loop starts there.

### Test
- The loop point is seamless (no jump in the bob or the props).
- A click at any point during the loop reaches the menu, and the title loop starts on that click.
- No browser autoplay warning appears.

## Stage 2: Menu

- One main button: "Today's voyage". It starts the daily puzzle.
- The menu shows today's map with its generated country names visible.
- Optional later: an archive of past days, and a local run log (fastest time per day, stored in localStorage).

### Build
- Menu screen with the button, the day's map, and the country labels from the map generator.
- Props framing the map (see Scene dressing).
- Optional: a localStorage run log keyed by date.

### Execute
- Opening the menu generates today's map from the day seed, then draws it.
- "Today's voyage" passes the seed to Stage 3.

### Test
- The same date always shows the same map and labels.
- Labels match the country names in the generated map data, with no missing or overlapping labels.
- The button is reachable by keyboard.

## Stage 3: Pickup scene

- A sprite walks in from the left or right edge, wades out, and picks up the bottle from the water.
- The beach is procedurally composed from asset pools: plants, beaches, water tiles, fish, artifacts, treasure, debris.
  - Each asset is tagged with a biome (sand, reef, rock, mangrove, ice) and a size class.
  - Composition: sky, sea, shore layers; then 3 to 6 props placed from the pools by the day seed. No prop overlaps the pickup spot.
- The bottle the sprite picks up is the first of the three bottles.
- Music: the pickup loop (bossa nova with shanty layer, see Music).

### Build
- Asset pools, tagged by biome and size class, with the sprite's walk and wade animation.
- Composition code: layer the sky, sea and shore, then place props from the pools by the day seed, avoiding the pickup spot.

### Execute
- The sprite enters, walks to the water, and picks up the bottle, which then becomes bottle 1 in Stage 4.
- The pickup loop plays from entry to pickup.

### Test
- The same seed produces the same beach and props.
- No prop overlaps the pickup spot or the sprite's path.
- Each biome tag has at least one asset in its pool.

## Stage 4: Bottle rounds (3 rounds, same map)

Each round:

1. The bottle opens. A toggleable reader panel shows the message fragment. Keyboard key and an on-screen button both toggle it.
2. The fragment has a pattern: some letters are shown, some are blank. The blank positions are the letters of one country name on the map.
3. The player clicks a country on the map.
   - Timer starts on the first bottle open and stops on the correct pick.
   - A wrong pick adds a 5-second penalty and a short shake. It does not eliminate the player.
4. Round ends. The transition plays (below), then the next bottle opens.

Scoring: total time across the three rounds plus penalties. Lower is better. Show the total at the end.

The three fragments come from one full message, cut at inconvenient points (mid-word, mid-phrase), so no single fragment reads as a sentence. The full message is recombined only in the arrival scene.

Music: the rounds loop (shanty layer, untimed). The timer is shown on screen only. The loop never speeds up with it.

### Build
- The map view with clickable countries (at least 24×24 px hit areas).
- The reader panel: a toggle for the fragment, with the pattern and blanks.
- The timer, the penalty logic, the shake, and the score screen.
- The transition scene (below).

### Execute
- Each round opens its bottle, starts the timer on first open, and waits for a pick.
- A correct pick stops the timer and triggers the transition to the next bottle.
- A wrong pick adds 5 seconds and shakes the map. The round stays open.
- After round 3 with all correct, the ship sails to the treasure country (Stage 5).

### Test
- Each round's answer country matches the fragment's pattern uniquely (see Quotes and blanks).
- A wrong pick adds exactly 5 seconds, and the timer keeps running.
- The timer never runs during the transition.
- The total time on the score screen equals the sum of the round times plus penalties.
- Keyboard can open the reader and select countries.

### Transition between rounds

A short animation (about 3 to 4 seconds) that blends the beach of the country just answered into the beach of the next bottle's country, with the player's ship crossing the screen.
- Both beaches are composed from the same sprite pools as the pickup scene, keyed to each country's region tags.
- The two backgrounds cross-fade in a soft horizontal wipe. The ship sails left to right across the middle layer, and its wake stays on the water behind it.
- Props that belong to both biomes (sea, sky) carry through; props from one biome fade out, and props from the other fade in.
- The timer has already stopped at the correct pick, so the transition never adds time. Don't start it again until the next bottle opens.
- Music: the rounds loop carries through the transition, so the score doesn't change between bottles.
- After round 3, the ship sails to the treasure country, which leads into the arrival scene.

#### Build
- Two beach composites, the ship sprite with its wake, and a cross-fade wipe.

#### Execute
- Plays between rounds, with the rounds loop continuing underneath.

#### Test
- The transition runs 3 to 4 seconds and ends on the next bottle's beach.
- The ship crosses the full width without clipping.
- No props from either beach pop in mid-frame (they fade).

## Stage 5: Arrival (only if all three are right)

- The player does not pick the treasure country. The full message, rebuilt from the three fragments, names it.
- The arrival scene: the pirate explorer walks onto the beach of the treasure country. The scene is composed from sprites keyed to the country's region tags (palms, conifers, ice, dunes, mangroves). Flag and country name appear on screen.
- Then a three-photo reel: three frames of the explorer in three locations around that country. Locations come from the country's landmark list in the lore bank. Each frame has a short caption.
- Music: the arrival loop (ballad, on land, no shanty layer), then the photo reel loop (bossa nova).

### Build
- Arrival beach composed from region sprite pools, the explorer walk animation, the flag and name overlay.
- Three reel frames with captions, pulled from the landmark list in the lore bank.

### Execute
- Starts only when the three bottle answers are all correct.
- Rebuilds the full message from the three fragments, reads the treasure country from it, and loads that country's beach and lore.
- Plays the arrival walk, then the three reel frames in order.

### Test
- The treasure country named by the rebuilt message matches the country in the lore bank.
- Each reel frame's caption matches a landmark in that country's entry.
- Arrival never starts when any bottle answer is wrong.

## Stage 5b: Not all three right (failure ending)

The arrival plays only when all three bottles are solved. Every other ending is this scene. The current design has no ending for a run that is short of three, so the ocean transition loops with no result. This fixes that.

- **Give up on a bottle:** each round has a "Give up" button. It reveals the answer country, marks that bottle as not solved, and moves on. The timer stops at the give-up. No penalty is added, but the run cannot reach arrival.
- **Ending:** after round 3, if any bottle was given up, the ship turns for home instead of sailing to the treasure country.
- **Scene:** a short scene of about 6 to 8 seconds. The ship sails back to the harbour and the sails drop. Then the score screen shows which bottles were solved, the total time, and the answer for each bottle.
- **Music:** the rounds loop fades out under the ending, then the menu loads.
- **One run per day:** after the ending, the only button is "Back to menu". The same day cannot be replayed.

### Build
- A failure scene: the ship's return sprite, the harbour, the sails-down animation, and the score screen with the solved list.
- The "Give up" button on each round, and the branch after round 3.

### Execute
- Give-up stops the timer, reveals the answer, and plays the transition once.
- After round 3, the run goes to arrival only if all three bottles were solved. Otherwise it goes to this ending.

### Test
- Giving up on bottle 2 reaches this ending, not arrival.
- The ending plays once and never repeats the ocean back-and-forth.
- The score screen lists exactly the bottles that were solved, with their answers.
- Arrival never starts after a give-up.

---

## Generation rules

### Country names

#### Build
- Syllable tables: onset, nucleus, coda, with the shape rules below.
- A reject list: real country names, common English words, and names already on the map.

#### Execute
- Generate a name for each country from the day seed, applying the shape rules and the reject list.
- Shape rules:
  - 2 or 3 syllables.
  - 5 to 12 letters total (the map label limit).
  - Alternate consonant and vowel clusters. No more than two consonants in a row. No triple vowels.
  - Use letter patterns common in English, Romance, and Nordic place names.
- No two countries on one map share the same first three letters.

#### Test
- Generate 50 names and read them out loud. If more than 1 in 5 sound unpronounceable or silly, tighten the tables.
- Automated: no name matches the reject list, and no two names on one map share a first-three-letter prefix.

### Maps

#### Build
- Land mask from fractal noise, a Voronoi generator with Lloyd relaxation, and a size check.

#### Execute
- Generate the land mask with fractal noise (threshold to land and sea).
- Place 24 to 40 seed points on land. Build Voronoi regions, clip to land, then run 2 to 3 Lloyd relaxation passes so the shapes are even.
- Minimum size rule: no country may be too small to see or click.
  - At the game's render size (1280×720 reference), every country's inscribed circle must have a radius of at least 10 px.
  - Every country must have a clickable area of at least 24×24 px.
  - If a country fails, merge it into the neighbour with the longest shared border. If that breaks the map, regenerate the seed.
- Islands below the same size rule are merged into the mainland or dropped.
- Labels sit at each region's visual centre. A label that does not fit is shortened or hidden.
- The three bottle countries must be distinct and not share a border, so the border itself can't give the answer away.

#### Test
- Run 50 random seeds: zero countries below the size rule, zero bottle countries that share a border.
- Every label fits inside its country, or is hidden.
- Every country has a clickable area of at least 24×24 px at the reference size.

### Quotes and blanks

#### Build
- 30 to 40 hand-written sentence frames with slots.
- A fragment cutter that splits the full message at inconvenient points.
- A pattern generator that shows about 40% of a country's letters.

#### Execute
- Fill the frames from the day's generated facts (a sea name, a nearby country, a local animal, a weather word). The result is a full message of about 120 to 180 characters.
- Cut the full message into three fragments at inconvenient points.
- Each fragment's pattern:
  - Each letter of the answer country name is either shown or blank.
  - Show about 40% of letters, chosen at random but never the first letter.
  - The blanks must read as the answer country's name when filled.
- The three answer countries are chosen first. The full message is then written so each fragment's pattern fits its country.

#### Test
- Uniqueness check: the pattern must match exactly one country name on the map (case-insensitive). If it matches two or more, regenerate the fragment.
- The shown letters are never the first letter.
- Read each full message aloud to check that the fragments rebuild it, and that no single fragment reads as a full sentence.

## Lore and sprites

Build a lore bank in the same folder layout Night Forger uses: `lore/story.md`, `lore/characters/`, `lore/worldbuilding/locations/`, `lore/continuity/`, and a `style-sheet.md`.

- The pirate explorer is the protagonist. Give them a name and a short voice guide.
- Every treasure-eligible country needs a lore entry with: region tags, a landmark list (at least 5, for the photo reel), one local character, and a one-line hook.
- Generated countries without an entry fall back to a generic region entry. Ship with 40 or more filled entries before launch.
- Sprite pools: one set per region (beach, palm, conifer, dune, ice, mangrove), plus the pirate explorer in poses for pickup, walking, reel frames, and a celebratory pose.

### Build
- The lore folder layout, the explorer's voice guide, and at least 40 country entries.
- Sprite sheets: one pool per region, plus explorer poses.

### Execute
- The arrival and reel read the treasure country's entry: its region tags pick the sprite pool, and its landmarks pick the reel locations.
- A country with no entry uses the generic region entry.

### Test
- Every treasure-eligible country has an entry with region tags, at least 5 landmarks, one character, and a hook.
- Every region tag has a sprite pool, and every pool has at least one sprite for each pose.
- Removing an entry falls back to the generic entry without error.

## Scene dressing (all animations and scenes)

Every animation and scene is flush with sprites that decorate it. No bare backdrops.

- **Density:** props fill the foreground and midground. The sky and open sea are the only empty space, and no empty band may run across more than a fifth of the scene's height.
- **Depth:** props sit in at least three layers (far, middle, near), so each scene has depth and no flat strip.
- **Sources:** the same tagged pools as the pickup scene (plants, beaches, water tiles, fish, artifacts, treasure, debris), plus region sprites for the arrival and reel. Props are chosen by the day seed, so the same day always dresses the same way.
- **Per scene:**
  - Title: floating debris, gulls, buoys and lanterns drift past the bobbing bottle.
  - Menu: the map's frame is lined with props from the same pools.
  - Pickup: shore props and shallow-water fish around the sprite.
  - Transitions: props from both biomes; the ship carries its own rigging and flags.
  - Arrival and reel: region props (palms, conifers, ice, dunes, mangroves) with landmark sprites in the background.
- **Decoration pass:** a final step after composition adds props until the density rule is met, and never covers the bottle, the ship, the sprite, or any clickable country.

### Build
- Prop placement code with three depth layers, and the density rule as a configurable limit.
- The per-scene prop lists above, as data.

### Execute
- Runs after each scene's composition, as the decoration pass.
- Uses the day seed, so the dressing is the same for the same day.

### Test
- Every scene's screenshot shows props in three depth layers.
- No empty band crosses more than a fifth of the height.
- No prop covers the bottle, the ship, the sprite, or a clickable country (check with the hit-area list).

## Music: composed loops only

The game has no synth music and no synth sound effects. Every cue is a composed loop, made the way Night Forger's intro and apartment themes were made: a script writes every note, and the skill renders it on sampled instruments. Night Forger's `music-trial/compose.py` is the reference pattern.

Method, from the music-production skill (`owoevan-dev/music-skill`, commit `6afdda4`) and Night Forger's `compose.py` (repo commit `57e104a`):

1. **Write the piece as a script.** `compose.py` writes every note by bar and beat, using the `musiclib` builder (`Song`, `part`, `note`, `chord`, `section`). The example piece, "Weathervane Noir", is a 32-bar form in four 8-bar sections (head, solo, bridge, shout), with sax, harmon trumpet, piano, bass and drums.
2. **Plan first.** The script carries a project plan (sections, high point, ending) and a word association file that drive the choices.
3. **Render to a loop.** The skill's pipeline renders the script to a seamless loop: `loop.wav` and `loop.ogg`, with the loop points set.
4. **Follow the skill's steps.** Setup, brief, the piece's twelve words, form and theme, project file, performance, treatment, revision rounds, listening, delivery. The full step list is below.

### The cues

| Scene | Loop | Feel | Shanty layer |
|---|---|---|---|
| Opening (title) | Title loop | Night Forger intro style, a loop that comes in and out | Yes |
| Pickup | Pickup loop | Bossa nova, cozy yacht | Yes |
| Bottle rounds | Rounds loop | Untimed, no pulse; the loop never ticks with the timer | Yes |
| Transitions | Rounds loop (carries through) | Same as rounds | Yes |
| Arrival | Arrival loop | Ballad, on land | No |
| Photo reel | Reel loop | Bossa nova, on land | No |

- Each loop is rendered in several keys (about four). The day's seed picks one, so the same day always gets the same key and different days don't all sound alike. Decide this in Decisions.
- The rounds loop has no fixed tick. A long, uneven phrase structure keeps the timer from feeling like a metronome.

#### Build
- One `compose.py` script per cue, each rendered to `loop.wav` and `loop.ogg` with loop points, in about four keys.

#### Execute
- The game picks the cue for each scene, and the day seed picks the key.
- Cues switch on scene change. The outgoing loop fades out under the incoming one.

#### Test
- Each loop plays seamlessly at its loop point, with no click.
- Each cue's four keys sound distinct from each other, and the day seed picks a key deterministically.
- The rounds loop does not contain a steady pulse that matches the timer.

### Shanty layer

Cues marked "Yes" above get a shanty layer on top of their base loop.

- **Form:** call and response. A leader phrase of 4 bars, answered by a chorus. Chorus lines get a heave-ho stamp on beats 1 and 3 (a snare or bass drum hit), and a shout on the last bar.
- **Feel:** stomping, not swinging. The rounds stay untimed, so the stamp is loose, with small timing drift.
- **Lyrics:** none in the game. Use wordless "hey" and "ho" vocal sounds, so there is no lyric text to write or translate.
- **Instruments for the shanty layer, from the skill's sound banks only:**
  - **Concertina:** the melody and the chord bed. Breathy, with bellows swells.
  - **Hurdy-gurdy:** a constant drone under everything, with a melody wheel on top.
  - **Fiddle (violin):** the lead line, plus fast ornamental runs at the end of each chorus.
  - **Snare drum:** the stamp. Marching rolls at the start of each new section.
  - **Bodhrán or bass drum:** a low thump on beat 1.
  - **Tin whistle:** an occasional high answer to the fiddle.
  - **Accordion:** a second bed chord, on the offbeat, for the pickup loop.
- **Check before committing:** the skill's sound-bank list (`references/soundbanks.md`) must include concertina, hurdy-gurdy, fiddle, tin whistle and accordion. I have not confirmed any of them yet. If a bank is missing, substitute the closest instrument the skill has, and say so.

#### Build
- The shanty parts (call and response, the stamp, the chorus) written in each shanty cue's script, on the instruments above.

#### Execute
- The layer plays on top of its base loop, and its volume drops during the rounds' timed moments only if the player needs room to read (otherwise it stays level).

#### Test
- Each shanty cue's stamp lands on beats 1 and 3, with loose timing.
- The lyric-free rule holds: no words in any part.
- Each named instrument has a bank in the skill's sound-bank list.

### One-shot effects

Bottle opens, correct pick, wrong pick, reader toggle and treasure found are short composed stingers, rendered from the same skill workflow. Each is a few seconds long, with no synth sweeps or noise bursts.

#### Build
- Five short stinger scripts, rendered as short `.ogg` files.

#### Execute
- Each plays on its event: bottle open, correct pick, wrong pick, reader toggle, treasure found.

#### Test
- Each stinger is under 3 seconds and plays without clipping.
- Each plays once per event and does not overlap the loop at high volume.

### Limits in this environment

- The skill needs Python 3.10+ with NumPy, FluidSynth 2.x and FFmpeg 6+. Here, Python 3.13, NumPy and FFmpeg are present. FluidSynth is not, and package installs are off in this chat. The skill's `scripts/` folder also lives at a path on the author's machine, so `compose.py`'s import will not run as written.
- `compose.py` has hardcoded paths (`/home/user/...` and a scratchpad folder). Don't copy those.
- Rendering has to happen on James's computer with Claude Code, not in this chat.

### How the music-production skill fits this game

0. **Setup.** Run on James's computer with Claude Code. The skill needs a shell, internet for setup, and a folder that persists. It downloads sound banks once (about 1 GB for the base setup). Confirm Python, FluidSynth and FFmpeg versions before starting.
1. **Brief.** Write down duration, mood, style, lead instrument and output. Title loop: about 60 to 90 seconds with a loop point, sea-shanty feel. Ballad: slow, sax-led. Pick the style-map family (folk for the shanty, jazz for the ballad).
2. **The piece's words.** `studio.py words` draws 12 random words per piece. Link them with the brief into one whole, and let that whole decide the open choices (form, key, melody, rhythm, sounds, mix). Say the choices in one sentence.
3. **Form and theme.** Write the plan first: sections, high point, ending. The shanty plan is call and response (see above).
4. **Project file.** `compose.py` writes `song.json`. Run `studio.py validate` before anything else.
5. **Performance.** Apply the skill's expression defaults, or switch them off with a reason.
6. **Treatment.** Check each instrument's range and level. Keep the lows in one part.
7. **Revision rounds.** Each round writes to a new folder. Answer each review question with a change or a recorded decision.
8. **Listen.** James listens to the full piece. `--clip` makes the clips for him.
9. **Deliver.** A full render with loop points set: `loop.wav` and `loop.ogg` for each cue.

Rules from the skill to keep:

- The skill writes every note. It has no audio-generation model, so nothing is "generated" by a model. Say so in the brief and in any note we write.
- Sound banks carry their own licences. The base General MIDI bank (MS Basic) is MIT, the Iowa recordings are CC0, and the steel drum is public domain. Check any other bank before use.
- Never run someone else's `compose.py` without reading it first. Night Forger's `compose.py` is James's own, but read it again before any run.
- Install plugins and banks only on James's word.
- Ask whether feedback is a wish or a complaint before changing a piece.
- We cannot claim we heard a piece. Only James's listening counts.

If the skill's setup is not ready, these plugins can generate audio from a prompt. They are options to test, not installed, and they are not a substitute for the composed-loop method:

- **CellCog** (plugin `plugin_01Y1FrQ7NpCgsotJqJGNjEhJ`) has a `music-generation-cellcog` skill and an `audio-generation-cellcog` skill.
- **Creative Claw** (plugin `plugin_013XFbhRopbP8StBiDvUnHPu`) has `creativeclaw-generate-music` and `creativeclaw-generate-sound-effects` skills. It needs a sign-in in its Connectors tab.

### Build
- One `compose.py` per cue, plus five stinger scripts, rendered through the skill.

### Execute
- Run the skill's steps 0 to 9 once per cue, then copy the rendered loops into the game's asset folder.

### Test
- Each cue passes `studio.py validate` with no warnings and `studio.py review`, and the full render completes with all checks passed.

## Acceptance checks

- 50 random seeds: zero countries below the size rule, zero patterns that match more than one country.
- Read 50 generated names aloud. Under 1 in 5 should sound unpronounceable.
- The same seed produces an identical map, pickup beach, bottles, and arrival.
- Every loop plays seamlessly at its loop point. Two different days pick different keys.
- Every scene passes the scene dressing check.

## Reference repo

- **MayorJames/NightForger** on GitHub (private, read access). Cloned to `/home/claude/nightforger` at commit `57e104a`. Used for `music-trial/compose.py`, the composed-loop reference. `src/audio.js` is not used in this game.

## Decisions to confirm

1. **Treasure country.** Default: it is one of the three bottle countries, named by the rebuilt full message. Alternative: it is a fourth country on the map that the message points to.
2. **Wrong-pick penalty.** Default: 5 seconds.
3. **Pattern reveal rate.** Default: about 40% of letters shown.
4. **Daily variation in the loops.** Default: render about four keys per loop and let the day's seed pick one. Alternative: one key per loop, with no daily variation in the music.
5. **Shanty instruments.** Default: concertina, hurdy-gurdy, fiddle, tin whistle, accordion, snare and bass drum, from the skill's sound banks. Confirm each bank exists before writing the parts.
6. **Give-up and failure.** Default: a "Give up" button on each round, and one run per day, with the failure ending in Stage 5b. Alternative: a time limit per bottle instead of a give-up button.

## Tools and code by item

Proposed stack. Nothing here is built yet, and the choices below are the ones to confirm.

**Shared runtime**
- **Game:** one static web page. Plain HTML, CSS and JavaScript (ES modules), drawn on an HTML5 Canvas at 1280×720 with nearest-neighbour scaling so pixels stay crisp. No framework, no bundler.
- **Saves:** `localStorage`, keyed by date, for the optional run log only.
- **Audio playback:** Web Audio API, playing `.ogg` loops with fade-in and fade-out at scene changes.
- **Seeds:** one seeded PRNG (mulberry32) takes the date as input. Every generator below draws from it, so the same date gives the same day.
- **Hosting:** a folder of static files, served from any static host or opened locally.

**Per item**

| Item | Code | Tools | Output |
|---|---|---|---|
| Opening, menu, pickup, rounds, transitions, arrival | JS scene manager, one module per scene, a shared game loop | Canvas 2D | Running game |
| Country names | `names.js`: syllable tables, shape rules, reject list | Node test script | Name list per day |
| Maps | `map.js`: fractal value noise for the land mask, Voronoi with Lloyd relaxation, size check. Voronoi code is our own, inspired by `gorhill/Javascript-Voronoi` (check its licence before copying any code) | Node test script for 50 seeds | Map geometry, labels, hit areas |
| Quotes and blanks | `quotes.js`: sentence frames, fragment cutter, pattern generator, uniqueness check | Node test script | Three fragments with patterns |
| Sprites | Claude draws each sprite as a text grid of colour codes in Python, rendered to PNG. James reviews key poses (explorer, ship, bottle) from the renders | Python with Pillow to render, pack the atlas and check the 16–24 colour limit per scene | PNG sheets and a JSON atlas |
| Prop pools | `props.json`: each asset tagged with biome and size class | Node validator | Pools read at runtime |
| Scene dressing | `dress.js`: depth-layer placement, density check, clear zones around bottle, ship, sprite and countries | Playwright screenshot check (where a browser runs) | Dressed scenes |
| Lore bank | Markdown files in `lore/`, compiled to one `lore.json` | Build script (Node) that checks required fields | `lore.json` read by arrival and reel |
| Music loops | `compose.py` per cue, written with `musiclib` from the music-production skill | Python 3.10+, NumPy, FluidSynth 2.x with the skill's sound banks, FFmpeg 6+ for `.ogg` export and loudness | `loop.wav` and `loop.ogg`, about four keys per cue |
| One-shot stingers | Short `compose.py` scripts, same pipeline | Same as music loops | Short `.ogg` files |
| Loudness and loop checks | Script calling FFmpeg `ebur128` | FFmpeg 6+ | Pass or fail against −14 LUFS and −1 dBTP |

**Not used:** Night Forger's `src/audio.js` live synth. This game has no synth code, no synth sound effects, and no runtime audio generation.

**Test harness**
- **Node `node:test`:** runs the name, map, and quote rules over 50 seeds and reports failures.
- **Python `pytest`:** checks the music renders (loop points, loudness, key count).
- **Playwright:** screenshots each scene so the scene dressing check can be run by eye and by script.

**Open for you to confirm**
1. Sprite drawing: Claude draws the sprites in code. James can sketch the explorer and the ship first to set the style.
2. Voronoi: write it ourselves, inspired by `gorhill/Javascript-Voronoi` (https://github.com/gorhill/Javascript-Voronoi).
3. Playwright check: runs in the sandbox. Package installs there are currently off, so this needs Playwright to already be installed or the network setting changed.

## Viewer and comments (built in parallel)

A viewer page that shows everything we make, so James can browse it and comment on any item. It follows the layout of Night Forger Viewer (`viewer.html`, `viewer.css`, `src/viewer.js`), with a folder tree, a per-item view with Prev and Next, a sound toggle, and comments on folders and items.

**What it shows (folder tree)**
- **Stages 1 to 5:** each scene's latest build, with its screenshot and its loop.
- **Country names:** a day picker showing generated name sets, each with its rule-check result.
- **Maps:** a day picker, with the rendered map and optional overlays for the size rule (inscribed circles and 24×24 px hit areas).
- **Quotes and blanks:** each day's three fragments and patterns, with the uniqueness check result.
- **Sprites:** each sheet and pose, with the palette used per scene.
- **Scenes:** screenshots, with the dressing layers switched on and off.
- **Music:** each cue in each key, and each stinger. The sound toggle is off until clicked (browser rule).
- **Lore:** the entries, with their landmark lists.
- **Brief:** this build brief, rendered, so comments can point at a section.

**Comments**
- Every folder and item has a comment thread. Each comment records the item's id, the time, and the item's version.
- Comments can be marked open or resolved.
- **Export comments** writes one `.json` file with every comment and the item it is about. Claude reads that file to make the changes.
- **Clear comments** removes comments only, after a confirm. It never touches the assets.
- Open choice: comments stored in the browser, as Night Forger does, or the artifact comment tools, so they are shared.

#### Build
- A single viewer page in the Night Forger layout (`viewer.html`, `viewer.css`, `src/viewer.js`). I read the first 580 lines of Night Forger's `src/viewer.js` (967 in all) and the rest is still to read.
- **Catalogue from the code, not a hand-kept list.** Items come from the game's own data every time the viewer loads: the map generator's day seeds, the sprite data, the scene code, and the parts list. A new sprite or scene appears in the viewer without editing the viewer. Night Forger builds its catalogue this way (paintings from its recipes, sprites from its sprite data, cutscenes read from the scene code).
- **Scene scan:** the viewer runs each scene once, in steps, to list which sprites it draws. The result is cached for the session.
- **Cycles:** sprite names ending A/B or 1/2 play as one animated item.
- **Live reload:** when a source file changes, the viewer reloads and marks what is new since the last visit ("New since you last looked").
- **Navigation:** a search box ("Found"), a "Commented on" folder, and sidebar folds that stay folded between visits.
- **Thumbnails:** drawn lazily, as each card scrolls into view.
- **Comment snapshots:** each comment saves the item's state at the time. A painting keeps its seed, guest, palette and cell grid. A scene keeps its room and moment. A sprite keeps the frame shown.
- **Export:** a versioned JSON file (a format name, a version, and a count). Each record has the comment, what it is about, and the saved state. Saving tries the page's download capability, then a save picker, then a plain download, and finally the clipboard.
- **Clear comments:** sandboxed pages cannot show a confirm dialog, so the button changes its own label to "Sure?" and clears only on a second press within three seconds.
- **Sound:** the game's own score, off until clicked. The item's note says what is playing.

#### Execute
- James opens the viewer, browses the tree, and comments on any item.
- He exports the comments, and Claude works through the file.
- Build it alongside Stage 1, so each scene can be viewed as soon as it exists.

#### Test
- Every item in this brief has a viewer entry. The count matches the brief's items.
- A comment survives a reload and appears in the export with the correct item id.
- Clear comments removes only comments, and the assets are still there.
- Each music cue and stinger plays when the sound is on, and stays silent until clicked.
- The page opens with no console errors.
- Adding a new sprite or scene to the game shows it in the viewer without editing viewer code.
- A comment on a painting keeps its seed and guest, and the export shows them.
- Export produces one JSON file with the format name, the version, and a count that matches the comments.
- Clear comments needs a second press within three seconds, and removes comments only.
- After a source file changes, the viewer marks the changed items as new.
