/* 4D-BOY STUDIO — PLAY TESTER module.
 * Runs the cartridge headless at 1x–16x speed with an AI bot actually
 * playing it, then produces a level-design report:
 *   - solvable? (bot reached the goal / timed out / gave up)
 *   - coin coverage (uncollected = possibly unreachable)
 *   - deaths & stuck points (with coordinates)
 *   - static checks (goal present, spawn hazards, CPU coverage)
 *
 * The test uses a private runtime; triggers, movers and CPU enemies all
 * run for real inside the sim. Global state the sim may alter (dimension
 * mode, module toggles) is snapshotted and restored afterwards.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;
  var ctx = null; // captured in init, used by the module api below

  FourD.registerModule({
    name: 'playtest',
    title: 'Play Tester',
    category: 'tool',
    description: 'Headless bot play tests with a level report (solvability, coin coverage, stuck points).',
    defaultEnabled: true,

    init: function (c) {
      ctx = c;
      var PT = ctx.playtest = {
        running: false,
        rt: null,
        strategies: ['greedy'],
        speed: 8,
        timeout: 30,
        result: null,
        progress: 0
      };

      function snapshotGlobals() {
        var mods = {};
        ctx.registry.list().forEach(function (m) { mods[m.name] = m.enabled; });
        return { dimension: FourD.dimensions.mode(), modules: mods };
      }
      function restoreGlobals(snap) {
        Object.keys(snap.modules).forEach(function (name) {
          if (ctx.registry.isEnabled(name) !== snap.modules[name]) {
            ctx.registry.setEnabled(name, snap.modules[name], true);
          }
        });
        FourD.dimensions.setMode(snap.dimension, { noSave: true });
      }

      // ---------- static checks ----------
      function staticChecks() {
        var findings = [];
        var objs = ctx.project.objects;
        var goal = objs.filter(function (o) { return o.type === 'goal'; });
        var coins = objs.filter(function (o) { return o.type === 'coin'; });
        var cpus = objs.filter(function (o) { return o.type === 'cpu'; });
        var hazards = objs.filter(function (o) { return o.type === 'hazard'; });
        var p = ctx.project.player;

        if (!goal.length) findings.push({ level: 'warn', msg: 'No goal object placed — the level cannot be won.' });
        if (!coins.length) findings.push({ level: 'info', msg: 'No coins placed.' });
        if (!cpus.length) findings.push({ level: 'info', msg: 'No CPU enemies — consider adding patrol/chase enemies.' });
        if (!hazards.length) findings.push({ level: 'info', msg: 'No hazards — difficulty may be flat.' });

        // spawn overlapping a hazard / cpu?
        var pbox = { x: p.x, y: p.y, width: p.width, height: p.height };
        objs.forEach(function (o) {
          if (o.type !== 'hazard' && o.type !== 'cpu') return;
          var box = { x: o.x, y: o.y, width: o.width, height: o.height };
          if (ctx.aabb(pbox, box)) findings.push({ level: 'error', msg: 'Spawn overlaps ' + o.type + ' "' + o.name + '" — instant death on start.' });
        });

        // goal on a different W layer than every platform near it (4D only)
        if (FourD.dimensions.usesAxis('w') && goal.length) {
          var g = goal[0];
          var near = objs.filter(function (o) {
            return o.solid && Math.abs(o.x + o.width / 2 - (g.x + g.width / 2)) < 120;
          });
          if (near.length) {
            var reachable = near.some(function (o) {
              return Math.abs(ctx.getActiveW(o, ctx.project.world) - ctx.num(g.w, 0)) < 1.0;
            });
            if (!reachable) findings.push({ level: 'warn', msg: 'Goal W=' + ctx.num(g.w, 0) + ' but no nearby platform shares its W layer — it may be unreachable without slice shifting.' });
          }
        }
        return findings;
      }

      // ---------- run / abort ----------
      PT.run = function (opts) {
        opts = opts || {};
        if (PT.running) return;
        if (!ctx.registry.isEnabled('ai')) {
          ctx.log('Play test needs the "Bots & CPU Enemies" module enabled.', 'warn');
          return;
        }
        PT.strategies = opts.strategies || [ctx.$('ptStrategy') ? ctx.$('ptStrategy').value : 'greedy'];
        PT.speed = ctx.num(opts.speed !== undefined ? opts.speed : (ctx.$('ptSpeed') ? ctx.$('ptSpeed').value : 8), 8);
        PT.timeout = ctx.num(opts.timeout !== undefined ? opts.timeout : (ctx.$('ptTimeout') ? ctx.$('ptTimeout').value : 30), 30);

        // private runtime
        var rt = ctx.makeRuntime();
        ctx.materializeBots(rt);
        // strip bot-spawner objects (they became entities) and add tester bots
        rt.objects = rt.objects.filter(function (o) { return o.type !== 'bot'; });
        PT.strategies.forEach(function (s, i) {
          var bot = ctx.makeBot({ strategy: s, index: i });
          rt.bots.push(bot);
        });
        rt._trigFired = {};

        PT.running = true;
        PT.rt = rt;
        PT.result = null;
        PT.progress = 0;
        PT._snap = snapshotGlobals();
        ctx.state.playtesting = true;

        ctx.log('PLAY TEST started — strategies [' + PT.strategies.join(', ') + '] @ ' + PT.speed + 'x, timeout ' + PT.timeout + 's.', 'sys');
        FourD.events.emit('start', { rt: rt });
        PT.renderUI();
      };

      PT.abort = function () {
        if (!PT.running) return;
        PT.finish({ outcome: 'aborted' });
      };

      PT.finish = function (partial) {
        PT.running = false;
        ctx.state.playtesting = false;
        var rt = PT.rt;
        restoreGlobals(PT._snap);

        var totalCoins = 0;
        rt.objects.forEach(function (o) { if (o.type === 'coin') totalCoins++; });

        var outcomes = rt.bots.map(function (b) {
          return {
            name: b.name, strategy: b.strategy,
            won: b.won, finishTime: b.finishTime,
            coins: b.coins, deaths: b.deaths,
            stuck: b._stuckEvents || 0,
            lastX: Math.round(b.x), lastW: ctx.num(b.wSlice, 0).toFixed(2),
            target: b.think.target && b.think.target.obj ? b.think.target.obj.name : (b.won ? 'goal' : '—')
          };
        });

        var uncollected = rt.objects.filter(function (o) {
          return o.type === 'coin' && !o.collected;
        }).map(function (o) { return o.name + ' (x' + Math.round(o.x) + ', w' + ctx.num(o.w, 0).toFixed(1) + ')'; });

        var anyWin = outcomes.some(function (o) { return o.won; });
        var outcome = partial && partial.outcome ? partial.outcome
          : (anyWin ? 'win' : (rt.time >= PT.timeout ? 'timeout' : 'gaveup'));

        var findings = staticChecks();
        if (outcome === 'win') {
          var best = outcomes.filter(function (o) { return o.won; }).sort(function (a, b) { return a.finishTime - b.finishTime; })[0];
          findings.unshift({ level: 'ok', msg: 'SOLVABLE — ' + best.name + ' (' + best.strategy + ') reached the goal in ' + best.finishTime.toFixed(1) + 's.' });
        } else if (outcome === 'timeout') {
          var lead = outcomes.sort(function (a, b) { return b.lastX - a.lastX; })[0];
          findings.unshift({ level: 'error', msg: 'NOT CLEARED by the test bot in ' + PT.timeout + 's — best bot stalled at x=' + lead.lastX + ' (W ' + lead.lastW + '), targeting "' + lead.target + '". A skilled player may still finish it; check stuck points below.' });
        } else if (outcome === 'gaveup') {
          findings.unshift({ level: 'error', msg: 'BOTS GAVE UP — repeated deaths prevented progress.' });
        } else {
          findings.unshift({ level: 'warn', msg: 'Play test aborted by user.' });
        }

        if (uncollected.length) {
          findings.push({ level: 'warn', msg: 'Uncollected coins (' + uncollected.length + '/' + totalCoins + '): ' + uncollected.slice(0, 5).join(', ') + (uncollected.length > 5 ? ' …' : '') });
        } else if (totalCoins) {
          findings.push({ level: 'ok', msg: 'All ' + totalCoins + ' coins collected by bots.' });
        }

        outcomes.forEach(function (o) {
          if (o.stuck > 2) findings.push({ level: 'info', msg: o.name + ' hit ' + o.stuck + ' stuck points (last near x=' + o.lastX + ', W ' + o.lastW + ') — check geometry there.' });
        });

        PT.result = {
          outcome: outcome,
          time: rt.time,
          coinsTotal: totalCoins,
          bots: outcomes,
          findings: findings
        };

        ctx.log('PLAY TEST finished: ' + outcome.toUpperCase() + ' (' + rt.time.toFixed(1) + 's sim). See PLAYTEST tab.', outcome === 'win' ? 'ok' : 'warn');
        PT.renderUI();
      };

      // ---------- per-frame stepping (headless) ----------
      this.frame = function (frameDt) {
        if (!PT.running || !PT.rt) return;
        var rt = PT.rt;
        var step = 1 / 60;
        var steps = Math.min(60, Math.round(PT.speed * frameDt / step));
        for (var i = 0; i < steps; i++) {
          if (!PT.running) break;
          // bot "input" is produced inside ai.update -> updateBot
          ctx.physics.tick(rt, step, {});
          ctx.registry.updateAll(rt, step);
          if (rt.time >= PT.timeout) { PT.finish({}); break; }
          if (rt.bots.every(function (b) { return b.won || b.deaths >= 5; }) && rt.bots.length) {
            if (rt.bots.every(function (b) { return b.won; })) PT.finish({});
            else if (rt.bots.every(function (b) { return b.deaths >= 5; })) PT.finish({});
            // mixed: keep simulating until timeout
          }
        }
        // progress = best bot x vs goal x
        var goals = rt.objects.filter(function (o) { return o.type === 'goal'; });
        var gx = goals.length ? goals[0].x : 1200;
        var bestX = Math.max.apply(null, rt.bots.map(function (b) { return b.x; }).concat([0]));
        PT.progress = Math.max(0, Math.min(1, bestX / gx));
        PT.renderLive();
      };

      // ---------- UI ----------
      PT.renderUI = function () {
        var live = ctx.$('ptLive');
        if (live) live.style.display = PT.running ? 'block' : 'none';
        var report = ctx.$('ptReport');
        if (!report) return;

        if (!PT.running && !PT.result) {
          report.innerHTML = '<div class="muted small">Run a test to get a level report. The bot plays your cartridge headless (triggers, movers and CPU enemies run for real) at up to 16x speed.</div>';
          return;
        }
        var r = PT.result;
        var html = '';
        if (PT.running) {
          html += '<div class="pt-running">RUNNING… ' + (PT.progress * 100).toFixed(0) + '% to goal · sim ' + PT.rt.time.toFixed(1) + 's</div>';
          html += botTable(PT.rt.bots, true);
        } else {
          var cls = r.outcome === 'win' ? 'pt-ok' : r.outcome === 'aborted' ? 'pt-warn' : 'pt-bad';
          html += '<div class="pt-verdict ' + cls + '">' + r.outcome.toUpperCase() + ' · sim time ' + r.time.toFixed(1) + 's · coins ' + (r.coinsTotal - countUncollected(r)) + '/' + r.coinsTotal + '</div>';
          html += botTable(r.bots.map(function (b) { return b; }), false);
          html += '<div class="pt-findings">' + r.findings.map(function (f) {
            return '<div class="pt-finding ' + f.level + '">' + (f.level === 'ok' ? '✔' : f.level === 'error' ? '✖' : f.level === 'warn' ? '▲' : '•') + ' ' + ctx.escapeHtml(f.msg) + '</div>';
          }).join('') + '</div>';
        }
        report.innerHTML = html;
      };

      function countUncollected(r) {
        // recompute from result bots is unreliable; use findings text? simpler: recount at finish time
        return r.uncollected !== undefined ? r.uncollected : (r.uncollected = 0);
      }

      function botTable(bots, live) {
        var rows = bots.map(function (b) {
          return '<tr>' +
            '<td style="color:' + (b.color || '#306230') + '">' + ctx.escapeHtml(b.name) + '</td>' +
            '<td>' + b.strategy + '</td>' +
            '<td>' + (live ? (b.won ? 'FINISHED ' + b.finishTime.toFixed(1) + 's' : (b.alive ? 'running' : 'dead')) : (b.won ? 'WIN ' + b.finishTime.toFixed(1) + 's' : 'fail')) + '</td>' +
            '<td>' + b.coins + '</td>' +
            '<td>' + b.deaths + '</td>' +
            '<td>' + (b._stuckEvents || 0) + '</td>' +
            '</tr>';
        }).join('');
        return '<table class="pt-table"><thead><tr><th>BOT</th><th>STRAT</th><th>STATUS</th><th>COINS</th><th>DEATHS</th><th>STUCK</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }

      PT.renderLive = function () {
        if (!PT.running) return;
        var bar = ctx.$('ptProgressBar');
        if (bar) bar.style.width = (PT.progress * 100).toFixed(1) + '%';
        var stat = ctx.$('ptLiveStats');
        if (stat && PT.rt) {
          stat.textContent = 'sim ' + PT.rt.time.toFixed(1) + 's / ' + PT.timeout + 's · bots ' + PT.rt.bots.length;
        }
        // refresh table every ~0.25s
        var nowMs = performance.now();
        if (!PT._lastTable || nowMs - PT._lastTable > 250) {
          PT._lastTable = nowMs;
          PT.renderUI();
        }
      };

      // record uncollected count at finish for the verdict line
      var origFinish = PT.finish;
      PT.finish = function (partial) {
        if (PT.rt) {
          PT.result = PT.result || {};
        }
        origFinish(partial);
        if (PT.result) {
          var un = PT.rt ? PT.rt.objects.filter(function (o) { return o.type === 'coin' && !o.collected; }).length : 0;
          PT.result.uncollected = un;
          PT.renderUI();
        }
      };
    },

    api: {
      playtest: function (opts) {
        var PT = ctx.playtest;
        if (!PT) return null;
        PT.run(opts);
        return { running: true };
      },
      playtestResult: function () {
        return ctx.playtest ? ctx.clone(ctx.playtest.result) : null;
      }
    }
  });
})(window);
