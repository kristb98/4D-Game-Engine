/* 4D-BOY STUDIO — ENTITIES module: object factory + runtime entities (bots). */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var ctx = null; // captured in init, used by the module api below

  FourD.registerModule({
    name: 'entities',
    title: 'Entities',
    category: 'system',
    core: true,
    description: 'Object types (platform, coin, hazard, CPU enemy, Bot spawner...) and runtime bot entities.',

    init: function (c) {
      ctx = c;

      // ---- scene object factory ----
      ctx.makeObject = function (type, props) {
        var base = {
          id: ctx.uid(),
          name: type.charAt(0).toUpperCase() + type.slice(1),
          type: type,
          x: 120, y: 260, z: 0, w: ctx.getWorld().wSlice || 0,
          width: 48, height: 20, wSize: 0.5, zSize: 0.6,
          solid: (type === 'platform' || type === 'mover'),
          color: ctx.TYPE_COLORS[type] || '#306230'
        };
        if (type === 'platform') { base.width = 96; base.height = 24; base.wSize = 0.8; base.zSize = 1.0; base.solid = true; }
        if (type === 'mover') { base.width = 72; base.height = 16; base.wSize = 0.45; base.zSize = 0.6; base.solid = true; base.move = { axis: 'w', from: -1, to: 1, speed: 0.8, phase: 0 }; base.name = 'Mover 4D'; }
        if (type === 'coin') { base.width = 16; base.height = 16; base.wSize = 0.45; base.zSize = 0.6; base.solid = false; base.collected = false; base.name = 'Coin'; }
        if (type === 'hazard') { base.width = 48; base.height = 16; base.wSize = 0.6; base.zSize = 0.7; base.solid = false; base.name = 'Spike'; }
        if (type === 'goal') { base.width = 32; base.height = 64; base.wSize = 0.8; base.zSize = 0.9; base.solid = false; base.name = 'Goal Gate'; }
        if (type === 'decor') { base.width = 48; base.height = 48; base.wSize = 0.8; base.zSize = 0.8; base.solid = false; base.name = 'Tesseract'; }
        if (type === 'cpu') {
          base.width = 24; base.height = 24; base.wSize = 0.7; base.zSize = 0.7; base.solid = false; base.name = 'CPU Enemy';
          base.ai = { behavior: 'patrol', speed: 80, range: 140, aggro: 200, jumps: true, kill: true };
        }
        if (type === 'bot') {
          base.width = 24; base.height = 24; base.wSize = 0.7; base.zSize = 0.7; base.solid = false; base.name = 'Bot Runner';
          base.ai = { strategy: 'greedy', speed: 200 };
        }
        if (type === 'portal') { // W portal: teleports player's slice on touch
          base.width = 28; base.height = 56; base.wSize = 0.9; base.zSize = 0.9; base.solid = false; base.name = 'W Portal';
          base.portal = { toW: 1, rotXW: 0 };
        }
        var o = Object.assign(base, props || {});
        if (!o.id) o.id = ctx.uid();
        return o;
      };

      ctx.addObject = function (type) {
        var o = ctx.makeObject(type, {});
        var px = ctx.state.mode === 'edit' ? ctx.project.player.x : (ctx.state.runtime ? ctx.state.runtime.player.x : 60);
        o.x = Math.round(px + 120 + Math.random() * 40);
        o.y = 260;
        ctx.getObjects().push(o);
        ctx.state.selectedId = o.id;
        ctx.renderHierarchy();
        ctx.renderInspector();
        ctx.log('Added ' + o.type + ': ' + o.name, 'sys');
        ctx.saveToStorage();
      };

      ctx.deleteSelected = function () {
        if (!ctx.state.selectedId) return;
        var list = ctx.getObjects();
        var idx = -1;
        for (var i = 0; i < list.length; i++) if (list[i].id === ctx.state.selectedId) { idx = i; break; }
        if (idx < 0) return;
        var removed = list.splice(idx, 1)[0];
        ctx.state.selectedId = list.length ? list[Math.max(0, idx - 1)].id : null;
        ctx.renderHierarchy();
        ctx.renderInspector();
        ctx.log('Deleted: ' + removed.name, 'warn');
        ctx.saveToStorage();
      };

      ctx.duplicateSelected = function () {
        if (!ctx.state.selectedId) return;
        var list = ctx.getObjects();
        var src = null;
        for (var i = 0; i < list.length; i++) if (list[i].id === ctx.state.selectedId) { src = list[i]; break; }
        if (!src) return;
        var copy = ctx.clone(src);
        copy.id = ctx.uid();
        copy.name = src.name + ' Copy';
        copy.x = ctx.num(copy.x, 0) + 24;
        copy.y = ctx.num(copy.y, 0) - 24;
        list.push(copy);
        ctx.state.selectedId = copy.id;
        ctx.renderHierarchy();
        ctx.renderInspector();
        ctx.saveToStorage();
      };

      // ---- runtime bot entities ----
      // Bots are transient AI runners. They own their private W slice in 4D
      // and their own Z depth in 3D, so several bots can explore different
      // slices of the level at the same time.
      ctx.BOT_COLORS = ['#3a5a8a', '#8a3a5a', '#5a8a3a', '#6a3a8a', '#8a6a3a'];

      ctx.makeBot = function (opts) {
        opts = opts || {};
        var p = ctx.project.player;
        var idx = (ctx.state.runtime ? ctx.state.runtime.bots.length : 0) + (opts.index || 0);
        return {
          id: ctx.uid(),
          name: opts.name || ('BOT-' + String.fromCharCode(65 + (idx % 26))),
          kind: 'bot',
          strategy: opts.strategy || 'greedy',   // greedy | cautious | random
          x: opts.x !== undefined ? opts.x : ctx.num(p.x, 60),
          y: opts.y !== undefined ? opts.y : ctx.num(p.y, 280),
          z: ctx.num(p.z, 0),
          w: 0,
          wSlice: ctx.num(ctx.getWorld().wSlice, 0),
          width: 20, height: 22, wSize: 0.7, zSize: 0.7,
          vx: 0, vy: 0, onGround: false, facing: 1,
          alive: true, won: false, finishTime: 0,
          coins: 0, deaths: 0,
          input: { left: false, right: false, jump: false, dimUp: false, dimDown: false },
          think: { target: null, stuck: 0, lastX: 0, lastW: 0, decision: 0, panic: 0 },
          color: opts.color || ctx.BOT_COLORS[idx % ctx.BOT_COLORS.length],
          maxSpeed: opts.speed || 200
        };
      };

      // Spawn a live bot into the running game (visible in the viewport).
      ctx.spawnBot = function (opts) {
        var rt = ctx.state.runtime;
        if (!rt) { ctx.log('Bots can only be spawned while playing (or during a play test).', 'warn'); return null; }
        var bot = ctx.makeBot(opts);
        rt.bots.push(bot);
        ctx.log('Spawned bot ' + bot.name + ' [' + bot.strategy + ']', 'sys');
        FourD.events.emit('bot:spawn', { rt: rt, bot: bot });
        return bot;
      };

      // Bot-scene-objects become real bot entities when the runtime starts.
      ctx.materializeBots = function (rt) {
        rt.bots = [];
        rt.objects.forEach(function (o) {
          if (o.type !== 'bot') return;
          var bot = ctx.makeBot({
            x: o.x, y: o.y, z: o.z,
            strategy: (o.ai && o.ai.strategy) || 'greedy',
            speed: (o.ai && o.ai.speed) || 200,
            name: o.name
          });
          bot.wSlice = ctx.num(o.w, 0);
          rt.bots.push(bot);
        });
      };
    },

    api: {
      spawnBot: function (strategy) {
        return ctx.spawnBot({ strategy: strategy });
      },
      bots: function () {
        var rt = ctx.state.runtime;
        if (!rt) return [];
        return rt.bots.map(function (b) {
          return { name: b.name, strategy: b.strategy, x: b.x, y: b.y, w: b.wSlice, z: b.z, alive: b.alive, won: b.won, coins: b.coins, deaths: b.deaths };
        });
      },
      cpus: function () {
        var list = ctx.state.runtime ? ctx.state.runtime.objects : ctx.project.objects;
        return list.filter(function (o) { return o.type === 'cpu'; }).map(function (o) {
          return { name: o.name, behavior: o.ai && o.ai.behavior, x: o.x, y: o.y, w: o.w, z: o.z };
        });
      }
    }
  });
})(window);
