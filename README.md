# 4D-BOY STUDIO (v2 — modular engine)

A Game Boy-style **modular 2D–4D game engine/editor** with triggers, AI bots & CPU enemies, a headless play tester, an SFX maker, a chiptune music tracker and AI generation helpers. Local web app — no server, no build step.

## What's inside

### Modular architecture
Every subsystem is a module (`src/core` + `src/modules`) registered in a module registry with a lifecycle (`init → start → update/frame → stop`). Modules can be **enabled/disabled live** from the MODULES panel, from triggers (`toggleModule`), or from scripts (`game.toggleModule('sfx')`). Disabled modules also drop their `game.*` API surface.

| Core | Gameplay | Tools | Visual |
|---|---|---|---|
| dimensions, world, entities, physics, renderer, ui, scripting | triggers, ai (bots+cpu), audio | playtest, procgen | renderer |

### Dimensions: 2D → 4D
Pick a mode in the top bar (or press the Game Boy **SELECT** button to cycle):

- **2D** — flat platformer, X/Y only
- **2.5D** — Z parallax depth (visual)
- **3D** — Z is physical: depth overlap gates collision, R/F walks in depth, perspective scaling
- **4D** — full 4D: W-slice collision, XW/ZW rotation (Q/E, Z/C), W pull, 4D ghosts, tesseract viz

The mode gates collision, controls, and rendering — and is saved in the cartridge.

### Triggers (WHEN → THEN)
Geometry-Dash-style activators, 21 conditions × 26 actions, including:
`onDimension`, `onModule`, `onBotWin`, `onCPUContact`, `onInterval`, `onCoinCount`, `onNearObject`, `onScore` → `setDimension`, `toggleModule`, `spawnBot`, `teleport`, `cameraShake`, `playSfx`, `playMusic`, `setBpm`, `colorAll`, `win`… Triggers also run for real inside play tests.

### Bots & CPU mechanics
- **Bot runners** — AI players with three strategies (`greedy`/`cautious`/`random`). They pathfind toward coins/goal, jump gaps and walls, and navigate **their own W slice / Z depth** in 4D/3D. Place `bot` spawner objects in the scene, use `+ BOT` / `BOT RACE`, or `game.spawnBot('greedy')`.
- **CPU enemies** — scene objects with behaviors: `patrol`, `chase`, `guard` (lunge), `wander`; configurable speed/range/aggro/jumps/kill. They respect dimension gating (in 4D they only threaten entities on overlapping W slices).

### Play tester (PLAYTEST tab)
Runs the cartridge **headless at up to 16×** with one bot (or a 3-bot race). Triggers, movers and CPU enemies all run for real. Produces a report: solvable/not, best time, coin coverage, death & stuck points, plus static checks (spawn hazards, goal reachability, missing goal).

### Audio studio (AUDIO & AI tab)
- **SFX MAKER** — step-based chiptune effect editor (freq/note, wave, duration, volume, slide). Library persists in the cartridge; assign sounds to game events (coin/jump/win/lose/hit/ui); presets + AI generation.
- **MUSIC TRACKER** — 3-channel chiptune tracker (lead/bass/drums), 16–64 steps of 16ths, editable grid, BPM, loop; optionally plays during gameplay. Trigger actions: `playMusic` / `stopMusic` / `setBpm`.
- **IMPORT / RECREATE** — fetch MP3/WAV from a URL (CORS permitting) or load a local file; play as a music bed; **transcribe** an imported melody (approximate pitch/onset analysis) into the tracker; or recreate a song by pasting note text (`C4 E4 G4:2 - - E4 …`).
- **AI HELPER** — generate music in a style (adventure/chill/dark/bouncy/epic, seeded), generate SFX (zap/coin/boom/rise/laser/power/alarm/blip), and **generate whole levels** (platforms, coins, spikes, CPU enemies, movers/W-portals — dimension-aware, seeded) ready to play test.

## Run
Open `index.html` in a browser. No build/server required.

```sh
npm run syntax    # node --check all engine sources
npm run validate -- your-cart.gb4d.json
```

## Controls
- Move: Arrow Keys / A,D · Jump: Space / W / ↑
- Rotate XW (4D): Q / E · Rotate ZW: Z / C
- W slice ± (4D) / Z depth ± (3D): R / F
- SELECT: cycle dimension mode · START: play/pause
- ⇧B: spawn bot · ⇧P: run play test · Ctrl/⌘+Enter: play/stop
- Editor: click to select, drag to move

## Project structure
```
src/
  core/
    ns.js           namespace, event bus, module registry
    math4d.js       4D math + projections
    dimensions.js   2D/2.5D/3D/4D dimension manager
  modules/
    world.js        cartridge data, autosave, import/export
    entities.js     object factory + runtime bot entities
    sfx.js          builtin beeps (fallback when audio module is off)
    physics.js      dimension-aware physics/collision/events
    ai.js           bot brains + CPU enemy behaviors
    triggers.js     WHEN→THEN engine
    scripting.js    JS hooks + merged game API
    playtest.js     headless play tester + level report
    audio.js        SFX maker, music tracker, import, transcription, AI audio
    procgen.js      AI level generator
    renderer.js     canvas rendering (all views + HUD + viz)
    ui.js           editor panels
  templates.js      JS/TS/Lua/Python/C#/Roblox/GDScript templates
  engine.js         bootstrap + main loop
index.html          app shell (Game Boy studio UI)
styles.css          DMG-style UI
types.ts            cartridge/API types
validate-cartridge.js  CLI cartridge validator (v2)
```

## Save format (v2)
`.gb4d.json` cartridge containing: world settings, player, objects (with 4D coords, AI configs, portals), triggers, code source, **dimension mode**, **module on/off states**, and **audio** (tracker song, SFX library, event assignments, import references). v1 cartridges load fine.

Autosaves to localStorage; EXPORT CART downloads the cartridge file.

## Engine API (JS hooks)
See `api-notes.js` and the CODE tab's reference panel: dimension switching, module toggling, bots, play testing, audio (`game.playSfx('coin')`, `game.playMusic()`, `game.audio()`), plus the classic 4D APIs (`setW`, `rotateXW`, `spawn`, …).
