/* Code templates for 4D-BOY STUDIO (modular engine v2) */
(function (global) {
  'use strict';

  var templates = {
    javascript:
`// JavaScript (runs live in the 4D-BOY modular engine)
// Hooks: onStart, onUpdate, onCollision, onCollect, onWin, onDeath

function onStart(game) {
  game.log("Cartridge loaded in " + game.dimension() + " mode.");
  game.log("Modules: " + game.modules().map(m => m.name + (m.enabled ? "*" : "x")).join(", "));
}

function onUpdate(game, dt) {
  // Example: slow-motion on a timer
  // if (game.time() > 10) game.timeScale(0.5);

  // Example: switch the whole game to 3D mid-run (triggers can do this too)
  // if (game.time() > 15) game.setDimension("3d");
}

function onCollect(game, coin) {
  game.log("Coin: " + coin.name);
  // game.sfx().beep(880, 0.06);
}

function onCollision(game, player, other) {
  if (other.type === "cpu") game.log("CPU contact: " + other.name);
}

function onDeath(game, reason) {
  game.log("Died: " + reason);
}

function onWin(game) {
  game.log("YOU WIN! Bots still running: " + game.bots().filter(b => !b.won).length);
}
`,

    typescript:
`// TypeScript (type-safe template for 4D-BOY)
// Saved as source in the cartridge. Runtime execution uses JavaScript mode.
// Pair with types.ts from this repo.

import type { GameAPI, GameObject, Player } from "./types";

export function onStart(game: GameAPI): void {
  game.log("Loaded (TypeScript template) in " + game.dimension() + " mode.");
}

export function onUpdate(game: GameAPI, dt: number): void {
  const p: Player = game.player();
  if (p.x > 600) {
    // game.setDimension("3d");
  }
}

export function onCollect(game: GameAPI, coin: GameObject): void {
  game.log(\`Coin: \${coin.name}\`);
}
`,

    lua:
`-- Lua (template / pseudocode for 4D-BOY)
-- Saved in cartridge. Use JavaScript mode for live in-engine execution.

function onStart(game)
  game:log("Loaded (Lua template), dimension: " .. game:dimension())
end

function onUpdate(game, dt)
  local p = game:player()
  if p.x > 600 then
    -- game:spawnBot("greedy")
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
    game.log(f"Loaded (Python template), dimension: {game.dimension()}")

def on_update(game, dt):
    p = game.player()
    if p.x > 600:
        # game.set_dimension("3d")
        pass

def on_collect(game, coin):
    game.log(f"Coin: {coin.name}")
`,

    csharp:
`// C# Unity-style (template / pseudocode for 4D-BOY)
// Saved in cartridge. Use JavaScript mode for live in-engine execution.

using FourDBoy;

public class MyLevel : FourDBehaviour
{
    void OnStart(GameAPI game)
    {
        game.Log("Loaded (C# template), dimension: " + game.Dimension());
    }

    void OnUpdate(GameAPI game, float dt)
    {
        var p = game.Player();
        if (p.X > 600f)
        {
            // game.SpawnBot("greedy");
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
    game:Log("Loaded (Roblox Luau template), dimension: " .. game:Dimension())
end

local function onUpdate(game, dt)
    local player = game:Player()
    if player.X > 600 then
        -- game:SpawnBot("cautious")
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
    game.log("Loaded (GDScript template), dimension: %s" % game.dimension())

func on_update(game, dt):
    var p = game.player()
    if p.x > 600:
        # game.set_dimension("4d")
        pass

func on_collect(game, coin):
    game.log("Coin: %s" % coin.name)
`
  };

  global.CodeTemplates = templates;
})(window);
