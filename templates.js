/* Code templates for 4D-BOY STUDIO */
(function (global) {
  'use strict';

  var templates = {
    javascript:
`// JavaScript (runs in 4D-BOY engine)
// Hooks: onStart(game), onUpdate(game, dt), onCollision(game, a, b), onCollect(game, coin), onWin(game)

function onStart(game) {
  game.log("HYPER 4D RUN loaded.");
  game.log("Tip: rotate XW with Q/E to bring platforms into your W-slice.");
}

function onUpdate(game, dt) {
  // Example: subtle 4D pulse (commented out)
  // if (game.time() > 2) game.rotateXW(Math.sin(game.time()) * 2 * dt);

  // Win check helper (engine also wins on goal touch)
  var p = game.player();
  if (p && p.x > 1180) {
    // game.win("You reached the far edge!");
  }
}

function onCollision(game, player, other) {
  if (other.type === "hazard") {
    game.log("Spike hit! Watch your W-slice.");
  }
}

function onCollect(game, coin) {
  game.log("Coin collected: " + coin.name);
  // Reward: tiny W nudge to teach 4D movement
  // game.shiftW(0.1);
}

function onWin(game) {
  game.log("YOU WIN! You mastered 4D space.");
}
`,

    typescript:
`// TypeScript (type-safe template for 4D-BOY)
// This mode is saved as source in the cartridge. Runtime execution uses JavaScript mode.
// You can copy this into a TS project with src/types.ts.

import type { GameAPI, GameObject, Player } from "./types";

export function onStart(game: GameAPI): void {
  game.log("HYPER 4D RUN loaded (TypeScript template).");
}

export function onUpdate(game: GameAPI, dt: number): void {
  const p: Player = game.player();
  if (p.x > 1180) {
    // game.win("You made it!");
  }
}

export function onCollect(game: GameAPI, coin: GameObject): void {
  game.log(\`Coin collected: \${coin.name}\`);
}

export function onCollision(game: GameAPI, player: Player, other: GameObject): void {
  if (other.type === "hazard") {
    game.log("Hazard collision");
  }
}
`,

    lua:
`-- Lua (template / pseudocode for 4D-BOY)
-- Saved in cartridge. Use JavaScript mode for live in-engine execution.

function onStart(game)
  game:log("HYPER 4D RUN loaded (Lua template)")
end

function onUpdate(game, dt)
  local p = game:player()
  -- Rotate world in 4D when player reaches x
  if p.x > 600 then
    -- game:rotateXW(15 * dt)
  end
end

function onCollect(game, coin)
  game:log("Coin: " .. coin.name)
end
`,

    python:
`# Python (template / pseudocode for 4D-BOY)
# Saved in cartridge. Use JavaScript mode for live in-engine execution.

def on_start(game):
    game.log("HYPER 4D RUN loaded (Python template)")

def on_update(game, dt):
    p = game.player()
    # 4D rotation can reveal hidden platforms
    if p.x > 600:
        # game.rotate_xw(15 * dt)
        pass

def on_collect(game, coin):
    game.log(f"Coin: {coin.name}")
`,

    csharp:
`// C# Unity-style (template / pseudocode for 4D-BOY)
// Saved in cartridge. Use JavaScript mode for live in-engine execution.

using FourDBoy;

public class Hyper4DRun : FourDBehaviour
{
    void OnStart(GameAPI game)
    {
        game.Log("HYPER 4D RUN loaded (C# template)");
    }

    void OnUpdate(GameAPI game, float dt)
    {
        var p = game.Player();
        if (p.X > 600f)
        {
            // game.RotateXW(15f * dt);
        }
    }

    void OnCollect(GameAPI game, GameObject coin)
    {
        game.Log("Coin: " + coin.Name);
    }
}
`,

    roblox:
`-- Roblox Luau (template / pseudocode for 4D-BOY)
-- Saved in cartridge. Use JavaScript mode for live in-engine execution.

local function onStart(game)
    game:Log("HYPER 4D RUN loaded (Roblox Luau template)")
end

local function onUpdate(game, dt)
    local player = game:Player()
    if player.X > 600 then
        -- game:RotateXW(15 * dt)
    end
end

local function onCollect(game, coin)
    game:Log("Coin: " .. coin.Name)
end

return {
    OnStart = onStart,
    OnUpdate = onUpdate,
    OnCollect = onCollect,
}
`,

    gdscript:
`# GDScript (template / pseudocode for 4D-BOY)
# Saved in cartridge. Use JavaScript mode for live in-engine execution.

extends Node

func on_start(game):
    game.log("HYPER 4D RUN loaded (GDScript template)")

func on_update(game, dt):
    var p = game.player()
    if p.x > 600:
        # game.rotate_xw(15 * dt)
        pass

func on_collect(game, coin):
    game.log("Coin: %s" % coin.name)
`
  };

  global.CodeTemplates = templates;
})(window);
