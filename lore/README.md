# Lore bank

Same folder layout as Night Forger:

- `story.md`: the premise and tone.
- `characters/`: the protagonist and voice guide.
- `worldbuilding/locations/`: one file per treasure-eligible place (region tags, landmarks, local character, hook).
- `worldbuilding/regions/`: one generic entry per region tag, the fallback.
- `continuity/`: rules that keep the game consistent.
- `style-sheet.md`: spelling, captions and lettering.

`node tools/build-lore.mjs` compiles everything into `src/lore-data.js` and fails if an entry is missing a field.
