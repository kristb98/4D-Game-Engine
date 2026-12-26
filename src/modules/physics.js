/* 4D-BOY STUDIO — PHYSICS module: dimension-aware simulation.
 *
 * The tick works on any runtime (the live one, or the play tester's isolated
 * copy) and takes a VIRTUAL INPUT object:
 *   { left, right, jump, rotCCW, rotCW, rotZCCW, rotZCW, dimUp, dimDown }
 * The human player's input is built from state.keys; bots build their own.
 *
 * Dimension modes gate collision (via FourD.dimensions.canInteract):
 *   2D/2.5D -> X/Y only. 3D -> +Z overlap. 4D -> +W-slice overlap.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;
  var DIMS = FourD.dimensions;

  FourD.registerModule({
    name: 'physics',
    title: 'Physics & Collision',
    category: 'gameplay',
    core: true,
    description: 'Gravity, movement, 4D collision gating, hazards, coins, goal, portals, respawn. Disable to freeze the sim.',

    init: function (ctx) {
      var phys = ctx.physics = {};

      // ---- animated positions (movers + 4D rotation pull) ----
      ctx.getActiveW = function (obj, world) {
        var w = ctx.num(obj.w, 0);
        if (obj.type === 'mover' && obj.move && obj.move.axis === 'w') {
          var mv = obj.move;
          var t = ctx.num(world._simTime !== undefined ? world._simTime : ctx.state.time, 0) * ctx.num(mv.speed, 1) + ctx.num(mv.phase, 0);
          var osc = (Math.sin(t * Math.PI * 2) + 1) / 2;
          w = ctx.num(mv.from, -1) + (ctx.num(mv.to, 1) - ctx.num(mv.from, -1)) * osc;
        }
        // 4D rotation pull (only meaningful in 4D mode)
        if (DIMS.wControls()) {
          var pull = ctx.num(world.wPull, 0);
          if (pull > 0) {
            var refX = 480;
            var dx = ((ctx.num(obj.x, 0) + ctx.num(obj.width, 0) / 2) - refX) / 480;
            var angle = ctx.num(world.rotXW, 0) * Math.PI / 180;
            var rotatedW = dx * Math.sin(angle) + (w / Math.max(0.001, ctx.num(world.wRange, 2))) * Math.cos(angle);
            w = M.lerp(w, rotatedW * ctx.num(world.wRange, 2), M.clamp(pull, 0, 1));
          }
        }
        return w;
      };

      ctx.getActivePos = function (obj, world) {
        var x = ctx.num(obj.x, 0), y = ctx.num(obj.y, 0), z = ctx.num(obj.z, 0), w = ctx.getActiveW(obj, world);
        if (obj.type === 'mover' && obj.move) {
          var mv = obj.move;
          var t = ctx.num(world._simTime !== undefined ? world._simTime : ctx.state.time, 0) * ctx.num(mv.speed, 1) + ctx.num(mv.phase, 0);
          var osc = (Math.sin(t * Math.PI * 2) + 1) / 2;
          var val = ctx.num(mv.from, -1) + (ctx.num(mv.to, 1) - ctx.num(mv.from, -1)) * osc;
          if (mv.axis === 'x') x = val;
          if (mv.axis === 'y') y = val;
          if (mv.axis === 'z') z = val;
          if (mv.axis === 'w') w = val;
        }
        return { x: x, y: y, z: z, w: w };
      };

      ctx.aabb = function (a, b) {
        return a.x < b.x + b.width && a.x + a.width > b.x &&
               a.y < b.y + b.height && a.y + a.height > b.y;
      };

      // Entity box for collision. In 4D the player lives on the world slice;
      // bots carry their own slice. canInteract() gates by dimension mode.
      function entityW(entity, world) {
        if (entity.kind === 'bot' || entity.kind === 'cpu') return ctx.num(entity.wSlice !== undefined ? entity.wSlice : entity.w, 0);
        return ctx.num(world.wSlice, 0);
      }
      phys.entityW = entityW;

      function interactable(o, pos, entity, world) {
        if (!DIMS.canInteract(o, pos, entityLike(entity, world))) return false;
        return true;
      }
      function entityLike(entity, world) {
        // dimensions.canInteract reads entity.z and entity.w/wSlice
        var e = {
          z: entity.z,
          zSize: entity.zSize,
          wSize: entity.wSize,
          w: entity.kind ? ctx.num(entity.wSlice !== undefined ? entity.wSlice : entity.w, 0) : ctx.num(world.wSlice, 0)
        };
        return e;
      }

      // ---- generic entity movement (player, bots, cpu all share this) ----
      phys.moveEntity = function (rt, entity, input, dt) {
        var world = rt.world;
        var moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        var speed = entity.maxSpeed ? entity.maxSpeed : ctx.num(world.moveSpeed, 220);
        entity.vx = moveX * speed;
        if (moveX !== 0) entity.facing = moveX;

        if (input.jump && entity.onGround) {
          entity.vy = -ctx.num(world.jumpVelocity, 620);
          entity.onGround = false;
        }

        entity.vy += ctx.num(world.gravity, 1500) * dt;
        if (entity.vy > 900) entity.vy = 900;

        entity.x += entity.vx * dt;
        phys.resolve(rt, entity, 'x');
        entity.y += entity.vy * dt;
        entity.onGround = false;
        phys.resolve(rt, entity, 'y');
      };

      phys.resolve = function (rt, entity, axis) {
        var world = rt.world;
        var box = { x: entity.x, y: entity.y, width: entity.width, height: entity.height };
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (!o.solid) continue;
          var pos = ctx.getActivePos(o, world);
          if (!interactable(o, pos, entity, world)) continue;
          var obox = { x: pos.x, y: pos.y, width: o.width, height: o.height };
          if (!ctx.aabb(box, obox)) continue;

          if (axis === 'x') {
            if (entity.vx > 0) entity.x = obox.x - entity.width;
            else if (entity.vx < 0) entity.x = obox.x + obox.width;
            entity.vx = 0;
          } else {
            if (entity.vy > 0) {
              entity.y = obox.y - entity.height;
              entity.vy = 0;
              entity.onGround = true;
            } else if (entity.vy < 0) {
              entity.y = obox.y + obox.height;
              entity.vy = 0;
            }
          }
          box.x = entity.x; box.y = entity.y;
        }
      };

      // ---- main tick (player-centric) ----
      phys.tick = function (rt, dt, input) {
        var world = rt.world;
        var player = rt.player;
        rt.time += dt;
        world._simTime = rt.time;
        ctx.state.time = rt.time;

        if (rt.won) { phys.updateCamera(rt); return; }

        if (!player.alive) {
          rt.deadTimer -= dt;
          if (rt.deadTimer <= 0) ctx.respawnPlayer(rt);
          phys.updateCamera(rt);
          return;
        }

        // 4D world rotation (player only — bots rotate their own slice)
        if (DIMS.wControls()) {
          if (input.rotCCW) world.rotXW -= 90 * dt;
          if (input.rotCW) world.rotXW += 90 * dt;
          if (input.rotZCCW) world.rotZW -= 90 * dt;
          if (input.rotZCW) world.rotZW += 90 * dt;
        }
        // Depth / slice shifting per dimension mode
        var dRate = 1.5 * dt;
        if (input.dimUp) {
          if (DIMS.wControls()) world.wSlice = M.clamp(world.wSlice + dRate, -world.wRange, world.wRange);
          else if (DIMS.zControls()) player.z = M.clamp(player.z + dRate * 2, -2, 2);
        }
        if (input.dimDown) {
          if (DIMS.wControls()) world.wSlice = M.clamp(world.wSlice - dRate, -world.wRange, world.wRange);
          else if (DIMS.zControls()) player.z = M.clamp(player.z - dRate * 2, -2, 2);
        }

        phys.moveEntity(rt, player, input, dt);

        // Fall out
        if (player.y > 700) {
          ctx.doDeath(rt, 'Fell out of the level.');
          return;
        }

        // Touch interactions (coins, hazards, goal, portals, cpu)
        var pbox = { x: player.x, y: player.y, width: player.width, height: player.height };
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (o.collected || o._dead) continue;
          var pos = ctx.getActivePos(o, world);
          if (!interactable(o, pos, player, world)) continue;
          var box = { x: pos.x, y: pos.y, width: o.width, height: o.height };
          if (!ctx.aabb(pbox, box)) continue;

          if (o.type === 'coin' && !o.collected) {
            o.collected = true;
            rt.coins += 1;
            rt.score += 100;
            ctx.log('Coin collected! (' + rt.coins + ')', 'ok');
            FourD.events.emit('coin', { rt: rt, obj: o });
          } else if (o.type === 'hazard') {
            FourD.events.emit('hazard', { rt: rt, obj: o });
            ctx.doDeath(rt, 'Hit a spike! Respawning...');
            return;
          } else if (o.type === 'cpu') {
            FourD.events.emit('cpu:contact', { rt: rt, obj: o });
            if (o.ai && o.ai.kill !== false) {
              ctx.doDeath(rt, 'CPU enemy ' + o.name + ' got you! Respawning...');
              return;
            }
          } else if (o.type === 'goal') {
            ctx.doWin(rt, 'GOAL! 4D CLEAR! Coins: ' + rt.coins);
            return;
          } else if (o.type === 'portal') {
            var pw = ctx.num(o.portal && o.portal.toW, 1);
            var changed = false;
            if (DIMS.wControls() && Math.abs(world.wSlice - pw) > 0.01) { world.wSlice = M.clamp(pw, -world.wRange, world.wRange); changed = true; }
            if (o.portal && o.portal.rotXW) { world.rotXW += ctx.num(o.portal.rotXW, 0); changed = true; }
            if (changed) {
              ctx.log('W Portal → slice ' + world.wSlice.toFixed(2), 'sys');
              FourD.events.emit('portal', { rt: rt, obj: o });
            }
          }
        }

        phys.updateCamera(rt);
        if (rt === ctx.state.runtime) ctx.syncWorldUI();
      };

      phys.updateCamera = function (rt) {
        var world = rt.world;
        var targetX = rt.player.x - 240 + rt.player.width / 2;
        var targetY = rt.player.y - 180 + rt.player.height / 2;
        if (world.cameraFollow) {
          rt.camera.x = M.lerp(rt.camera.x, targetX, 0.12);
          rt.camera.y = M.lerp(rt.camera.y, targetY, 0.08);
        }
        rt.camera.x = M.clamp(rt.camera.x, -40, 2000);
        rt.camera.y = M.clamp(rt.camera.y, -200, 400);
      };

      // ---- win / lose / respawn ----
      ctx.doDeath = function (rt, reason) {
        rt.player.alive = false;
        rt.deadTimer = 0.8;
        rt.deaths = (rt.deaths || 0) + 1;
        ctx.setStatus(reason);
        ctx.log(reason, 'warn');
        FourD.events.emit('death', { rt: rt, reason: reason });
        if (rt === ctx.state.runtime) ctx.refreshPlaytestLink && ctx.refreshPlaytestLink();
      };

      ctx.doWin = function (rt, msg) {
        rt.won = true;
        rt.winMessage = msg;
        if (rt === ctx.state.runtime) {
          ctx.state.win = true;
          ctx.state.winMessage = msg;
        }
        ctx.setStatus(msg);
        ctx.log(msg, 'ok');
        FourD.events.emit('win', { rt: rt, message: msg });
      };

      ctx.respawnPlayer = function (rt) {
        var p = ctx.project.player;
        rt.player.x = ctx.num(p.x, 60); rt.player.y = ctx.num(p.y, 280);
        rt.player.vx = 0; rt.player.vy = 0;
        rt.player.alive = true; rt.player.onGround = false;
        rt.player.z = ctx.num(p.z, 0);
        rt.world.wSlice = ctx.num(ctx.project.world.wSlice, 0);
        rt.world.rotXW = ctx.num(ctx.project.world.rotXW, 0);
        rt.world.rotZW = ctx.num(ctx.project.world.rotZW, 0);
        ctx.log('Respawned.', 'sys');
        FourD.events.emit('respawn', { rt: rt });
      };

      // Build the human input object from keyboard state.
      phys.humanInput = function () {
        var k = ctx.key;
        return {
          left: k('ArrowLeft') || k('KeyA'),
          right: k('ArrowRight') || k('KeyD'),
          jump: k('Space') || k('ArrowUp') || k('KeyW'),
          rotCCW: k('KeyQ'), rotCW: k('KeyE'),
          rotZCCW: k('KeyZ'), rotZCW: k('KeyC'),
          dimUp: k('KeyR'), dimDown: k('KeyF')
        };
      };

      // Runtime factory used by both live play and the play tester.
      ctx.makeRuntime = function () {
        var p = ctx.clone(ctx.project.player);
        var rt = {
          player: {
            x: ctx.num(p.x, 60), y: ctx.num(p.y, 280), z: ctx.num(p.z, 0), w: ctx.num(p.w, 0),
            width: ctx.num(p.width, 24), height: ctx.num(p.height, 24),
            wSize: ctx.num(p.wSize, 0.7), zSize: ctx.num(p.zSize, 0.7),
            vx: 0, vy: 0, onGround: false, facing: 1, alive: true
          },
          objects: ctx.clone(ctx.project.objects).map(function (o) {
            o._base = { x: o.x, y: o.y, z: o.z, w: o.w };
            o.collected = false;
            return o;
          }),
          world: ctx.clone(ctx.project.world),
          time: 0, score: 0, coins: 0, deaths: 0,
          won: false, winMessage: '', deadTimer: 0,
          camera: { x: 0, y: 0 },
          bots: []
        };
        return rt;
      };
    },

    // Called by the engine loop for the ACTIVE runtime each tick.
    update: function (rt, dt) {
      // physics.tick is driven by engine.js (it needs the input source);
      // nothing to do here beyond keeping module order sane.
    }
  });
})(window);
