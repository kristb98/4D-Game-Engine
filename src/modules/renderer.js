/* 4D-BOY STUDIO — RENDERER module: all canvas drawing.
 * Dimension-aware:
 *   2D   flat, no parallax, no ghosts
 *   2.5D parallax + Z-based depth fading
 *   3D   Z perspective scaling + depth ghosting (off-depth objects fade)
 *   4D   everything + W-slice ghosting + w labels
 * Also draws bots (AI runners with their own slice) and CPU enemies,
 * plus camera shake, HUD, tesseract and slice visualizers.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;
  var DIMS = FourD.dimensions;

  FourD.registerModule({
    name: 'renderer',
    title: 'Renderer',
    category: 'visual',
    core: true,
    description: 'Canvas rendering: game/scene/split views, HUD, tesseract, slice view, dimension effects.',
    init: function (ctx) {
      var GB = ctx.GB;
      var screen, sctx, tess, tctx, sliceCv, slctx;
      var TESS = M.createTesseract(1);
      var shakeX = 0, shakeY = 0;

      function setupCanvases() {
        screen = ctx.$('screen'); sctx = screen.getContext('2d');
        tess = ctx.$('tesseractCanvas'); tctx = tess.getContext('2d');
        sliceCv = ctx.$('sliceCanvas'); slctx = sliceCv.getContext('2d');
      }
      setupCanvases();

      function clear(c, w, h, color) { c.fillStyle = color; c.fillRect(0, 0, w, h); }
      function label(c, text, x, y, size, color) {
        c.save();
        c.fillStyle = color || GB.darkest;
        c.font = 'bold ' + (size || 10) + 'px monospace';
        c.textBaseline = 'alphabetic';
        c.fillText(String(text), x, y);
        c.restore();
      }

      // entity view used for dimension gating while drawing
      function playerGateEntity(ds) {
        return { z: ds.player.z || 0, zSize: ds.player.zSize || 0.7, w: ctx.num(ds.world.wSlice, 0), wSize: ds.player.wSize || 0.7 };
      }

      ctx.getDrawState = function () {
        if (ctx.state.runtime) {
          return {
            world: ctx.state.runtime.world,
            player: ctx.state.runtime.player,
            objects: ctx.state.runtime.objects,
            bots: ctx.state.runtime.bots,
            camera: ctx.state.runtime.camera,
            runtime: true
          };
        }
        return {
          world: ctx.project.world,
          player: ctx.project.player,
          objects: ctx.project.objects,
          bots: [],
          camera: { x: ctx.clamp(ctx.project.player.x - 200, -40, 2000), y: ctx.clamp(ctx.project.player.y - 160, -200, 400) },
          runtime: false
        };
      };

      function draw() {
        drawScreen();
        drawTesseract();
        drawSliceView();
      }

      // ---------------- main screen ----------------
      function drawScreen() {
        var ds = ctx.getDrawState();
        var W = screen.width, H = screen.height;

        // camera shake
        if (ctx.state.shake > 0.2) {
          ctx.state.shake *= 0.9;
          shakeX = (Math.random() - 0.5) * ctx.state.shake * 2;
          shakeY = (Math.random() - 0.5) * ctx.state.shake * 2;
        } else { ctx.state.shake = 0; shakeX = shakeY = 0; }

        clear(sctx, W, H, GB.lightest);
        var view = ctx.state.view;
        if (view === 'split') {
          sctx.save(); sctx.beginPath(); sctx.rect(0, 0, W / 2, H); sctx.clip();
          drawGameView(ds, 0, 0, W / 2, H); sctx.restore();
          sctx.save(); sctx.beginPath(); sctx.rect(W / 2, 0, W / 2, H); sctx.clip();
          drawSceneView(ds, W / 2, 0, W / 2, H); sctx.restore();
          sctx.fillStyle = GB.darkest; sctx.fillRect(W / 2 - 2, 0, 4, H);
          label(sctx, 'GAME', 6, 12, 10);
          label(sctx, 'SCENE', W / 2 + 8, 12, 10);
        } else if (view === 'scene') {
          drawSceneView(ds, 0, 0, W, H);
        } else {
          drawGameView(ds, 0, 0, W, H);
        }
        drawHUD(ds, W, H);
      }

      function drawGameView(ds, ox, oy, vw, vh) {
        var world = ds.world, cam = ds.camera, player = ds.player;
        cam = { x: cam.x + shakeX, y: cam.y + shakeY };

        // parallax hills (dimension modes with parallax)
        if (DIMS.parallax()) {
          sctx.fillStyle = GB.light;
          sctx.globalAlpha = 0.35;
          for (var i = 0; i < 8; i++) {
            var hx = ((i * 140) - (cam.x * 0.3 % 140)) + ox;
            sctx.fillRect(hx, oy + vh - 90 - (i % 3) * 18, 80, 90 + (i % 3) * 18);
          }
          sctx.globalAlpha = 1;
        } else {
          // 2D: simple flat horizon stripe
          sctx.fillStyle = GB.light; sctx.globalAlpha = 0.2;
          sctx.fillRect(ox, oy + vh - 40, vw, 40);
          sctx.globalAlpha = 1;
        }

        if (ctx.state.showGrid) {
          sctx.strokeStyle = GB.light; sctx.globalAlpha = 0.25; sctx.lineWidth = 1;
          var grid = 48;
          var startX = -((cam.x % grid) + grid) % grid;
          for (var gx = startX; gx < vw; gx += grid) {
            sctx.beginPath(); sctx.moveTo(ox + gx, oy); sctx.lineTo(ox + gx, oy + vh); sctx.stroke();
          }
          sctx.globalAlpha = 1;
        }

        sctx.fillStyle = GB.dark; sctx.globalAlpha = 0.1;
        sctx.fillRect(ox, oy + vh - 30, vw, 30);
        sctx.globalAlpha = 1;

        // objects sorted: in-dimension first, then by axis distance
        var gate = playerGateEntity(ds);
        var decorated = ds.objects.map(function (o) {
          var pos = ctx.getActivePos(o, world);
          var inDim = DIMS.canInteract(o, pos, gate);
          var dist = DIMS.usesAxis('w') ? Math.abs(pos.w - gate.w) : (DIMS.usesAxis('z') ? Math.abs(pos.z - gate.z) : 0);
          return { o: o, pos: pos, inDim: inDim, dist: dist };
        });
        decorated.sort(function (a, b) { return a.inDim === b.inDim ? (b.dist - a.dist) : (a.inDim ? 1 : -1); });

        for (var j = 0; j < decorated.length; j++) {
          var d = decorated[j];
          if (d.o.collected || d.o._dead) continue;
          var ghost = !d.inDim;
          if (ghost && (!DIMS.showGhosts() || !ctx.state.showGhosts)) continue;
          drawObject(d.o, d.pos, !ghost, cam, ox, oy, vw, vh, world, false);
        }

        // cpu enemies (objects, but drawn with live sprite state)
        // (handled inside drawObject via type)

        // bots
        if (ds.bots) {
          for (var b = 0; b < ds.bots.length; b++) drawBot(ds.bots[b], cam, ox, oy);
        }

        drawPlayer(player, world, cam, ox, oy);

        if (ctx.state.selectedId && ctx.state.mode === 'edit') {
          var sel = ctx.findObjById(ds.objects, ctx.state.selectedId);
          if (sel) {
            var sp = ctx.getActivePos(sel, world);
            var sx = ox + (sp.x - cam.x), sy = oy + (sp.y - cam.y);
            sctx.strokeStyle = GB.darkest; sctx.lineWidth = 2;
            sctx.setLineDash([4, 3]);
            sctx.strokeRect(sx - 2, sy - 2, sel.width + 4, sel.height + 4);
            sctx.setLineDash([]);
          }
        }
      }

      function drawSceneView(ds, ox, oy, vw, vh) {
        var world = ds.world, cam = ds.camera;
        sctx.fillStyle = '#a8b888';
        sctx.fillRect(ox, oy, vw, vh);
        sctx.strokeStyle = '#8a9a70'; sctx.globalAlpha = 0.5; sctx.lineWidth = 1;
        var grid = 32;
        var startX = -((cam.x % grid) + grid) % grid;
        var startY = -((cam.y % grid) + grid) % grid;
        for (var gx = startX; gx < vw; gx += grid) { sctx.beginPath(); sctx.moveTo(ox + gx, oy); sctx.lineTo(ox + gx, oy + vh); sctx.stroke(); }
        for (var gy = startY; gy < vh; gy += grid) { sctx.beginPath(); sctx.moveTo(ox, oy + gy); sctx.lineTo(ox + vw, oy + gy); sctx.stroke(); }
        sctx.globalAlpha = 1;

        for (var i = 0; i < ds.objects.length; i++) {
          var o = ds.objects[i];
          if (o.collected || o._dead) continue;
          var pos = ctx.getActivePos(o, world);
          var gate = playerGateEntity(ds);
          var inDim = DIMS.canInteract(o, pos, gate);
          drawObject(o, pos, inDim, cam, ox, oy, vw, vh, world, true);
        }
        if (ds.bots) for (var b = 0; b < ds.bots.length; b++) drawBot(ds.bots[b], cam, ox, oy);
        drawPlayer(ds.player, world, cam, ox, oy);

        if (ctx.state.selectedId) {
          var sel = ctx.findObjById(ds.objects, ctx.state.selectedId);
          if (sel) {
            var sp = ctx.getActivePos(sel, world);
            var sx = ox + (sp.x - cam.x), sy = oy + (sp.y - cam.y);
            sctx.strokeStyle = '#0f380f'; sctx.lineWidth = 2;
            sctx.setLineDash([4, 3]);
            sctx.strokeRect(sx - 2, sy - 2, sel.width + 4, sel.height + 4);
            sctx.setLineDash([]);
            label(sctx, sel.name, sx, sy - 6, 9);
          }
        }
        label(sctx, 'SCENE EDITOR (click to select/drag)', ox + 6, oy + vh - 6, 8);
      }

      // ---------------- object sprites ----------------
      function drawObject(o, pos, inDim, cam, ox, oy, vw, vh, world, sceneMode) {
        var x = ox + (pos.x - cam.x);
        var y = oy + (pos.y - cam.y);
        var w = o.width, h = o.height;
        var alpha = 1, scale = 1;

        // depth effects for modes with Z
        if (DIMS.perspective() && !sceneMode) {
          var z = ctx.num(pos.z, 0);
          scale = ctx.clamp(1 - z * 0.16, 0.45, 1.6);
          alpha *= ctx.clamp(1 - Math.abs(z) * 0.22, 0.35, 1);
          if (!inDim) alpha *= 0.35;
        } else if (!inDim) {
          alpha = sceneMode ? 0.45 : 0.22;
        }

        if (x + w < ox - 30 || x > ox + vw + 30 || y + h < oy - 30 || y > oy + vh + 30) return;

        sctx.save();
        sctx.globalAlpha = alpha;
        if (scale !== 1) {
          var cx0 = x + w / 2, cy0 = y + h / 2;
          sctx.translate(cx0, cy0); sctx.scale(scale, scale); sctx.translate(-cx0, -cy0);
        }

        switch (o.type) {
          case 'platform': case 'mover': drawPlatform(x, y, w, h, o, inDim); break;
          case 'coin': drawCoin(x, y, w, h); break;
          case 'hazard': drawHazard(x, y, w, h); break;
          case 'goal': drawGoal(x, y, w, h); break;
          case 'decor': drawDecor(x, y, w, h, world, inDim); break;
          case 'cpu': drawCpu(x, y, w, h, o); break;
          case 'bot': drawBotSpawner(x, y, w, h, o); break;
          case 'portal': drawPortal(x, y, w, h, o); break;
          default: sctx.fillStyle = GB.dark; sctx.fillRect(x, y, w, h);
        }

        if (ctx.state.showHitboxes && inDim) {
          sctx.strokeStyle = GB.darkest; sctx.globalAlpha = 0.6; sctx.lineWidth = 1;
          sctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        }

        if (sceneMode) {
          sctx.globalAlpha = 0.9;
          var tag = [];
          if (DIMS.usesAxis('w') || o.type === 'mover') tag.push('w' + ctx.fmt(pos.w, 1));
          if (DIMS.usesAxis('z') || (o.z || 0) !== 0) tag.push('z' + ctx.fmt(pos.z, 1));
          if (tag.length) label(sctx, tag.join(' '), x, y - 3, 7);
        }
        sctx.restore();
      }

      function drawPlatform(x, y, w, h, o, inDim) {
        sctx.fillStyle = o.color || GB.dark;
        sctx.fillRect(x, y, w, h);
        sctx.fillStyle = GB.light; sctx.fillRect(x, y, w, 3);
        sctx.fillStyle = GB.darkest; sctx.globalAlpha *= 0.25;
        for (var bx = 0; bx < w; bx += 16) sctx.fillRect(x + bx, y, 1, h);
        for (var by = 8; by < h; by += 8) sctx.fillRect(x, y + by, w, 1);
        sctx.globalAlpha = inDim ? 1 : 0.22;
        if (o.type === 'mover') {
          sctx.fillStyle = GB.lightest;
          sctx.fillRect(x + 2, y + h / 2 - 2, 4, 4);
          sctx.fillRect(x + w - 6, y + h / 2 - 2, 4, 4);
        }
      }

      function drawCoin(x, y, w, h) {
        var cx = x + w / 2, cy = y + h / 2;
        var bob = Math.sin(ctx.state.time * 4 + (x + y) * 0.01) * 2;
        cy += bob;
        sctx.fillStyle = GB.darkest; sctx.fillRect(cx - 5, cy - 7, 10, 14);
        sctx.fillStyle = GB.lightest; sctx.fillRect(cx - 3, cy - 5, 6, 10);
        sctx.fillStyle = GB.dark; sctx.fillRect(cx - 1, cy - 3, 2, 6);
      }

      function drawHazard(x, y, w, h) {
        sctx.fillStyle = GB.darkest;
        var spikes = Math.max(1, Math.floor(w / 8));
        for (var i = 0; i < spikes; i++) {
          var sx = x + i * 8;
          sctx.beginPath();
          sctx.moveTo(sx, y + h); sctx.lineTo(sx + 4, y); sctx.lineTo(sx + 8, y + h);
          sctx.closePath(); sctx.fill();
        }
        sctx.fillStyle = GB.dark; sctx.fillRect(x, y + h - 3, w, 3);
      }

      function drawGoal(x, y, w, h) {
        sctx.fillStyle = GB.darkest; sctx.fillRect(x + w / 2 - 2, y, 4, h);
        sctx.fillStyle = GB.light; sctx.fillRect(x + w / 2 + 2, y + 4, 14, 10);
        sctx.strokeStyle = GB.darkest; sctx.lineWidth = 1;
        sctx.strokeRect(x + w / 2 + 2, y + 4, 14, 10);
        sctx.fillStyle = GB.dark; sctx.fillRect(x, y + h - 6, w, 6);
      }

      function drawDecor(x, y, w, h, world, inDim) {
        drawMiniTesseract(sctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.35,
          ctx.num(world.rotXW, 0) + ctx.state.time * 20,
          ctx.num(world.rotZW, 0) + ctx.state.time * 15, inDim ? 1 : 0.4);
      }

      function drawCpu(x, y, w, h, o) {
        var st = o._cpu || {};
        var cx = x + w / 2;
        var bob = Math.sin(ctx.state.time * 6 + cx * 0.02) * 1.5;
        // body: ghost blob
        sctx.fillStyle = GB.darkest;
        sctx.beginPath();
        sctx.arc(cx, y + h * 0.4 + bob, w * 0.42, Math.PI, 0);
        sctx.lineTo(cx + w * 0.42, y + h - 4);
        // wavy bottom
        for (var i = 3; i >= -3; i--) {
          sctx.lineTo(cx + i * (w * 0.13), y + h - 4 + (Math.abs(i) % 2 === 0 ? 0 : -3));
        }
        sctx.closePath(); sctx.fill();
        // eyes
        sctx.fillStyle = GB.lightest;
        var look = st.wantX !== undefined ? ctx.num(st.wantX, 1) : 1;
        sctx.fillRect(cx - 6 + look * 2, y + h * 0.32 + bob, 4, 5);
        sctx.fillRect(cx + 2 + look * 2, y + h * 0.32 + bob, 4, 5);
        // behavior badge
        if (o.ai && o.ai.behavior) {
          label(sctx, o.ai.behavior.slice(0, 2).toUpperCase(), x - 2, y - 3, 7);
          if (st.engaged || st.lunge > 0) label(sctx, '!', x + w - 2, y - 3, 9, '#a83a3a');
        }
      }

      function drawBotSpawner(x, y, w, h, o) {
        // silhouette of a runner with a start flag
        sctx.fillStyle = '#3a5a8a';
        sctx.fillRect(x + 4, y + 2, w - 8, h - 8);
        sctx.fillStyle = GB.lightest;
        sctx.fillRect(x + 6, y + 5, w - 12, 6);
        label(sctx, o.ai ? o.ai.strategy || 'AI' : 'AI', x - 4, y - 3, 7, '#3a5a8a');
      }

      function drawPortal(x, y, w, h, o) {
        var cx = x + w / 2, cy = y + h / 2;
        var t = ctx.state.time * 3;
        sctx.strokeStyle = '#5e1240'; sctx.lineWidth = 3;
        for (var r = 0; r < 3; r++) {
          sctx.globalAlpha *= 0.9;
          sctx.beginPath();
          sctx.ellipse(cx, cy, (w * 0.5) * (1 - r * 0.22), (h * 0.45) * (1 - r * 0.22), Math.sin(t + r), 0, Math.PI * 2);
          sctx.stroke();
        }
        sctx.globalAlpha = 1;
        if (o.portal) label(sctx, 'W→' + ctx.num(o.portal.toW, 1).toFixed(1), x - 6, y - 4, 8, '#5e1240');
      }

      function drawPlayer(p, world, cam, ox, oy) {
        var x = ox + (p.x - cam.x), y = oy + (p.y - cam.y);
        var w = p.width, h = p.height;
        var blink = p.alive ? 1 : (Math.floor(ctx.state.time * 10) % 2);
        if (!blink) return;
        sctx.save();
        sctx.fillStyle = GB.darkest;
        sctx.fillRect(x + 4, y, w - 8, h);
        sctx.fillRect(x + 2, y + 6, w - 4, h - 10);
        sctx.fillRect(x, y + 10, w, h - 16);
        sctx.fillStyle = GB.lightest;
        sctx.fillRect(x + 6, y + 4, w - 12, 8);
        sctx.fillStyle = GB.darkest;
        var eyeX = p.facing >= 0 ? 2 : 0;
        sctx.fillRect(x + 8 + eyeX, y + 6, 2, 2);
        sctx.fillRect(x + 13 + eyeX, y + 6, 2, 2);
        sctx.fillStyle = GB.darkest;
        var legOff = (Math.abs(p.vx || 0) > 10 && p.onGround) ? (Math.floor(ctx.state.time * 10) % 2) * 2 : 0;
        sctx.fillRect(x + 5 - legOff, y + h - 6, 4, 6);
        sctx.fillRect(x + w - 9 + legOff, y + h - 6, 4, 6);
        sctx.fillStyle = GB.dark;
        sctx.fillRect(x + 4, y - 2, w - 8, 4);
        sctx.fillRect(x + 6, y - 4, w - 10, 2);
        sctx.restore();
      }

      function drawBot(b, cam, ox, oy) {
        if (b.won) return; // finished bots leave the field
        var x = ox + (b.x - cam.x), y = oy + (b.y - cam.y);
        var w = b.width, h = b.height;
        var blink = b.alive ? 1 : (Math.floor(ctx.state.time * 10) % 2);
        if (!blink) return;
        sctx.save();
        sctx.globalAlpha = 0.9;
        sctx.fillStyle = b.color || '#3a5a8a';
        sctx.fillRect(x + 3, y, w - 6, h - 4);
        sctx.fillRect(x + 1, y + 5, w - 2, h - 9);
        // face
        sctx.fillStyle = GB.lightest;
        sctx.fillRect(x + 4, y + 3, w - 8, 6);
        sctx.fillStyle = b.color || '#3a5a8a';
        var eyeX = (b.facing || 1) >= 0 ? 2 : 0;
        sctx.fillRect(x + 5 + eyeX, y + 4, 2, 2);
        sctx.fillRect(x + 10 + eyeX, y + 4, 2, 2);
        // legs
        var legOff = (Math.abs(b.vx || 0) > 10 && b.onGround) ? (Math.floor(ctx.state.time * 10) % 2) * 2 : 0;
        sctx.fillRect(x + 4 - legOff, y + h - 5, 3, 5);
        sctx.fillRect(x + w - 7 + legOff, y + h - 5, 3, 5);
        // name + slice badge
        label(sctx, b.name + (DIMS.usesAxis('w') ? ' w' + ctx.fmt(b.wSlice, 1) : ''), x - 8, y - 4, 7, b.color || '#3a5a8a');
        if (b.think && b.think.panic > 0) label(sctx, '?', x + w + 2, y + 8, 9, '#a07a20');
        sctx.restore();
      }

      // ---------------- HUD ----------------
      function drawHUD(ds, W, H) {
        var world = ds.world;
        sctx.fillStyle = GB.darkest; sctx.globalAlpha = 0.18;
        sctx.fillRect(0, 0, W, 20);
        sctx.globalAlpha = 1;
        label(sctx, (ctx.project.name || '4D-BOY').slice(0, 12), 6, 14, 10);
        label(sctx, DIMS.label(), 6 + (ctx.project.name || '4D-BOY').slice(0, 12).length * 7 + 10, 14, 10, '#5e1240');

        var bits = [];
        if (DIMS.wControls()) bits.push('W' + ctx.fmt(world.wSlice, 1) + ' XW' + Math.round(ctx.num(world.rotXW, 0)));
        if (DIMS.zControls()) bits.push('Z' + ctx.fmt(ds.player.z || 0, 1));
        if (ds.bots && ds.bots.length) bits.push('BOTS' + ds.bots.filter(function (b) { return b.alive && !b.won; }).length);
        var right = bits.join('  ');
        label(sctx, right, W - right.length * 7 - 4, 14, 10);

        if (ctx.state.playtesting) {
          sctx.fillStyle = '#5e1240';
          sctx.fillRect(W / 2 - 80, 4, 160, 14);
          label(sctx, 'PLAY TEST RUNNING', W / 2 - 66, 15, 9, '#f0f0ea');
        }

        if (ctx.state.runtime && ctx.state.runtime.won) {
          sctx.fillStyle = GB.darkest; sctx.globalAlpha = 0.35;
          sctx.fillRect(30, H / 2 - 46, W - 60, 92);
          sctx.globalAlpha = 1;
          sctx.strokeStyle = GB.lightest; sctx.lineWidth = 2;
          sctx.strokeRect(34, H / 2 - 42, W - 68, 84);
          label(sctx, 'LEVEL CLEAR!', W / 2 - 60, H / 2 - 10, 14);
          label(sctx, (ctx.state.runtime.winMessage || '').slice(0, 30), W / 2 - 104, H / 2 + 14, 9);
          label(sctx, 'COINS: ' + (ctx.state.runtime.coins || 0), W / 2 - 38, H / 2 + 34, 10);
        } else if (ctx.state.runtime && !ctx.state.runtime.player.alive) {
          label(sctx, 'OUCH!', W / 2 - 24, H / 2, 16);
        }

        // trigger message toast (WHEN -> THEN "Show message")
        var toast = ctx.state.toast;
        if (toast && toast.text && ctx.state.time < toast.until) {
          var txt = String(toast.text).slice(0, 44);
          var tw = txt.length * 8 + 20;
          var tx = Math.max(4, (W - tw) / 2);
          sctx.fillStyle = GB.darkest;
          sctx.globalAlpha = 0.78;
          sctx.fillRect(tx, H - 66, tw, 26);
          sctx.globalAlpha = 1;
          sctx.strokeStyle = GB.light;
          sctx.lineWidth = 1;
          sctx.strokeRect(tx + 0.5, H - 65.5, tw - 1, 25);
          label(sctx, txt, tx + 10, H - 47, 10, GB.lightest);
        }

        if (ctx.state.mode === 'edit') {
          label(sctx, 'EDIT MODE - CLICK TO SELECT', 6, H - 6, 8);
        } else {
          var coins = ctx.state.runtime ? ctx.state.runtime.coins : 0;
          var deaths = ctx.state.runtime ? (ctx.state.runtime.deaths || 0) : 0;
          label(sctx, 'COINS:' + coins + (deaths ? ' DEATHS:' + deaths : ''), 6, H - 6, 8);
        }
      }

      // ---------------- tesseract viz ----------------
      function drawMiniTesseract(c, cx, cy, size, rotXWdeg, rotZWdeg, alpha) {
        c.save();
        c.globalAlpha = alpha == null ? 1 : alpha;
        var pts = [];
        for (var i = 0; i < TESS.vertices.length; i++) {
          var p = TESS.vertices[i];
          var r = M.rotate4D(p, rotXWdeg, rotZWdeg, 0);
          pts.push(M.project4D(r, { d4: 3.0, d3: 3.5, scale: size * 22, cx: cx, cy: cy }));
        }
        for (var e = 0; e < TESS.edges.length; e++) {
          var a = pts[TESS.edges[e][0]], b = pts[TESS.edges[e][1]];
          var depth = (a.w + b.w) / 2;
          c.strokeStyle = depth > 0 ? GB.darkest : GB.dark;
          c.lineWidth = depth > 0 ? 1.8 : 1;
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        for (var v = 0; v < pts.length; v++) {
          c.fillStyle = pts[v].w > 0 ? GB.darkest : GB.dark;
          c.fillRect(pts[v].x - 1.5, pts[v].y - 1.5, 3, 3);
        }
        c.restore();
      }
      ctx.drawMiniTesseract = drawMiniTesseract;

      function drawTesseract() {
        if (!tess) return;
        var W = tess.width, H = tess.height;
        clear(tctx, W, H, GB.lightest);
        var world = ctx.getWorld();
        tctx.strokeStyle = GB.dark; tctx.lineWidth = 2;
        tctx.strokeRect(4, 4, W - 8, H - 8);
        if (DIMS.wControls()) {
          drawMiniTesseract(tctx, W / 2, H / 2 + 8, 2.2, ctx.num(world.rotXW, 0), ctx.num(world.rotZW, 0), 1);
          tctx.fillStyle = GB.darkest;
          tctx.font = 'bold 12px monospace';
          tctx.fillText('4D CUBE', 10, 18);
          tctx.font = '11px monospace';
          tctx.fillText('XW:' + Math.round(ctx.num(world.rotXW, 0)) + '°', 10, H - 10);
          tctx.fillText('ZW:' + Math.round(ctx.num(world.rotZW, 0)) + '°', 110, H - 10);
        } else {
          // 2D/2.5D/3D: show a rotating cube (Z) instead
          tctx.fillStyle = GB.darkest;
          tctx.font = 'bold 12px monospace';
          tctx.fillText('3D CUBE', 10, 18);
          var t = ctx.state.time * 0.8;
          var s = 34;
          var verts3 = [{ x: -s, y: -s, z: -s }, { x: s, y: -s, z: -s }, { x: s, y: s, z: -s }, { x: -s, y: s, z: -s },
                        { x: -s, y: -s, z: s }, { x: s, y: -s, z: s }, { x: s, y: s, z: s }, { x: -s, y: s, z: s }];
          var edges3 = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
          var pts = verts3.map(function (p) {
            // rotate Y then X
            var cy = Math.cos(t), sy = Math.sin(t);
            var x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
            var cx2 = Math.cos(t * 0.7), sx2 = Math.sin(t * 0.7);
            var y2 = p.y * cx2 - z1 * sx2, z2 = p.y * sx2 + z1 * cx2;
            var k = 2.6 / (3.2 - z2 / 60);
            return { x: W / 2 + x1 * k, y: H / 2 + 8 + y2 * k, z: z2 };
          });
          edges3.forEach(function (ed) {
            tctx.strokeStyle = (pts[ed[0]].z + pts[ed[1]].z) / 2 > 0 ? GB.dark : GB.darkest;
            tctx.lineWidth = 1.5;
            tctx.beginPath(); tctx.moveTo(pts[ed[0]].x, pts[ed[0]].y); tctx.lineTo(pts[ed[1]].x, pts[ed[1]].y); tctx.stroke();
          });
        }
        var rx = ctx.$('rotXWVal');
        if (rx) { rx.textContent = Math.round(ctx.num(world.rotXW, 0)); ctx.$('rotZWVal').textContent = Math.round(ctx.num(world.rotZW, 0)); }
      }

      // ---------------- slice / axis view ----------------
      function drawSliceView() {
        if (!sliceCv) return;
        var W = sliceCv.width, H = sliceCv.height;
        clear(slctx, W, H, GB.lightest);
        var world = ctx.getWorld();
        var objs = ctx.getObjects();
        var player = ctx.getPlayer();
        var sliceW = ctx.num(world.wSlice, 0);
        var range = Math.max(1.2, ctx.num(world.wRange, 2));
        var padL = 90, padR = 20, padT = 24, padB = 24;
        var innerW = W - padL - padR, innerH = H - padT - padB;

        var useZ = DIMS.zControls() && !DIMS.wControls(); // 3D/2.5D show Z axis
        var active = useZ ? ctx.num(player.z, 0) : sliceW;

        function wToX(wv) {
          var t = (wv + range) / (range * 2);
          return padL + t * innerW;
        }
        function yFor(i) { return padT + 14 + i * 16; }

        slctx.strokeStyle = GB.dark; slctx.lineWidth = 1;
        slctx.beginPath();
        slctx.moveTo(padL, padT); slctx.lineTo(padL, H - padB); slctx.lineTo(W - padR, H - padB);
        slctx.stroke();
        slctx.fillStyle = GB.darkest; slctx.font = '10px monospace';
        slctx.fillText((useZ ? 'Z-' : 'W-'), padL - 2, H - 8);
        slctx.fillText((useZ ? 'Z+' : 'W+'), W - padR - 16, H - 8);
        slctx.fillText('0', wToX(0) - 3, H - 8);

        slctx.strokeStyle = GB.dark; slctx.globalAlpha = 0.25;
        slctx.beginPath(); slctx.moveTo(wToX(0), padT); slctx.lineTo(wToX(0), H - padB); slctx.stroke();
        slctx.globalAlpha = 1;

        var sx = wToX(active);
        slctx.strokeStyle = GB.darkest; slctx.lineWidth = 2;
        slctx.beginPath(); slctx.moveTo(sx, padT); slctx.lineTo(sx, H - padB); slctx.stroke();
        slctx.fillStyle = GB.darkest; slctx.font = 'bold 10px monospace';
        slctx.fillText(useZ ? 'DEPTH' : 'SLICE', ctx.clamp(sx - 22, padL, W - 60), padT - 6);

        var py = padT + 6;
        slctx.fillStyle = GB.darkest;
        slctx.fillRect(sx - 4, py - 4, 8, 8);
        slctx.font = '10px monospace';
        slctx.fillText('PLAYER', 8, py + 4);

        // bot slices (4D): small markers at their slice
        if (ctx.state.runtime && ctx.state.runtime.bots && DIMS.wControls()) {
          ctx.state.runtime.bots.forEach(function (b, i) {
            if (!b.alive) return;
            var bx = wToX(ctx.num(b.wSlice, 0));
            slctx.fillStyle = b.color || '#3a5a8a';
            slctx.fillRect(bx - 3, py + 8 + i * 8, 6, 5);
            slctx.font = '8px monospace';
            slctx.fillText(b.name, 8, py + 15 + i * 8);
          });
        }

        var maxRows = Math.floor((innerH - 20) / 16);
        for (var i = 0; i < objs.length && i < maxRows; i++) {
          var o = objs[i];
          if (o.collected || o._dead) continue;
          var pos = ctx.getActivePos(o, world);
          var ow = ctx.num(useZ ? pos.z : pos.w, 0);
          var half = ctx.num(useZ ? o.zSize : o.wSize, 0.5) / 2;
          var x1 = wToX(ow - half), x2 = wToX(ow + half);
          var y = yFor(i);
          var inA = Math.abs(active - ow) <= half + 0.35;
          slctx.fillStyle = inA ? GB.dark : GB.light;
          slctx.fillRect(x1, y - 5, Math.max(3, x2 - x1), 10);
          slctx.strokeStyle = GB.darkest; slctx.lineWidth = 1;
          slctx.strokeRect(x1, y - 5, Math.max(3, x2 - x1), 10);
          slctx.fillStyle = GB.darkest; slctx.font = '10px monospace';
          slctx.fillText((o.name || o.type).slice(0, 10), 8, y + 4);
          if (inA) slctx.fillText(useZ ? 'ACTIVE' : 'SOLID', W - padR - 40, y + 4);
        }

        var readout = ctx.$('wSliceReadout');
        if (readout) {
          readout.textContent = (DIMS.wControls() ? 'slice: ' + ctx.fmt(sliceW, 2) : 'depth z: ' + ctx.fmt(ctx.num(player.z, 0), 2)) +
            ' / mode: ' + DIMS.label() + (DIMS.wControls() ? ' / wPull: ' + ctx.fmt(world.wPull, 2) : '');
        }
        updateWLanes(world, objs);
      }

      function updateWLanes(world, objs) {
        if (!ctx.$('laneP1')) return;
        var sliceW = ctx.num(world.wSlice, 0);
        function countNear(target) {
          var c = 0;
          for (var i = 0; i < objs.length; i++) {
            var o = objs[i]; if (o.collected || o._dead) continue;
            var w = ctx.getActiveW(o, world);
            if (Math.abs(w - target) < 0.5) c++;
          }
          return c;
        }
        ctx.$('laneP1').style.width = Math.min(100, countNear(1) * 25) + '%';
        ctx.$('lane0').style.width = Math.min(100, countNear(0) * 25) + '%';
        ctx.$('laneN1').style.width = Math.min(100, countNear(-1) * 25) + '%';
        var active4d = DIMS.wControls();
        ctx.$('laneP1').style.background = active4d && Math.abs(sliceW - 1) < 0.35 ? '#0f380f' : '#6a8a32';
        ctx.$('lane0').style.background = active4d && Math.abs(sliceW) < 0.35 ? '#0f380f' : '#6a8a32';
        ctx.$('laneN1').style.background = active4d && Math.abs(sliceW + 1) < 0.35 ? '#0f380f' : '#6a8a32';
      }

      // per-frame draw
      this.frame = function () {
        draw();
      };
    }
  });
})(window);
