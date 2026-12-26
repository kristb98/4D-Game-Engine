/* 4D-BOY STUDIO — PROCGEN module: AI game/level generator.
 * Generates a complete, play-testable level for the CURRENT dimension mode:
 *   - 2D/2.5D: classic platform runs
 *   - 3D: platforms spread across Z depth lanes
 *   - 4D: platforms spread across W layers (+ W portals and W movers)
 * Includes coins, spikes, CPU enemies (patrol/chase), movers, portals, goal
 * and a couple of starter triggers. Seeded, so the same seed = same level.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var ctx = null;

  FourD.registerModule({
    name: 'procgen',
    title: 'AI Level Generator',
    category: 'tool',
    description: 'Procedurally generates dimension-aware levels (platforms, coins, hazards, CPU enemies, portals).',
    defaultEnabled: true,

    init: function (c) {
      ctx = c;
      var PG = ctx.proggen = {};

      function hashSeed(seed) {
        var h = 2166136261;
        var s = String(seed || '');
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
      }
      function mulberry32(a) {
        return function () {
          a |= 0; a = (a + 0x6D2B79F5) | 0;
          var t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      var DIFF = {
        easy:   { gap: [60, 110],  hazards: 0.30, cpus: 0.25, movers: 0.35, floaters: 0.8, wSpread: 0.35 },
        medium: { gap: [90, 160],  hazards: 0.55, cpus: 0.45, movers: 0.5,  floaters: 0.6, wSpread: 0.55 },
        hard:   { gap: [130, 210], hazards: 0.85, cpus: 0.7,  movers: 0.65, floaters: 0.45, wSpread: 0.75 }
      };
      var LEN = { short: 6, medium: 10, long: 14 };

      PG.generate = function (opts) {
        opts = opts || {};
        if (!confirm('AI will REPLACE the current scene objects. Continue?')) return;
        var diff = DIFF[opts.difficulty] || DIFF.medium;
        var segs = LEN[opts.length] || LEN.medium;
        var seedStr = opts.seed || ('lvl-' + Date.now());
        var r = mulberry32(hashSeed(seedStr) || 1);
        var pick = function (a, b) { return a + r() * (b - a); };
        var chance = function (p) { return r() < p; };

        var DIMS = FourD.dimensions;
        var mode = DIMS.mode();
        var usesW = DIMS.usesAxis('w');
        var usesZ = DIMS.usesAxis('z');
        var wLayers = usesW ? [-0.8, 0, 0.8] : [0];
        var zLanes = usesZ ? [-0.5, 0, 0.5] : [0];

        var objs = [];
        var U = ctx.uid;
        var x = 0;
        var groundY = 340;
        var maxGapJump = 190; // generous: max reliably jumpable gap

        function addPlatform(px, py, w, wv, zv, opts2) {
          objs.push(Object.assign({
            id: U(), name: 'PF ' + (objs.length + 1), type: 'platform',
            x: Math.round(px), y: Math.round(py), z: zv || 0, w: wv || 0,
            width: Math.round(w), height: 24, wSize: 0.8, zSize: 0.9,
            solid: true, color: '#306230'
          }, opts2 || {}));
        }
        function addCoin(px, py, wv, zv) {
          objs.push({ id: U(), name: 'Coin ' + (objs.length + 1), type: 'coin', x: Math.round(px), y: Math.round(py), z: zv || 0, w: wv || 0, width: 16, height: 16, wSize: 0.5, zSize: 0.6, solid: false, color: '#8bac0f', collected: false });
        }
        function addHazard(px, py, wv, zv) {
          objs.push({ id: U(), name: 'Spike ' + (objs.length + 1), type: 'hazard', x: Math.round(px), y: Math.round(py), z: zv || 0, w: wv || 0, width: Math.round(pick(40, 72)), height: 16, wSize: 0.55, zSize: 0.6, solid: false, color: '#0f380f' });
        }
        function addCpu(px, py, wv, zv) {
          var behaviors = ['patrol', 'chase', 'guard', 'wander'];
          objs.push({
            id: U(), name: 'CPU ' + (objs.length + 1), type: 'cpu',
            x: Math.round(px), y: Math.round(py - 8), z: zv || 0, w: wv || 0,
            width: 24, height: 24, wSize: 0.7, zSize: 0.7, solid: false, color: '#0f380f',
            ai: { behavior: behaviors[Math.floor(r() * behaviors.length)], speed: Math.round(pick(70, 150)), range: Math.round(pick(100, 180)), aggro: Math.round(pick(180, 280)), jumps: chance(0.8), kill: true }
          });
        }

        // ---- segments ----
        for (var seg = 0; seg < segs; seg++) {
          var width = pick(170, 320);
          // Main run stays on the base lane (w=0 / z=0) so the level is always
          // walkable; other layers are used for floaters, side paths & portals.
          var mainW = 0, mainZ = 0;

          addPlatform(x, groundY, width, mainW, mainZ);
          var groundCenter = x + width / 2;

          // floating platform + coin cluster above
          if (chance(diff.floaters)) {
            var fw = pick(70, 110);
            var fy = groundY - pick(70, 130);
            var foW = usesW && chance(diff.wSpread) ? wLayers[Math.floor(r() * wLayers.length)] : mainW;
            var foZ = usesZ && chance(diff.wSpread) ? zLanes[Math.floor(r() * zLanes.length)] : mainZ;
            var foX = x + pick(20, Math.max(30, width - fw - 20));
            addPlatform(foX, fy, fw, foW, foZ);
            addCoin(foX + fw * 0.35, fy - 30, foW, foZ);
            addCoin(foX + fw * 0.65, fy - 30, foW, foZ);
            floaterSpan = [foX - 20, foX + fw + 20];
          }
          // coins on the main run (32px up = collectable while walking)
          addCoin(groundCenter - 30, groundY - 32, mainW, mainZ);
          addCoin(groundCenter + 10, groundY - 32, mainW, mainZ);

          // remember the floater span (used to keep spikes out from under it)
          var floaterSpan = null;

          // hazards on the surface — never directly under a floater coin cluster
          // (that lures bots/players into landing on spikes)
          if (chance(diff.hazards) && width > 160) {
            var hx = x + width * pick(0.5, 0.7);
            if (floaterSpan && hx > floaterSpan[0] - 30 && hx < floaterSpan[1] + 30) {
              hx = x + width * pick(0.12, 0.3); // shift to the clear left side
              if (floaterSpan && hx > floaterSpan[0] - 30 && hx < floaterSpan[1] + 30) hx = null;
            }
            if (hx !== null) addHazard(hx, groundY - 16, mainW, mainZ);
          }
          // cpu enemy patrolling this segment
          if (chance(diff.cpus) && seg > 0 && width > 150) {
            addCpu(x + width * pick(0.3, 0.7), groundY, mainW, mainZ);
          }
          // advance gap (computed early so the W mover can span the whole gap)
          var gap = pick(diff.gap[0], diff.gap[1]);
          if (gap > maxGapJump) {
            addPlatform(x + width + gap / 2 - 35, groundY - 30, 70, 0, 0);
          }

          // 4D extras: W portal (raised above the walking path) or W mover bridging to next segment
          if (usesW && seg < segs - 1) {
            if (chance(0.25)) {
              objs.push({ id: U(), name: 'Portal ' + (objs.length + 1), type: 'portal', x: Math.round(x + width * 0.8), y: groundY - 110, z: 0, w: mainW, width: 28, height: 56, wSize: 0.9, zSize: 0.9, solid: false, color: '#5e1240', portal: { toW: wLayers[Math.floor(r() * wLayers.length)], rotXW: 0 } });
            } else if (chance(diff.movers)) {
              // spans the FULL gap: a slice-timing bridge with no uncovered hole
              objs.push({
                id: U(), name: 'Mover 4D ' + (objs.length + 1), type: 'mover',
                x: Math.round(x + width + 5), y: groundY - 10, z: 0, w: 0,
                width: Math.max(48, Math.round(gap - 10)), height: 16, wSize: 0.5, zSize: 0.7, solid: true, color: '#306230',
                move: { axis: 'w', from: wLayers[0], to: wLayers[wLayers.length - 1], speed: pick(0.5, 1.1), phase: r() }
              });
            }
          }
          // 3D extra: depth lane platform with coins
          if (usesZ && chance(0.35)) {
            var lz = zLanes[Math.floor(r() * zLanes.length)];
            addPlatform(x + pick(10, width - 90), groundY - pick(40, 90), 80, 0, lz);
            addCoin(x + 40, groundY - 70, 0, lz);
          }
          // 4D extra: ground-level side path on an off layer (bots can hop
          // slices onto it safely — real 4D routing with support)
          if (usesW && chance(0.3) && width > 150) {
            var sideW = r() < 0.5 ? wLayers[0] : wLayers[wLayers.length - 1];
            var sideWd = width * pick(0.4, 0.6);
            var sideX = x + pick(10, width - sideWd - 10);
            addPlatform(sideX, groundY, sideWd, sideW, 0);
            addCoin(sideX + sideWd * 0.3, groundY - 32, sideW, 0);
            addCoin(sideX + sideWd * 0.7, groundY - 32, sideW, 0);
          }

          // advance to the next segment (gap computed before the 4D extras)
          x += width + gap;
        }

        // finish platform + goal
        addPlatform(x, groundY, 200, 0, 0);
        objs.push({ id: U(), name: 'Goal Gate', type: 'goal', x: Math.round(x + 130), y: groundY - 64, z: 0, w: 0, width: 32, height: 64, wSize: 0.8, zSize: 0.9, solid: false, color: '#9bbc0f' });
        var goalX = x + 130;

        // decor
        objs.push({ id: U(), name: 'Tesseract', type: 'decor', x: Math.round(goalX - 260), y: groundY - 110, z: 0, w: 0.5, width: 48, height: 48, wSize: 0.8, zSize: 0.8, solid: false, color: '#306230' });

        // ---- apply ----
        ctx.project.objects = objs;
        ctx.project.player.x = 40;
        ctx.project.player.y = groundY - 40;
        ctx.project.player.z = 0;
        ctx.project.player.w = 0;
        // starter triggers (keep it light)
        ctx.project.triggers = [
          { id: U(), enabled: true, when: 'onStart', value: '', then: 'message', arg: 'AI level "' + seedStr + '" (' + opts.difficulty + '/' + opts.length + ', ' + DIMS.label() + ') — good luck!' },
          { id: U(), enabled: true, when: 'onReachX', value: String(Math.round(goalX * 0.6)), then: 'playSfx', arg: '880:0.1' }
        ];

        if (ctx.state.runtime) ctx.stopRuntime();
        ctx.state.selectedId = null;
        ctx.renderHierarchy();
        ctx.renderTriggers();
        ctx.refreshJsonPreview();
        ctx.saveToStorage();

        var counts = {};
        objs.forEach(function (o) { counts[o.type] = (counts[o.type] || 0) + 1; });
        var summary = Object.keys(counts).map(function (k) { return k + ':' + counts[k]; }).join(' ');
        ctx.log('AI generated level "' + seedStr + '" [' + DIMS.label() + ' mode] — ' + objs.length + ' objects (' + summary + '). Press PLAY or run a PLAY TEST.', 'ok');
        ctx.setStatus('AI level generated (' + objs.length + ' objects). PLAY or PLAYTEST to try it.');
        return { objects: objs.length, goalX: goalX, seed: seedStr };
      };
    },

    api: {
      generateLevel: function (opts) {
        return ctx.proggen.generate(opts || {});
      }
    }
  });
})(window);
