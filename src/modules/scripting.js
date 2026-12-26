/* 4D-BOY STUDIO — SCRIPTING module: live JavaScript hooks + the game API.
 * The `game` object passed to hooks is built here: a base API plus every
 * module's exposed api (dimensions, entities, ai, sfx, ...), so disabling a
 * module removes its API surface too.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;

  FourD.registerModule({
    name: 'scripting',
    title: 'Scripting (JS hooks)',
    category: 'gameplay',
    description: 'JavaScript hooks: onStart/onUpdate/onCollision/onCollect/onWin + the game API.',
    defaultEnabled: true,

    init: function (ctx) {
      ctx.script = { ok: false, hooks: {}, lang: 'javascript', error: null };

      // ---- compile user code ----
      ctx.compileScript = function () {
        ctx.script = { ok: false, hooks: {}, lang: ctx.project.code.language || 'javascript', error: null };
        if (ctx.script.lang !== 'javascript') {
          ctx.log('Script mode "' + ctx.script.lang + '": saved as cartridge template (JS hooks inactive).', 'sys');
          return;
        }
        var src = ctx.project.code.source || '';
        try {
          var fn = new Function('game', 'state', '"use strict";\n' + src +
            '\n; return { onStart: typeof onStart!=="undefined"?onStart:null,' +
            ' onUpdate: typeof onUpdate!=="undefined"?onUpdate:null,' +
            ' onCollision: typeof onCollision!=="undefined"?onCollision:null,' +
            ' onCollect: typeof onCollect!=="undefined"?onCollect:null,' +
            ' onWin: typeof onWin!=="undefined"?onWin:null,' +
            ' onDeath: typeof onDeath!=="undefined"?onDeath:null };');
          var hooks = fn(ctx.apiFor(null), ctx.state);
          ctx.script.hooks = hooks || {};
          ctx.script.ok = true;
          ctx.log('Script compiled (JavaScript).', 'ok');
        } catch (e) {
          ctx.script.error = e.message;
          ctx.log('Script compile error: ' + e.message, 'error');
        }
      };

      ctx.callHook = function (name, args) {
        if (!ctx.script.ok || !ctx.registry.isEnabled('scripting')) return;
        var h = ctx.script.hooks[name];
        if (typeof h !== 'function') return;
        try { h.apply(null, args); }
        catch (e) { ctx.log('Script ' + name + ' error: ' + e.message, 'error'); }
      };

      // ---- build the game API (base + module apis) ----
      function moduleApi(rt) {
        var out = {};
        ctx.registry._defs.forEach(function (d) {
          if (!d.api) return;
          Object.keys(d.api).forEach(function (k) {
            if (k === 'log') return; // base api owns log
            out[k] = function () {
              if (!d.instance.enabled) {
                ctx.log('API "' + k + '" unavailable: module "' + d.name + '" is disabled.', 'warn');
                return undefined;
              }
              return d.api[k].apply(null, arguments);
            };
          });
        });
        return out;
      }

      ctx.apiFor = function (rt) {
        rt = rt || ctx.state.runtime;
        function world() { return rt ? rt.world : ctx.project.world; }
        function objs() { return rt ? rt.objects : ctx.project.objects; }
        function player() { return rt ? rt.player : ctx.project.player; }

        var base = {
          log: function (msg) { ctx.log(String(msg), 'ok'); },
          time: function () { return rt ? rt.time : 0; },
          timeScale: function (v) {
            if (v === undefined) return ctx.state.timeScale;
            ctx.state.timeScale = ctx.clamp(ctx.num(v, 1), 0.1, 3);
            return ctx.state.timeScale;
          },
          dimension: function () { return FourD.dimensions.mode(); },
          setDimension: function (mode) { FourD.dimensions.setMode(mode); },
          modules: function () {
            return ctx.registry.list().map(function (m) {
              return { name: m.name, title: m.title, category: m.category, core: m.core, enabled: m.enabled };
            });
          },
          toggleModule: function (name, force) {
            var target = force === undefined ? !ctx.registry.isEnabled(name) : !!force;
            return ctx.registry.setEnabled(name, target);
          },
          player: function () { return ctx.clone(player()); },
          objects: function () { return ctx.clone(objs()); },
          find: function (idOrName) {
            var list = objs();
            for (var i = 0; i < list.length; i++) if (list[i].id === idOrName || list[i].name === idOrName) return ctx.clone(list[i]);
            return null;
          },
          setW: function (v) {
            var w = world(); w.wSlice = M.clamp(ctx.num(v, 0), -w.wRange, w.wRange);
            if (rt === ctx.state.runtime) ctx.syncWorldUI();
          },
          shiftW: function (d) {
            var w = world(); w.wSlice = M.clamp(w.wSlice + ctx.num(d, 0), -w.wRange, w.wRange);
            if (rt === ctx.state.runtime) ctx.syncWorldUI();
          },
          setZ: function (v) { player().z = M.clamp(ctx.num(v, 0), -2, 2); },
          rotateXW: function (deg) { world().rotXW += ctx.num(deg, 0); if (rt === ctx.state.runtime) ctx.syncWorldUI(); },
          rotateZW: function (deg) { world().rotZW += ctx.num(deg, 0); if (rt === ctx.state.runtime) ctx.syncWorldUI(); },
          spawn: function (type, props) {
            var o = ctx.makeObject(type || 'platform', props || {});
            var list = objs();
            if (props && props.x === undefined) { o.x = player().x + 60; o.y = player().y - 20; }
            list.push(o);
            if (!rt) ctx.renderHierarchy();
            ctx.log('Spawned ' + o.type + ' "' + o.name + '"', 'sys');
            return ctx.clone(o);
          },
          destroy: function (idOrName) {
            var list = objs();
            for (var i = 0; i < list.length; i++) {
              if (list[i].id === idOrName || list[i].name === idOrName) {
                list.splice(i, 1);
                if (!rt) ctx.renderHierarchy();
                ctx.log('Destroyed ' + idOrName, 'sys');
                return true;
              }
            }
            return false;
          },
          setProp: function (idOrName, key, val) {
            var list = objs();
            for (var i = 0; i < list.length; i++) {
              if (list[i].id === idOrName || list[i].name === idOrName) {
                list[i][key] = val;
                if (ctx.state.selectedId === list[i].id && !rt) ctx.renderInspector();
                if (!rt) ctx.renderHierarchy();
                return true;
              }
            }
            return false;
          },
          cameraFollow: function (v) { world().cameraFollow = !!v; ctx.syncWorldUI(); },
          cameraShake: function (mag) { ctx.state.shake = Math.max(ctx.state.shake, ctx.num(mag, 6)); },
          teleport: function (x, y) {
            var p = player();
            p.x = ctx.num(x, p.x); p.y = ctx.num(y, p.y); p.vy = 0;
          },
          addScore: function (n) {
            if (rt) { rt.score = (rt.score || 0) + ctx.num(n, 0); FourD.events.emit('score', { rt: rt, amount: ctx.num(n, 0), total: rt.score }); }
          },
          win: function (text) { if (rt) ctx.doWin(rt, text || 'YOU WIN!'); },
          lose: function (text) { if (rt) ctx.doDeath(rt, text || 'TRY AGAIN'); }
        };

        var merged = Object.assign(base, moduleApi(rt));
        return merged;
      };

      // ---- hook wiring (live runtime only) ----
      FourD.events.on('start', function (d) { if (d.rt === ctx.state.runtime) ctx.callHook('onStart', [ctx.apiFor(d.rt)]); });
      FourD.events.on('coin', function (d) { if (d.rt === ctx.state.runtime) ctx.callHook('onCollect', [ctx.apiFor(d.rt), ctx.clone(d.obj)]); });
      FourD.events.on('hazard', function (d) {
        if (d.rt === ctx.state.runtime) ctx.callHook('onCollision', [ctx.apiFor(d.rt), ctx.clone(d.rt.player), ctx.clone(d.obj)]);
      });
      FourD.events.on('cpu:contact', function (d) {
        if (d.rt === ctx.state.runtime) ctx.callHook('onCollision', [ctx.apiFor(d.rt), ctx.clone(d.rt.player), ctx.clone(d.obj)]);
      });
      FourD.events.on('win', function (d) { if (d.rt === ctx.state.runtime) ctx.callHook('onWin', [ctx.apiFor(d.rt)]); });
      FourD.events.on('death', function (d) { if (d.rt === ctx.state.runtime) ctx.callHook('onDeath', [ctx.apiFor(d.rt), d.reason]); });

      // onUpdate for the live runtime:
      this.update = function (rt, dt) {
        if (rt === ctx.state.runtime) ctx.callHook('onUpdate', [ctx.apiFor(rt), dt]);
      };
    }
  });
})(window);
