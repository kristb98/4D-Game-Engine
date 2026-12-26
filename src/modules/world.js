/* 4D-BOY STUDIO — WORLD module: cartridge state, normalization, persistence. */
(function (global) {
  'use strict';
  var FourD = global.FourD;

  FourD.registerModule({
    name: 'world',
    title: 'World & Cartridges',
    category: 'system',
    core: true,
    description: 'Cartridge data, defaults, autosave to localStorage, import/export.',
    init: function (ctx) {
      var Templates = ctx.Templates;

      ctx.DEFAULT_W = {
        gravity: 1500, moveSpeed: 220, jumpVelocity: 620,
        wRange: 2.0, wSlice: 0, rotXW: 0, rotZW: 0, wPull: 0.65,
        cameraFollow: true
      };

      ctx.defaultProject = function () {
        return {
          format: '4d-boy-cartridge',
          version: 2,
          name: 'HYPER 4D RUN',
          createdAt: new Date().toISOString(),
          dimension: '4d',
          modules: {},
          world: {
            gravity: 1500, moveSpeed: 220, jumpVelocity: 620,
            wRange: 2.0, wSlice: 0, rotXW: 0, rotZW: 0, wPull: 0.65,
            cameraFollow: true
          },
          player: {
            x: 60, y: 280, z: 0, w: 0,
            width: 24, height: 24, wSize: 0.7, zSize: 0.7,
            vx: 0, vy: 0, onGround: false, facing: 1, alive: true
          },
          objects: defaultObjects(),
          triggers: [
            { id: ctx.uid(), enabled: true, when: 'onStart', value: '', then: 'message', arg: 'Use Q/E to rotate 4D. R/F shifts the W slice.' },
            { id: ctx.uid(), enabled: true, when: 'onReachX', value: '400', then: 'rotateXW', arg: '25' },
            { id: ctx.uid(), enabled: true, when: 'onCoin', value: '', then: 'message', arg: 'Nice! Coins can live in different W layers.' },
            { id: ctx.uid(), enabled: true, when: 'onWSlice', value: '0.8', then: 'message', arg: 'You shifted into W +0.8. New platforms are solid!' },
            { id: ctx.uid(), enabled: true, when: 'onWin', value: '', then: 'message', arg: 'Cartridge cleared! Export your .gb4d.json to share.' }
          ],
          code: { language: 'javascript', source: Templates.javascript },
          audio: ctx.defaultAudio ? ctx.defaultAudio() : undefined
        };
      };

      function defaultObjects() {
        var U = ctx.uid;
        return [
          { id: U(), name: 'Ground A', type: 'platform', x: 0, y: 340, z: 0, w: 0, width: 320, height: 32, wSize: 1.2, zSize: 1.2, solid: true, color: '#306230' },
          { id: U(), name: 'Ground B', type: 'platform', x: 360, y: 340, z: 0, w: 0, width: 240, height: 32, wSize: 1.2, zSize: 1.2, solid: true, color: '#306230' },
          { id: U(), name: 'Ground C', type: 'platform', x: 700, y: 340, z: 0, w: 0, width: 360, height: 32, wSize: 1.2, zSize: 1.2, solid: true, color: '#306230' },
          { id: U(), name: 'Float 1', type: 'platform', x: 240, y: 270, z: 0, w: 0.8, width: 96, height: 20, wSize: 0.45, zSize: 0.6, solid: true, color: '#306230' },
          { id: U(), name: 'Float 2', type: 'platform', x: 430, y: 230, z: 0, w: -0.8, width: 96, height: 20, wSize: 0.45, zSize: 0.6, solid: true, color: '#306230' },
          { id: U(), name: 'Float 3', type: 'platform', x: 600, y: 190, z: 0, w: 0.8, width: 96, height: 20, wSize: 0.45, zSize: 0.6, solid: true, color: '#306230' },
          { id: U(), name: 'Bridge 4D', type: 'mover', x: 300, y: 300, z: 0, w: 0, width: 72, height: 16, wSize: 0.45, zSize: 0.6, solid: true, color: '#306230', move: { axis: 'w', from: -1.0, to: 1.0, speed: 0.8, phase: 0 } },
          { id: U(), name: 'Lift 4D', type: 'mover', x: 760, y: 280, z: 0, w: 0.5, width: 72, height: 16, wSize: 0.45, zSize: 0.6, solid: true, color: '#306230', move: { axis: 'y', from: 180, to: 300, speed: 1.2, phase: 0 } },
          { id: U(), name: 'Coin 1', type: 'coin', x: 140, y: 300, z: 0, w: 0, width: 16, height: 16, wSize: 0.5, zSize: 0.6, solid: false, color: '#8bac0f', collected: false },
          { id: U(), name: 'Coin 2', type: 'coin', x: 268, y: 232, z: 0, w: 0.8, width: 16, height: 16, wSize: 0.45, zSize: 0.6, solid: false, color: '#8bac0f', collected: false },
          { id: U(), name: 'Coin 3', type: 'coin', x: 458, y: 192, z: 0, w: -0.8, width: 16, height: 16, wSize: 0.45, zSize: 0.6, solid: false, color: '#8bac0f', collected: false },
          { id: U(), name: 'Coin 4', type: 'coin', x: 628, y: 152, z: 0, w: 0.8, width: 16, height: 16, wSize: 0.45, zSize: 0.6, solid: false, color: '#8bac0f', collected: false },
          { id: U(), name: 'Coin 5', type: 'coin', x: 820, y: 300, z: 0, w: 0, width: 16, height: 16, wSize: 0.5, zSize: 0.6, solid: false, color: '#8bac0f', collected: false },
          { id: U(), name: 'Spike A', type: 'hazard', x: 500, y: 324, z: 0, w: 0, width: 64, height: 16, wSize: 0.8, zSize: 0.8, solid: false, color: '#0f380f' },
          { id: U(), name: 'Spike B', type: 'hazard', x: 640, y: 324, z: 0, w: -0.8, width: 48, height: 16, wSize: 0.45, zSize: 0.6, solid: false, color: '#0f380f' },
          { id: U(), name: 'Patroller', type: 'cpu', x: 560, y: 316, z: 0, w: 0, width: 24, height: 24, wSize: 0.7, zSize: 0.7, solid: false, color: '#0f380f', ai: { behavior: 'patrol', speed: 80, range: 140, aggro: 200, jumps: true, kill: true } },
          { id: U(), name: 'Chaser', type: 'cpu', x: 800, y: 316, z: 0, w: 0, width: 24, height: 24, wSize: 0.7, zSize: 0.7, solid: false, color: '#0f380f', ai: { behavior: 'chase', speed: 140, range: 60, aggro: 260, jumps: true, kill: true } },
          { id: U(), name: 'Tesseract', type: 'decor', x: 900, y: 250, z: 0, w: 0.5, width: 48, height: 48, wSize: 0.8, zSize: 0.8, solid: false, color: '#306230' },
          { id: U(), name: 'Goal Gate', type: 'goal', x: 980, y: 276, z: 0, w: 0, width: 32, height: 64, wSize: 0.8, zSize: 0.9, solid: false, color: '#9bbc0f' }
        ];
      }
      ctx.defaultObjects = defaultObjects;

      // Normalize any loaded/legacy cartridge into v2 shape.
      ctx.normalizeProject = function (p) {
        if (!p.world) p.world = ctx.clone(ctx.DEFAULT_W);
        if (!p.player) p.player = ctx.defaultProject().player;
        if (!Array.isArray(p.objects)) p.objects = [];
        if (!Array.isArray(p.triggers)) p.triggers = [];
        if (!p.code) p.code = { language: 'javascript', source: ctx.Templates.javascript };
        if (ctx.ensureAudio) ctx.ensureAudio(p); // audio module: sfx library + tracker
        if (!p.dimension) p.dimension = '4d';
        if (p.dimension && !FourD.dimensions.modes[p.dimension]) p.dimension = '4d';
        if (!p.modules || typeof p.modules !== 'object') p.modules = {};
        p.version = 2;

        var w = p.world;
        w.gravity = ctx.num(w.gravity, 1500);
        w.moveSpeed = ctx.num(w.moveSpeed, 220);
        w.jumpVelocity = ctx.num(w.jumpVelocity, 620);
        w.wRange = ctx.num(w.wRange, 2);
        w.wSlice = ctx.num(w.wSlice, 0);
        w.rotXW = ctx.num(w.rotXW, 0);
        w.rotZW = ctx.num(w.rotZW, 0);
        w.wPull = ctx.num(w.wPull, 0.65);
        if (w.cameraFollow === undefined) w.cameraFollow = true;

        var pl = p.player;
        pl.x = ctx.num(pl.x, 60); pl.y = ctx.num(pl.y, 280);
        pl.z = ctx.num(pl.z, 0); pl.w = ctx.num(pl.w, 0);
        pl.width = ctx.num(pl.width, 24); pl.height = ctx.num(pl.height, 24);
        pl.wSize = ctx.num(pl.wSize, 0.7); pl.zSize = ctx.num(pl.zSize, 0.7);

        p.objects.forEach(function (o, i) {
          if (!o.id) o.id = ctx.uid();
          if (!o.name) o.name = o.type + ' ' + (i + 1);
          o.x = ctx.num(o.x, 0); o.y = ctx.num(o.y, 0);
          o.z = ctx.num(o.z, 0); o.w = ctx.num(o.w, 0);
          o.width = ctx.num(o.width, 32); o.height = ctx.num(o.height, 16);
          o.wSize = ctx.num(o.wSize, 0.5); o.zSize = ctx.num(o.zSize, 0.6);
          if (o.solid === undefined) o.solid = (o.type === 'platform' || o.type === 'mover');
          if (!o.color) o.color = ctx.TYPE_COLORS[o.type] || '#306230';
          if (o.type === 'cpu' && !o.ai) o.ai = { behavior: 'patrol', speed: 80, range: 140, aggro: 200, jumps: true, kill: true };
          if (o.type === 'bot' && !o.ai) o.ai = { strategy: 'greedy', speed: 200 };
        });
        p.triggers.forEach(function (t) {
          if (!t.id) t.id = ctx.uid();
          if (t.enabled === undefined) t.enabled = true;
        });
        return p;
      };

      // ---- storage ----
      ctx.loadFromStorage = function () {
        try {
          var raw = localStorage.getItem(ctx.STORAGE_KEY);
          if (!raw) return null;
          return ctx.normalizeProject(JSON.parse(raw));
        } catch (e) { return null; }
      };
      ctx.saveToStorage = function () {
        try {
          localStorage.setItem(ctx.STORAGE_KEY, JSON.stringify(ctx.project));
          ctx.setAutosave('autosave: saved ' + new Date().toLocaleTimeString());
        } catch (e) { ctx.setAutosave('autosave: failed'); }
      };

      ctx.exportCartridge = function () {
        ctx.syncProjectFromUI();
        ctx.project.updatedAt = new Date().toISOString();
        var json = JSON.stringify(ctx.project, null, 2);
        var blob = new Blob([json], { type: 'application/json' });
        var a = document.createElement('a');
        var safeName = (ctx.project.name || 'cartridge').replace(/[^a-z0-9_\-]+/gi, '_').toLowerCase();
        a.href = URL.createObjectURL(blob);
        a.download = safeName + '.gb4d.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
        ctx.log('Exported cartridge: ' + a.download, 'ok');
        ctx.setAutosave('exported: ' + a.download);
      };

      ctx.importCartridge = function (file) {
        var reader = new FileReader();
        reader.onload = function (e) {
          try {
            var raw = String(e.target.result).replace(/^\uFEFF/, ''); // tolerate BOM
            var data = JSON.parse(raw);
            if (!data || (data.format !== '4d-boy-cartridge' && !data.objects)) {
              throw new Error('Not a valid 4D-BOY cartridge.');
            }
            ctx.project = ctx.normalizeProject(data);
            FourD.dimensions.setMode(ctx.project.dimension, { noSave: true });
            ctx.state.selectedId = null;
            ctx.state.triggered = {};
            ctx.state.win = false;
            ctx.state.winMessage = '';
            if (ctx.stopRuntime) ctx.stopRuntime();
            if (ctx.syncAllUI) ctx.syncAllUI();
            ctx.saveToStorage();
            ctx.log('Cartridge loaded: ' + ctx.project.name, 'ok');
          } catch (err) {
            ctx.log('Load failed: ' + err.message, 'error');
            alert('Could not load cartridge: ' + err.message);
          }
        };
        reader.readAsText(file);
      };
    }
  });
})(window);
