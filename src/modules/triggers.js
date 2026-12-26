/* 4D-BOY STUDIO — TRIGGERS module (Geometry-Dash-style WHEN -> THEN).
 * Heavily expanded: 19 conditions, 23 actions, including dimension
 * switching, module toggling, bots, sfx, teleports and camera shake.
 * Trigger fire-state is per-runtime, so the play tester's isolated sim
 * fires triggers independently of the live game.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;

  // label lists shared with the UI
  var WHENS = [
    ['onStart', 'On Start'],
    ['onCoin', 'On Any Coin'],
    ['onCoinCount', 'On Coin Count ≥'],
    ['onHitHazard', 'On Hit Hazard'],
    ['onDeath', 'On Death (any)'],
    ['onReachX', 'On Reach X ≥'],
    ['onReachY', 'On Reach Y ≤'],
    ['onWSlice', 'On W Slice ≈'],
    ['onZDepth', 'On Z Depth ≈'],
    ['onTimer', 'On Timer ≥ (sec)'],
    ['onInterval', 'Every N sec (repeat)'],
    ['onWin', 'On Win'],
    ['onLose', 'On Lose (script)'],
    ['onDimension', 'On Dimension ='],
    ['onModule', 'On Module Toggle (name)'],
    ['onBotWin', 'On Bot Finish'],
    ['onBotDeath', 'On Bot Death'],
    ['onCPUContact', 'On CPU Contact'],
    ['onPortal', 'On Portal Touch'],
    ['onNearObject', 'On Near Object (name:d)'],
    ['onScore', 'On Score ≥']
  ];

  var THENS = [
    ['rotateXW', 'Rotate XW by °'],
    ['rotateZW', 'Rotate ZW by °'],
    ['setW', 'Set W Slice to'],
    ['shiftW', 'Shift W by'],
    ['setZ', 'Set Player Z to'],
    ['spawn', 'Spawn type'],
    ['spawnBot', 'Spawn bot (strategy)'],
    ['destroyType', 'Destroy type'],
    ['destroyNamed', 'Destroy named'],
    ['message', 'Show message'],
    ['setGravity', 'Set gravity'],
    ['setSpeed', 'Set move speed'],
    ['setJump', 'Set jump vel'],
    ['teleport', 'Teleport player (x,y)'],
    ['setDimension', 'Set dimension (2d/2.5d/3d/4d)'],
    ['toggleModule', 'Toggle module (name)'],
    ['enableModule', 'Enable module (name)'],
    ['disableModule', 'Disable module (name)'],
    ['cameraShake', 'Camera shake (px)'],
    ['colorAll', 'Tint all objects (hex)'],
    ['addScore', 'Add score'],
    ['playSfx', 'Play sfx (freq:dur or name)'],
    ['playMusic', 'Play cartridge music'],
    ['stopMusic', 'Stop music'],
    ['setBpm', 'Set music BPM'],
    ['win', 'Win level'],
    ['lose', 'Lose level (msg)']
  ];

  FourD.registerModule({
    name: 'triggers',
    title: 'Trigger Engine',
    category: 'gameplay',
    description: 'WHEN -> THEN activators. Disable to turn off all level logic.',

    init: function (ctx) {
      ctx.TRIGGER_WHENS = WHENS;
      ctx.TRIGGER_THENS = THENS;

      function firedKey(rt, t, suffix) {
        rt._trigFired = rt._trigFired || {};
        var key = t.id + ':' + (suffix || '');
        if (rt._trigFired[key]) return null;
        rt._trigFired[key] = true;
        return key;
      }
      function unfire(rt, t, suffix) {
        if (rt._trigFired) delete rt._trigFired[t.id + ':' + (suffix || '')];
      }

      function matches(t, when) { return t.enabled && t.when === when; }

      // fire all triggers for `when` on runtime rt (with optional ctx data)
      function fire(rt, when, data) {
        var list = ctx.project.triggers || [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!matches(t, when)) continue;
          if (when !== 'onCoin' && when !== 'onInterval' && when !== 'onCPUContact') {
            if (!firedKey(rt, t, when)) continue;
          }
          execute(rt, t, data);
        }
      }
      ctx.fireTrigger = fire;

      function execute(rt, t, data) {
        if (!ctx.registry.isEnabled('triggers')) return;
        if (!rt) rt = ctx.state.runtime;
        if (!rt) return; // no active runtime (e.g. dimension change in edit mode)
        var world = rt.world;
        var arg = t.arg;
        var live = rt === ctx.state.runtime;
        function say(msg) {
          if (live) { ctx.setStatus(msg); ctx.log('Trigger: ' + msg, 'sys'); }
        }

        switch (t.then) {
          case 'rotateXW': world.rotXW = ctx.num(world.rotXW, 0) + ctx.num(arg, 0); say('rotateXW ' + arg); break;
          case 'rotateZW': world.rotZW = ctx.num(world.rotZW, 0) + ctx.num(arg, 0); say('rotateZW ' + arg); break;
          case 'setW': world.wSlice = M.clamp(ctx.num(arg, 0), -world.wRange, world.wRange); say('setW ' + arg); break;
          case 'shiftW': world.wSlice = M.clamp(world.wSlice + ctx.num(arg, 0), -world.wRange, world.wRange); say('shiftW ' + arg); break;
          case 'setZ': rt.player.z = M.clamp(ctx.num(arg, 0), -2, 2); say('player z=' + arg); break;
          case 'spawn': {
            var o = ctx.makeObject(String(arg || 'coin'), {});
            o.x = rt.player.x + 60; o.y = rt.player.y - 20;
            rt.objects.push(o);
            say('spawned ' + o.type);
            break;
          }
          case 'spawnBot': {
            if (live) ctx.spawnBot({ strategy: String(arg || 'greedy') });
            else if (rt.bots) rt.bots.push(ctx.makeBot({ strategy: String(arg || 'greedy') }));
            say('spawned bot (' + arg + ')');
            break;
          }
          case 'destroyType': {
            for (var i = rt.objects.length - 1; i >= 0; i--) if (rt.objects[i].type === String(arg)) rt.objects.splice(i, 1);
            say('destroyed type ' + arg);
            break;
          }
          case 'destroyNamed': {
            for (var j = rt.objects.length - 1; j >= 0; j--) if (rt.objects[j].name === String(arg)) rt.objects.splice(j, 1);
            say('destroyed ' + arg);
            break;
          }
          case 'message':
            say(String(arg || ''));
            if (live) ctx.state.toast = { text: String(arg || ''), until: ctx.state.time + 3.5 };
            break;
          case 'setGravity': world.gravity = ctx.num(arg, world.gravity); say('gravity=' + arg); break;
          case 'setSpeed': world.moveSpeed = ctx.num(arg, world.moveSpeed); say('speed=' + arg); break;
          case 'setJump': world.jumpVelocity = ctx.num(arg, world.jumpVelocity); say('jump=' + arg); break;
          case 'teleport': {
            var parts = String(arg || '').split(',');
            rt.player.x = ctx.num(parts[0], rt.player.x);
            rt.player.y = ctx.num(parts[1], rt.player.y);
            rt.player.vy = 0;
            say('teleported to ' + arg);
            break;
          }
          case 'setDimension':
            FourD.dimensions.setMode(String(arg || '4d'));
            say('dimension → ' + arg);
            break;
          case 'toggleModule':
            ctx.registry.setEnabled(String(arg || ''), !ctx.registry.isEnabled(String(arg || '')));
            say('toggle module ' + arg);
            break;
          case 'enableModule':
            ctx.registry.setEnabled(String(arg || ''), true);
            say('enable module ' + arg);
            break;
          case 'disableModule':
            ctx.registry.setEnabled(String(arg || ''), false);
            say('disable module ' + arg);
            break;
          case 'cameraShake':
            ctx.state.shake = Math.max(ctx.state.shake, ctx.num(arg, 6));
            if (live) say('camera shake ' + arg);
            break;
          case 'colorAll': {
            rt.objects.forEach(function (o) { o.color = String(arg || '#306230'); });
            say('tinted all ' + arg);
            break;
          }
          case 'addScore':
            rt.score = (rt.score || 0) + ctx.num(arg, 0);
            FourD.events.emit('score', { rt: rt, amount: ctx.num(arg, 0), total: rt.score });
            say('score +' + arg);
            break;
          case 'playSfx': {
            if (String(arg || '').indexOf(':') >= 0 || /^\d+(\.\d+)?$/.test(String(arg || ''))) {
              var sp = String(arg || '440:0.1').split(':');
              if (ctx.sfx) ctx.sfx.beep(ctx.num(sp[0], 440), ctx.num(sp[1], 0.1));
            } else if (ctx.audio && String(arg || '').trim()) {
              ctx.audio.playNamed(String(arg).trim()); // named library sfx
            }
            break;
          }
          case 'playMusic':
            if (ctx.audio) ctx.audio.playMusic();
            say('play music');
            break;
          case 'stopMusic':
            if (ctx.audio) ctx.audio.stopMusic();
            say('stop music');
            break;
          case 'setBpm':
            if (ctx.audio && ctx.project.audio) {
              ctx.project.audio.bpm = ctx.clamp(ctx.num(arg, 120), 40, 240);
              say('bpm=' + arg);
            }
            break;
          case 'win': ctx.doWin(rt, String(arg || 'YOU WIN!')); break;
          case 'lose': ctx.doDeath(rt, String(arg || 'TRIGGER LOSE')); break;
          default: break;
        }
        if (live) ctx.syncWorldUI();
      }
      ctx.executeTriggerAction = execute;

      // ---- event-driven conditions ----
      FourD.events.on('start', function (d) { fire(d.rt, 'onStart', d); });
      FourD.events.on('coin', function (d) {
        fire(d.rt, 'onCoin', d);
        var total = d.rt.coins;
        var list = ctx.project.triggers || [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!matches(t, 'onCoinCount')) continue;
          if (total >= ctx.num(t.value, 0) && firedKey(d.rt, t, 'cc:' + t.value)) execute(d.rt, t, d);
        }
      });
      FourD.events.on('hazard', function (d) { fire(d.rt, 'onHitHazard', d); });
      FourD.events.on('death', function (d) { fire(d.rt, 'onDeath', d); fire(d.rt, 'onLose', d); });
      FourD.events.on('win', function (d) { fire(d.rt, 'onWin', d); });
      FourD.events.on('cpu:contact', function (d) { fire(d.rt, 'onCPUContact', d); });
      FourD.events.on('portal', function (d) { fire(d.rt, 'onPortal', d); });
      FourD.events.on('bot:win', function (d) { fire(d.rt, 'onBotWin', d); });
      FourD.events.on('bot:death', function (d) { fire(d.rt, 'onBotDeath', d); });
      FourD.events.on('score', function (d) {
        var list = ctx.project.triggers || [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!matches(t, 'onScore')) continue;
          if (d.rt.score >= ctx.num(t.value, 0) && firedKey(d.rt, t, 'sc:' + t.value)) execute(d.rt, t, d);
        }
      });
      // engine-level (not tied to one runtime)
      FourD.events.on('dimension:change', function (d) {
        var list = ctx.project.triggers || [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!matches(t, 'onDimension')) continue;
          if (String(t.value) === d.to && firedKey(ctx.state.runtime || { _trigFired: {} }, t, 'dim:' + d.to)) {
            execute(ctx.state.runtime || d.rt, t, d);
          }
        }
      });
      FourD.events.on('module:toggle', function (d) {
        var list = ctx.project.triggers || [];
        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!matches(t, 'onModule')) continue;
          if (String(t.value) === d.name && firedKey(ctx.state.runtime || { _trigFired: {} }, t, 'mod:' + d.name)) {
            execute(ctx.state.runtime || d.rt, t, d);
          }
        }
      });

      // ---- polled conditions (per active runtime) ----
      function update(rt, dt) {
        if (!rt) return;
        var p = rt.player;
        var list = ctx.project.triggers || [];

        for (var i = 0; i < list.length; i++) {
          var t = list[i];
          if (!t.enabled) continue;

          if (t.when === 'onReachX') {
            var vx = ctx.num(t.value, 0);
            if (p.x >= vx && firedKey(rt, t, 'x:' + vx)) execute(rt, t, {});
          }
          if (t.when === 'onReachY') {
            var vy = ctx.num(t.value, 0);
            if (p.y <= vy && firedKey(rt, t, 'y:' + vy)) execute(rt, t, {});
          }
          if (t.when === 'onWSlice' && FourD.dimensions.wControls()) {
            var target = ctx.num(t.value, 0);
            if (Math.abs(rt.world.wSlice - target) < 0.12 && firedKey(rt, t, 'ws:' + target)) execute(rt, t, {});
            if (Math.abs(rt.world.wSlice - target) > 0.25) unfire(rt, t, 'ws:' + target);
          }
          if (t.when === 'onZDepth' && FourD.dimensions.zControls()) {
            var zt = ctx.num(t.value, 0);
            if (Math.abs(ctx.num(p.z, 0) - zt) < 0.15 && firedKey(rt, t, 'z:' + zt)) execute(rt, t, {});
            if (Math.abs(ctx.num(p.z, 0) - zt) > 0.3) unfire(rt, t, 'z:' + zt);
          }
          if (t.when === 'onTimer') {
            var sec = ctx.num(t.value, 0);
            if (rt.time >= sec && firedKey(rt, t, 'tm:' + sec)) execute(rt, t, {});
          }
          if (t.when === 'onInterval') {
            var every = Math.max(0.05, ctx.num(t.value, 1));
            rt._intNext = rt._intNext || {};
            var k = t.id + ':int';
            if (rt._intNext[k] === undefined) rt._intNext[k] = rt.time + every;
            if (rt.time >= rt._intNext[k]) {
              rt._intNext[k] += every;
              if (rt._intNext[k] < rt.time) rt._intNext[k] = rt.time + every;
              execute(rt, t, {});
            }
          }
          if (t.when === 'onNearObject') {
            var parts = String(t.value || '').split(':');
            var name = parts[0];
            var dist = ctx.num(parts[1], 80);
            for (var j = 0; j < rt.objects.length; j++) {
              var o = rt.objects[j];
              if (o.name !== name || o._dead) continue;
              var d2 = Math.abs(o.x - p.x) + Math.abs(o.y - p.y) * 0.5;
              if (d2 <= dist && firedKey(rt, t, 'near:' + name)) execute(rt, t, { obj: o });
              if (d2 > dist * 1.6) unfire(rt, t, 'near:' + name);
              break;
            }
          }
        }
      }

      this.update = update;
      // Expose for the play tester (which ticks its own runtime).
      ctx.updateTriggers = update;

      // ---- trigger CRUD (used by UI) ----
      ctx.addTrigger = function () {
        var t = {
          id: ctx.uid(),
          enabled: true,
          when: ctx.$('trigWhen').value,
          value: ctx.$('trigValue').value,
          then: ctx.$('trigThen').value,
          arg: ctx.$('trigArg').value
        };
        ctx.project.triggers.push(t);
        ctx.renderTriggers();
        ctx.saveToStorage();
        ctx.log('Trigger added: ' + t.when + ' -> ' + t.then, 'sys');
      };
    }
  });
})(window);
