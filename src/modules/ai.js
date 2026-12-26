/* 4D-BOY STUDIO — AI module: BOT runners + CPU enemies.
 *
 * Bots are AI players. They navigate toward coins/goal using a heuristic
 * navigator that works in every dimension mode:
 *   - 2D: run + jump
 *   - 3D: also walk their own Z depth toward the target
 *   - 4D: also shift their PRIVATE W slice toward the target's layer
 * Strategies: greedy | cautious | random
 *
 * CPU enemies are scene objects (type 'cpu') with a behavior config:
 *   patrol | chase | guard | wander  (+ speed, range, aggro, jumps, kill)
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;
  var DIMS = FourD.dimensions;
  var ctx = null; // captured in init, used by the module api below

  FourD.registerModule({
    name: 'ai',
    title: 'Bots & CPU Enemies',
    category: 'gameplay',
    description: 'AI bot runners (greedy/cautious/random strategies) and CPU enemy behaviors (patrol/chase/guard/wander). Disable to freeze all AI.',
    defaultEnabled: true,

    init: function (c) {
      ctx = c;
      var ai = ctx.ai = {};

      // ---------- shared helpers ----------
      function solidAt(rt, x, y, entity) {
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (!o.solid || o._dead) continue;
          var pos = ctx.getActivePos(o, rt.world);
          if (!DIMS.canInteract(o, pos, entLike(entity))) continue;
          if (x >= pos.x && x <= pos.x + o.width && y >= pos.y && y <= pos.y + o.height) return true;
        }
        return false;
      }
      ai.solidAt = solidAt;

      // Hazard probe: is there a spike at a point?
      function hazardAt(rt, x, y, entity) {
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (o.type !== 'hazard' || o._dead) continue;
          var pos = ctx.getActivePos(o, rt.world);
          if (!DIMS.canInteract(o, pos, entLike(entity))) continue;
          if (x >= pos.x && x <= pos.x + o.width && y >= pos.y && y <= pos.y + o.height) return true;
        }
        return false;
      }
      ai.hazardAt = hazardAt;

      // Is the jump column above an x-position blocked by a solid?
      function blockedAbove(rt, x, entity) {
        for (var yy = 20; yy <= 120; yy += 20) {
          if (solidAt(rt, x, entity.y - yy, entity)) return true;
        }
        return false;
      }
      ai.blockedAbove = blockedAbove;

      function entLike(entity) {
        return {
          z: entity.z, zSize: entity.zSize, wSize: entity.wSize,
          w: entity.kind ? ctx.num(entity.wSlice !== undefined ? entity.wSlice : entity.w, 0) : ctx.num(ctx.getWorld().wSlice, 0)
        };
      }
      ai.entLike = entLike;

      function overlapBox(a, b) {
        return a.x < b.x + b.width && a.x + a.width > b.x &&
               a.y < b.y + b.height && a.y + a.height > b.y;
      }

      // weighted distance for target selection across dimensions
      function dist4(target, entity) {
        var dx = target.pos.x - entity.x;
        var dy = target.pos.y - entity.y;
        var dz = DIMS.usesAxis('z') ? (target.pos.z - entity.z) * 260 : 0;
        var dw = DIMS.usesAxis('w') ? (target.pos.w - entityW(entity)) * 420 : 0;
        return Math.abs(dx) + Math.abs(dy) * 0.4 + Math.abs(dz) + Math.abs(dw);
      }
      function entityW(entity) {
        return ctx.num(entity.kind ? (entity.wSlice !== undefined ? entity.wSlice : entity.w) : ctx.getWorld().wSlice, 0);
      }
      ai.entityW = entityW;

      // Is there walkable support near the bot at a given W slice?
      // Prevents bots from shifting their slice into the void.
      function wSliceSupported(rt, bot, targetW) {
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (!o.solid || o._dead) continue;
          var pos = ctx.getActivePos(o, rt.world);
          if (Math.abs(pos.w - targetW) > 0.75) continue;
          if (Math.abs(pos.x + o.width / 2 - (bot.x + bot.width / 2)) > 150) continue;
          if (pos.y < bot.y - 60) continue; // support must be at/below us, not overhead
          return true;
        }
        return false;
      }
      // Is there something to land on ahead of the bot in direction dir?
      function supportAhead(rt, bot, dir) {
        var px = bot.x + bot.width / 2 + dir * 55;
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (!o.solid || o._dead) continue;
          var pos = ctx.getActivePos(o, rt.world);
          if (!DIMS.canInteract(o, pos, entLike(bot))) continue;
          if (px >= pos.x && px <= pos.x + o.width && pos.y >= bot.y - 10) return true;
        }
        return false;
      }
      ai.supportAhead = supportAhead;

      // ---------- target selection ----------
      function pickTarget(rt, bot) {
        var best = null, bestD = Infinity;
        rt.objects.forEach(function (o) {
          if (o._dead) return;
          if (o.type !== 'coin' || o.collected) return;
          // skip coins whose W layer was recently judged unreachable
          // (black entries are absolute expiry times)
          if (bot.think.black && bot.think.black[o.id] && rt.time < bot.think.black[o.id]) return;
          var pos = ctx.getActivePos(o, rt.world);
          var d = dist4({ pos: pos }, bot) + (bot.strategy === 'greedy' ? 0 : Math.random() * 60);
          if (d < bestD) { bestD = d; best = { obj: o, pos: pos }; }
        });
        if (!best) {
          rt.objects.forEach(function (o) {
            if (o._dead || o.type !== 'goal') return;
            best = { obj: o, pos: ctx.getActivePos(o, rt.world) };
          });
        }
        if (!best) {
          // no coins, no goal: run right
          best = { obj: null, pos: { x: bot.x + 400, y: bot.y, z: bot.z, w: entityW(bot) } };
        }
        return best;
      }
      ai.pickTarget = pickTarget;

      // ---------- bot brain ----------
      // Produces the bot's virtual input each tick.
      ai.botThink = function (rt, bot, dt) {
        var world = rt.world;
        var input = bot.input;
        input.left = input.right = input.jump = input.dimUp = input.dimDown = false;

        if (bot.deadTimer > 0) {
          bot.deadTimer -= dt;
          if (bot.deadTimer <= 0) ai.respawnBot(rt, bot);
          return input;
        }
        if (bot.won) return input;

        // re-decide target periodically or when collected
        bot.think.decision -= dt;
        if (bot.think.decision <= 0 || !bot.think.target || (bot.think.target.obj && bot.think.target.obj.collected)) {
          bot.think.target = pickTarget(rt, bot);
          bot.think.decision = 0.4 + Math.random() * 0.3;
        }
        var target = bot.think.target;
        if (!target) return input;
        var tp = target.pos;

        // chase timeout (cumulative per coin): give up on targets we spend
        // too long on (guarded or unreachable coins) instead of pogo-ing forever
        if (target.obj) {
          bot.think.chase = bot.think.chase || { id: null, t: 0 };
          if (bot.think.chase.id !== target.obj.id) {
            bot.think.chase = { id: target.obj.id, t: 0 };
          } else {
            bot.think.chase.t += dt;
            if (bot.think.chase.t > 10) {
              bot.think.black = bot.think.black || {};
              bot.think.black[target.obj.id] = rt.time + 20;
              bot.think.decision = 0;
              bot.think.chase = { id: null, t: 0 };
            }
          }
        }

        var dx = tp.x + (target.obj ? target.obj.width / 2 : 0) - (bot.x + bot.width / 2);
        var dy = tp.y - bot.y;
        var cautious = bot.strategy === 'cautious';

        // --- committed drop-off: keep walking to the platform edge ---
        // (without this, target-chasing and drop-off fight every tick and
        // the bot jitters mid-platform forever)
        if (bot.onGround && bot.think.drop && rt.time < bot.think.drop.until) {
          var dd = bot.think.drop.dir;
          input.left = dd < 0; input.right = dd > 0;
          return input;
        }

        // --- horizontal ---
        if (Math.abs(dx) > 10) {
          if (dx > 0) input.right = true; else input.left = true;
        }
        if (bot.strategy === 'random' && Math.random() < 0.01) {
          var flip = Math.random() < 0.5;
          input.left = flip; input.right = !flip;
        }

        // --- target below us, roughly same X: commit to stepping off this platform ---
        if (Math.abs(dx) <= 40 && dy > 30 && bot.onGround) {
          var footY2 = bot.y + bot.height + 4;
          var groundL = solidAt(rt, bot.x - 18, footY2, bot);
          var groundR = solidAt(rt, bot.x + bot.width + 18, footY2, bot);
          var ddir = !groundL ? -1 : (!groundR ? 1 : (bot.facing >= 0 ? 1 : -1));
          bot.think.drop = { dir: ddir, until: rt.time + 0.9 };
          input.left = ddir < 0; input.right = ddir > 0;
        }

        // --- jump heuristics ---
        var dir = input.right ? 1 : (input.left ? -1 : 0);
        if (dir !== 0) {
          var probeX = bot.x + bot.width / 2 + dir * (cautious ? 26 : 34);
          var footY = bot.y + bot.height + 2;
          var wall = solidAt(rt, probeX, bot.y + bot.height - 6, bot) ||
                     solidAt(rt, probeX, bot.y + bot.height / 2, bot) ||
                     hazardAt(rt, probeX, bot.y + bot.height - 6, bot); // jump spikes too
          var gap = !solidAt(rt, probeX, footY + 8, bot) && !solidAt(rt, probeX, footY + 24, bot);
          if (bot.onGround && (wall || (gap && Math.abs(dx) > 40))) input.jump = true;
        }
        // target above us and roughly overhead -> hop (also fires while
        // standing still, e.g. a coin floating just over our head)
        if (bot.onGround && dy < -12 && Math.abs(dx) < 90) input.jump = true;

        // --- overhead blocker: target is above but a platform is in the way ---
        // Walk to open sky beside the platform, then jump at the edge and
        // drift over it mid-air to land on top.
        var ovL = blockedAbove(rt, bot.x + 4, bot);
        var ovR = blockedAbove(rt, bot.x + bot.width - 4, bot);
        if (bot.onGround && dy < -40 && Math.abs(dx) < 100 && (ovL || ovR)) {
          var escDir = (ovL && !ovR) ? 1 : ((ovR && !ovL) ? -1 : (bot.facing >= 0 ? 1 : -1));
          input.left = escDir < 0; input.right = escDir > 0;
          bot.think.escape = { dir: escDir, until: rt.time + 1.5 };
          // still jump GAPS while escaping (but don't hop into the blocker)
          var ex = bot.x + bot.width / 2 + escDir * 30;
          input.jump = !solidAt(rt, ex, bot.y + bot.height + 8, bot) &&
                       !solidAt(rt, ex, bot.y + bot.height + 24, bot);
        } else if (!bot.onGround && dy < -40 && Math.abs(dx) < 100) {
          // airborne below a high target: drift over the platform edge —
          // but only if there's something to land on ahead (no drifting into gaps)
          var ed = bot.think.escape && rt.time < bot.think.escape.until ? bot.think.escape.dir : (dx >= 0 ? 1 : -1);
          if (supportAhead(rt, bot, ed)) {
            input.left = ed < 0; input.right = ed > 0;
          }
        }

        // --- ride W movers: track the slice of a W-mover under our feet ---
        var ridingMover = null;
        if (DIMS.wControls() && bot.onGround) {
          for (var mi = 0; mi < rt.objects.length; mi++) {
            var mo = rt.objects[mi];
            if (mo.type !== 'mover' || !mo.move || mo.move.axis !== 'w' || mo._dead) continue;
            var mpos = ctx.getActivePos(mo, rt.world);
            if (bot.x + bot.width > mpos.x && bot.x < mpos.x + mo.width &&
                Math.abs((bot.y + bot.height) - mpos.y) < 10) {
              ridingMover = { obj: mo, pos: mpos };
              break;
            }
          }
        }
        if (ridingMover) {
          var mw = ctx.num(ridingMover.pos.w, 0);
          if (Math.abs(mw - bot.wSlice) > 0.05) {
            // follow the platform's slice so we don't fall through it
            input.dimUp = mw > bot.wSlice;
            input.dimDown = mw < bot.wSlice;
          }
          // don't step off the far edge unless something solid awaits there
          var offDir = input.right ? 1 : (input.left ? -1 : 0);
          if (offDir !== 0 && !supportAhead(rt, bot, offDir)) {
            input.left = false; input.right = false; // wait for the swing
          }
        }
        // --- hazard avoidance: steer away from spikes we're about to land on ---
        if (!bot.onGround) {
          for (var hzi = 0; hzi < rt.objects.length; hzi++) {
            var hz = rt.objects[hzi];
            if (hz.type !== 'hazard' || hz._dead) continue;
            var hpos = ctx.getActivePos(hz, rt.world);
            if (!DIMS.canInteract(hz, hpos, entLike(bot))) continue;
            var bcx = bot.x + bot.width / 2;
            if (bcx + 26 > hpos.x && bcx - 26 < hpos.x + hz.width &&
                bot.y + bot.height + 28 > hpos.y && bot.y < hpos.y + hz.height) {
              var away = (bcx < hpos.x + hz.width / 2) ? -1 : 1;
              input.left = away < 0; input.right = away > 0;
              break;
            }
          }
        }

        // --- CPU enemy avoidance: hop over them when they block the path,
        // steer away while falling; if chased from behind, just run ---
        for (var ci = 0; ci < rt.objects.length; ci++) {
          var cp = rt.objects[ci];
          if (cp.type !== 'cpu' || cp._dead || (cp.ai && cp.ai.kill === false)) continue;
          var cpos = ctx.getActivePos(cp, rt.world);
          if (!DIMS.canInteract(cp, cpos, entLike(bot))) continue;
          var ccx = cpos.x + cp.width / 2;
          var bcx2 = bot.x + bot.width / 2;
          var adx = Math.abs(ccx - bcx2);
          var ady = cpos.y - bot.y;
          if (adx < 70 && ady > -64 && ady < 64) {
            var blocks = adx < 30 || (input.right && ccx > bcx2) || (input.left && ccx < bcx2);
            if (bot.onGround && blocks) input.jump = true;   // hop over it
            else if (!bot.onGround && ady > -20) {            // falling toward it: dodge
              var away2 = bcx2 < ccx ? -1 : 1;
              input.left = away2 < 0; input.right = away2 > 0;
            }
            break;
          }
        }

        // --- dimension navigation (bot's own slice / depth) ---
        if (DIMS.wControls()) {
          var wDiff = ctx.num(tp.w, 0) - bot.wSlice;
          if (Math.abs(wDiff) > 0.45) {
            var destW = ctx.num(tp.w, 0);
            var supported = wSliceSupported(rt, bot, destW);
            if (supported && (bot.onGround || !cautious)) {
              if (wDiff > 0) input.dimUp = true; else input.dimDown = true;
            } else if (!supported && bot.onGround) {
              // no support at that layer near us: blacklist target for 3s
              bot.think.black = bot.think.black || {};
              bot.think.black[target.obj ? target.obj.id : '__goal__'] = rt.time + 3;
              bot.think.decision = 0; // re-pick immediately
            }
          }
        } else if (DIMS.zControls()) {
          var zDiff = ctx.num(tp.z, 0) - ctx.num(bot.z, 0);
          if (Math.abs(zDiff) > 0.25) {
            if (zDiff > 0) input.dimUp = true; else input.dimDown = true;
          }
        }

        // --- stuck detection & panic ---
        if (Math.abs(bot.x - bot.think.lastX) < 2 && !bot.won) {
          bot.think.stuck += dt;
        } else {
          bot.think.stuck = Math.max(0, bot.think.stuck - dt * 2);
          bot.think.lastX = bot.x;
        }
        if (bot.think.stuck > 2.2) {
          bot.think.panic = 0.5;
          bot.think.stuck = 0;
          bot._stuckEvents = (bot._stuckEvents || 0) + 1;
        }
        if (bot.think.panic > 0) {
          bot.think.panic -= dt;
          input.jump = bot.onGround && Math.random() < 0.3;
          if (Math.random() < 0.02) { input.left = !input.left; input.right = !input.right; }
          // NOTE: no panic W-shifts — shifting slices blindly drops bots into the void
        }

        return input;
      };

      ai.respawnBot = function (rt, bot) {
        var p = ctx.project.player;
        bot.x = ctx.num(p.x, 60); bot.y = ctx.num(p.y, 280);
        bot.vx = 0; bot.vy = 0;
        bot.alive = true; bot.onGround = false;
        bot.z = ctx.num(p.z, 0);
        bot.wSlice = ctx.num(ctx.project.world.wSlice, 0);
        bot.think.stuck = 0; bot.think.panic = 0;
      };

      ai.botDeath = function (rt, bot, reason) {
        bot.alive = false;
        bot.deadTimer = 1.0;
        bot.deaths += 1;
        bot.think.stuck = 0;
        // blacklist the target we died chasing (3 strikes = skip for the run)
        if (bot.think.target && bot.think.target.obj) {
          var tid = bot.think.target.obj.id;
          bot.think.black = bot.think.black || {};
          bot.think.blackCount = bot.think.blackCount || {};
          bot.think.blackCount[tid] = (bot.think.blackCount[tid] || 0) + 1;
          bot.think.black[tid] = rt.time + (bot.think.blackCount[tid] >= 3 ? 9999 : 8);
        }
        ctx.log(bot.name + ' died: ' + reason, 'warn');
        FourD.events.emit('bot:death', { rt: rt, bot: bot, reason: reason });
      };

      // ---------- per-tick bot simulation ----------
      ai.updateBot = function (rt, bot, dt) {
        if (bot.won) return;
        if (!bot.alive) { ai.botThink(rt, bot, dt); return; }

        var input = ai.botThink(rt, bot, dt);
        ctx.physics.moveEntity(rt, bot, {
          left: input.left, right: input.right,
          jump: input.jump, dimUp: input.dimUp, dimDown: input.dimDown
        }, dt);

        // Bots navigate their own slice/depth through moveEntity input? No —
        // dimension keys for bots adjust bot.wSlice / bot.z here:
        if (DIMS.wControls()) {
          var rate = 1.2 * dt;
          if (input.dimUp) bot.wSlice = M.clamp(bot.wSlice + rate, -rt.world.wRange, rt.world.wRange);
          if (input.dimDown) bot.wSlice = M.clamp(bot.wSlice - rate, -rt.world.wRange, rt.world.wRange);
        } else if (DIMS.zControls()) {
          var zrate = 2.4 * dt;
          if (input.dimUp) bot.z = M.clamp(bot.z + zrate, -2, 2);
          if (input.dimDown) bot.z = M.clamp(bot.z - zrate, -2, 2);
        }

        if (bot.y > 700) { ai.botDeath(rt, bot, 'fell'); return; }

        // interactions
        var box = { x: bot.x, y: bot.y, width: bot.width, height: bot.height };
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (o.collected || o._dead) continue;
          var pos = ctx.getActivePos(o, rt.world);
          if (!DIMS.canInteract(o, pos, entLike(bot))) continue;
          var obox = { x: pos.x, y: pos.y, width: o.width, height: o.height };
          if (!overlapBox(box, obox)) continue;

          if (o.type === 'coin' && !o.collected) {
            o.collected = true;
            bot.coins += 1;
            bot.score = (bot.score || 0) + 100;
            FourD.events.emit('bot:coin', { rt: rt, bot: bot, obj: o });
          } else if (o.type === 'hazard') {
            ai.botDeath(rt, bot, 'spike');
            return;
          } else if (o.type === 'cpu' && o.ai && o.ai.kill !== false) {
            ai.botDeath(rt, bot, 'cpu ' + o.name);
            return;
          } else if (o.type === 'goal' && !bot.won) {
            bot.won = true;
            bot.finishTime = rt.time;
            ctx.log(bot.name + ' finished in ' + rt.time.toFixed(1) + 's with ' + bot.coins + ' coins!', 'ok');
            FourD.events.emit('bot:win', { rt: rt, bot: bot });
            return;
          } else if (o.type === 'portal') {
            var pw = ctx.num(o.portal && o.portal.toW, 1);
            if (DIMS.wControls()) bot.wSlice = M.clamp(pw, -rt.world.wRange, rt.world.wRange);
          }
        }
      };

      // ---------- CPU enemies ----------
      function cpuInput(rt, o, st) {
        var input = { left: false, right: false, jump: false, dimUp: false, dimDown: false };
        var player = rt.player;
        var cfg = o.ai || {};
        var speed = ctx.num(cfg.speed, 80);
        var range = ctx.num(cfg.range, 140);
        var aggro = ctx.num(cfg.aggro, 200);
        var home = ctx.num(st.home, o.x);
        st.blocked = false;

        function nearPlayer() {
          var dx = Math.abs(player.x - o.x);
          var dw = DIMS.usesAxis('w') ? Math.abs(entityW(player) - ctx.num(o.w, 0)) : 0;
          var dz = DIMS.usesAxis('z') ? Math.abs(player.z - ctx.num(o.z, 0)) : 0;
          return dx + dw * 300 + dz * 200;
        }

        switch (cfg.behavior) {
          case 'patrol':
            if (o.x <= home - range) st.dir = 1;
            if (o.x >= home + range) st.dir = -1;
            input.left = st.dir < 0; input.right = st.dir > 0;
            break;
          case 'chase':
            if (player.alive && nearPlayer() < aggro) {
              st.engaged = true;
              input.right = player.x > o.x + 6;
              input.left = player.x < o.x - 6;
              if (player.y + player.height < o.y - 10 && st.onGround) input.jump = true;
            } else {
              st.engaged = false;
              // drift home
              input.right = o.x < home - 10;
              input.left = o.x > home + 10;
            }
            break;
          case 'guard':
            if (player.alive && nearPlayer() < aggro) {
              st.lunge = 0.6;
            }
            if (st.lunge > 0) {
              st.lunge -= 1 / 60;
              input.right = player.x > o.x; input.left = player.x < o.x;
            } else {
              input.right = o.x < home - range; input.left = o.x > home + range;
            }
            break;
          case 'wander':
            st.timer -= 1 / 60;
            if (st.timer <= 0) {
              st.dir = Math.random() < 0.5 ? -1 : 1;
              st.timer = 0.8 + Math.random() * 1.4;
              if (Math.random() < 0.2) st.dir = 0;
            }
            if (o.x < home - range) st.dir = 1;
            if (o.x > home + range) st.dir = -1;
            input.left = st.dir < 0; input.right = st.dir > 0;
            break;
          default:
            break;
        }
        // remember intended motion for blocked-detection
        st.wantX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        return input;
      }

      ai.updateCpu = function (rt, o, dt) {
        if (o._dead) return;
        if (!o._cpu) {
          o._cpu = {
            dir: 1, home: o.x, timer: 0, lunge: 0, engaged: false,
            vx: 0, vy: 0, onGround: false, facing: 1, wasX: o.x, blockedT: 0
          };
        }
        var st = o._cpu;
        // entity facade for physics
        var ent = {
          kind: 'cpu',
          x: o.x, y: o.y, z: o.z, wSlice: ctx.num(o.w, 0),
          width: o.width, height: o.height, wSize: o.wSize, zSize: o.zSize,
          get vx() { return st.vx; }, set vx(v) { st.vx = v; },
          get vy() { return st.vy; }, set vy(v) { st.vy = v; },
          get onGround() { return st.onGround; }, set onGround(v) { st.onGround = v; },
          facing: 1, maxSpeed: ctx.num(o.ai && o.ai.speed, 80) * (st.lunge > 0 ? 1.7 : 1)
        };

        var input = cpuInput(rt, o, st);
        var beforeX = o.x;
        ctx.physics.moveEntity(rt, ent, input, dt);
        o.x = ent.x; o.y = ent.y;

        // blocked -> hop (if allowed)
        if (st.wantX !== 0 && Math.abs(o.x - beforeX) < 0.5) {
          st.blockedT += dt;
          if (st.blockedT > 0.15 && o.ai && o.ai.jumps !== false && st.onGround) {
            st.vy = -ctx.num(rt.world.jumpVelocity, 620) * 0.8;
            st.onGround = false;
            st.blockedT = 0;
          }
        } else st.blockedT = 0;

        // fell out of world: respawn at home
        if (o.y > 700) {
          o.x = st.home; o.y = ctx.num(o._base ? o._base.y : 316, 316);
          st.vy = 0;
        }
      };

      // Called by the engine loop while a runtime is playing (after physics).
      this.update = function (rt, dt) {
        // bots
        if (rt.bots) {
          for (var b = 0; b < rt.bots.length; b++) ai.updateBot(rt, rt.bots[b], dt);
        }
        // cpu enemies
        for (var i = 0; i < rt.objects.length; i++) {
          var o = rt.objects[i];
          if (o.type === 'cpu') ai.updateCpu(rt, o, dt);
        }
      };
    },

    api: {
      // game.aiBot(strategy) -> spawn a live bot (alias of spawnBot)
      aiBot: function (strategy) { return ctx.spawnBot({ strategy: strategy }); }
    }
  });
})(window);
