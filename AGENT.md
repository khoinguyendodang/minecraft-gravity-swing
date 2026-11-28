# Turnstone

A voxel sandbox you play in a desktop browser, with one rule of the genre bent into its own twist:
**the isle turns.** Every twenty seconds gravity swings a quarter turn clockwise, the whole isle
rolls with it, and everything loose pours the new way down. Floors become walls, the shaft you dug
becomes a well you can fall down, and a build that was safe is now a shelf over the void.

Dig sunstone out of the rock and carry home ten of them to wake the isle. Three hearts: a pour of
grit that lands on you, or a fall out of the isle, takes one.

## Playing it

    node serve.ts            # serves game/ on http://localhost:8080
    open http://localhost:8080

- A / D (or the arrows) walk, W or Space hops against gravity
- hold the left mouse button on a block to mine it, right click to set a block down
- 1 to 3 pick Loam, Basalt or Grit; P pauses; M mutes

## Layout

- `game/index.html` — the page; `game/src/` holds the game as ES modules:
  - `config.js` — the isle's size, every block kind, the turn cycle, the walker's body
  - `random.js` — seeded randomness, hash and noise, so a seed always gives the same isle
  - `world.js` — generation (ragged floating slab, caves, grit pockets, sunstone) and the pour
  - `tilt.js` — the turn clock: the quarter swing, the roll, the warning
  - `player.js` — the walker in gravity-space: walk across gravity, fall along it, unstick
  - `particles.js`, `audio.js` — chips and dust; every sound synthesized with Web Audio
  - `render.js` — the void, the isle rolled by the turn, the walker, HUD and cards
  - `shots.js` — the screenshot scenes behind `?shot=title|play|build|win&seed=N`
  - `main.js` — the loop and the fixed 1/60 s step
- `screenshots/` — four screenshots of the game itself; the first by name is the cover
- `shots.json` — the scene each screenshot came from
- `tools/` — how they were taken: a headless-Chrome screenshot driver, a probe and a play test
- `main.ts` — hands the entry in (copies `game/` and `screenshots/` to `/output`, writes the dossier)
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged
