# 4D-BOY STUDIO

A Game Boy-style 4D game engine/editor (local web app project).

## What this is
- **Engine/editor UI** inspired by handheld Game Boy aesthetics (DMG shell, green LCD palette).
- **4D gameplay**: every object has X, Y, Z, W. W is the 4th spatial dimension.
- **Collision in 4D**: objects are solid only when their W-range overlaps the current W slice.
- **4D visualizer**: live tesseract projection + W-slice/hitbox view.
- **Authoring modes**:
  - **Inspector/Scene** (Unity/Roblox-style object editing)
  - **Triggers** (Geometry Dash-style WHEN -> THEN activators)
  - **Code** (JavaScript runs live; TS/Lua/Python/C#/Roblox/GDScript templates saved in cartridge)
- **Cartridge save format**: export/import .gb4d.json containing scene + triggers + code.

## Run
Open index.html in a browser. No build/server required.

## Controls
- Move: Arrow Keys / A,D
- Jump: Space / W / Up
- Rotate 4D (XW): Q / E
- Rotate 4D (ZW): Z / C
- Shift W slice: R / F
- In editor: click objects on screen to select, drag to move.

## Project structure
- index.html - app shell
- styles.css - Game Boy UI styling
- src/engine.js - runtime engine, editor, rendering, physics, triggers, save/load
- src/math4d.js - 4D math/projection helpers
- src/templates.js - code templates (JS/TS/Lua/Python/C#/Roblox/GDScript)
- src/types.ts - TypeScript type definitions for cartridge/API
- projects/ - sample cartridge files
- 	ools/ - utility scripts

## Save format
Export produces a .gb4d.json cartridge with:
- world settings
- player
- objects (with 4D coordinates/hitbox data)
- triggers
- code source (the "vcoding" script)

You can load the same file later to continue editing/playing.
