/* 4D-BOY STUDIO — engine bootstrap & main loop (src/engine.js).
 * Builds the shared context (ctx), boots every registered module and runs
 * the rAF loop that drives physics, AI, triggers, scripting, the play
 * tester and the renderer.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;

  // ------------------------------------------------------------
  // Shared context
  // ------------------------------------------------------------
  var ctx = FourD.ctx = {
    $: function (id) { return document.getElementById(id); },
    on: function (el, ev, fn) { el.addEventListener(ev, fn); },
    clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    uid: function () { return 'e' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 5); },
    clone: function (o) { return JSON.parse(JSON.stringify(o)); },
    num: function (v, f) { var n = Number(v); return isFinite(n) ? n : f; },
    fmt: function (n, d) { return Number(n).toFixed(d === undefined ? 2 : d); },
    escapeHtml: function (s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },
    STORAGE_KEY: '4dboy_studio_cartridge_v2',
    GB: {
      darkest: '#0f380f', dark: '#306230', light: '#8bac0f', lightest: '#9bbc0f'
    },
    TYPE_COLORS: {
      platform: '#306230', mover: '#306230', coin: '#8bac0f', hazard: '#0f380f',
      goal: '#9bbc0f', decor: '#306230', cpu: '#0f380f', bot: '#3a5a8a', portal: '#5e1240'
    },
    Templates: global.CodeTemplates,
    events: FourD.events,
    registry: FourD.registry
  };

  ctx.log = function (msg, type) {
    var entry = { t: new Date().toLocaleTimeString(), msg: String(msg), type: type || 'info' };
    ctx.state.logs.push(entry);
    if (ctx.state.logs.length > 300) ctx.state.logs.shift();
    ctx.renderConsole();
  };
  FourD.log = ctx.log;

  ctx.setStatus = function (msg) { var el = ctx.$('statusLine'); if (el) el.textContent = msg; };
  ctx.setAutosave = function (msg) { var el = ctx.$('autosaveStatus'); if (el) el.textContent = msg; };
  ctx.key = function (code) { return !!ctx.state.keys[code]; };

  // generic inspector/settings input binding (autosaves on change)
  ctx.bindNum = function (id, fn) {
    var el = ctx.$(id);
    if (!el) return;
    el.addEventListener('input', function () { fn(ctx.num(el.value, 0)); ctx.saveToStorage(); });
  };
  ctx.bindStr = function (id, fn) {
    var el = ctx.$(id);
    if (!el) return;
    el.addEventListener('input', function () { fn(el.value); ctx.saveToStorage(); });
    el.addEventListener('change', function () { fn(el.value); ctx.saveToStorage(); });
  };

  // state (project gets attached by the world module boot)
  ctx.state = {
    mode: 'edit',            // edit | play | paused
    selectedId: null,
    view: 'game',            // game | scene | split
    showHitboxes: true,
    showGrid: true,
    showGhosts: true,
    runtime: null,
    logs: [],
    lastTs: 0,
    keys: {},
    mouse: { down: false, x: 0, y: 0, dragging: false, dragId: null, dragOffX: 0, dragOffY: 0 },
    script: { ok: false, hooks: {}, lang: 'javascript', error: null },
    time: 0,
    timeScale: 1,
    shake: 0,
    playtesting: false,
    win: false,
    winMessage: ''
  };

  ctx.getWorld = function () { return ctx.state.runtime ? ctx.state.runtime.world : ctx.project.world; };
  ctx.getObjects = function () { return ctx.state.runtime ? ctx.state.runtime.objects : ctx.project.objects; };
  ctx.getPlayer = function () { return ctx.state.runtime ? ctx.state.runtime.player : ctx.project.player; };
  ctx.findObjById = function (list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };

  // ------------------------------------------------------------
  // Transport (play / pause / stop / step / bots / time scale)
  // ------------------------------------------------------------
  ctx.startRuntime = function () {
    ctx.syncProjectFromUI();
    // release focus from any input so the keyboard controls the game
    if (document.activeElement && document.activeElement.blur) {
      try { document.activeElement.blur(); } catch (e) {}
    }
    ctx.state.runtime = ctx.makeRuntime();
    ctx.materializeBots(ctx.state.runtime);
    ctx.state.mode = 'play';
    ctx.state.time = 0;
    ctx.state.win = false;
    ctx.state.winMessage = '';
    ctx.compileScript();
    ctx.log('PLAY: ' + ctx.project.name + ' [' + FourD.dimensions.label() + ' mode, ' +
      ctx.state.runtime.bots.length + ' bot(s), ' +
      ctx.state.runtime.objects.filter(function (o) { return o.type === 'cpu'; }).length + ' CPU enemy(ies)]', 'sys');
    FourD.events.emit('start', { rt: ctx.state.runtime });
    ctx.updatePlayButtons();
    var depthKey = FourD.dimensions.wControls() ? 'R/F shift W slice' : 'R/F walk depth';
    ctx.setStatus('PLAYING — Arrows/A,D move, Space jump' +
      (FourD.dimensions.wControls() ? ', Q/E rotate 4D, ' + depthKey : (FourD.dimensions.zControls() ? ', ' + depthKey : '')) + '.');
  };

  ctx.pauseRuntime = function () {
    if (ctx.state.mode === 'play') {
      ctx.state.mode = 'paused';
      ctx.setStatus('PAUSED.');
      ctx.log('Paused.', 'sys');
    } else if (ctx.state.mode === 'paused') {
      ctx.state.mode = 'play';
      ctx.setStatus('PLAYING.');
      ctx.log('Resumed.', 'sys');
    }
    ctx.updatePlayButtons();
  };

  ctx.stopRuntime = function () {
    ctx.state.mode = 'edit';
    ctx.state.runtime = null;
    ctx.state.time = 0;
    ctx.state.win = false;
    ctx.state.winMessage = '';
    FourD.events.emit('stopgame', {});
    ctx.updatePlayButtons();
    ctx.setStatus('EDIT MODE. Build in ' + FourD.dimensions.label() + ', then press PLAY.');
    ctx.renderInspector();
  };

  ctx.resetRuntime = function () {
    if (ctx.state.mode === 'edit') {
      ctx.project.world.wSlice = 0; ctx.project.world.rotXW = 0; ctx.project.world.rotZW = 0;
      ctx.syncWorldUI();
      ctx.setStatus('Reset world rotation/slice.');
      return;
    }
    ctx.startRuntime();
  };

  ctx.stepRuntime = function () {
    if (ctx.state.mode === 'edit') ctx.startRuntime();
    if (!ctx.state.runtime) return;
    var wasMode = ctx.state.mode;
    ctx.state.mode = 'play';
    ctx.physics.tick(ctx.state.runtime, 1 / 60, ctx.physics.humanInput());
    ctx.registry.updateAll(ctx.state.runtime, 1 / 60);
    ctx.state.mode = 'paused';
    ctx.updatePlayButtons();
    ctx.setStatus('Stepped one frame.' + (wasMode === 'edit' ? ' (started)' : ''));
  };

  ctx.updatePlayButtons = function () {
    var led = ctx.$('powerLed');
    if (led) led.classList.toggle('on', ctx.state.mode === 'play');
    var playBtn = ctx.$('btnPlay');
    if (playBtn) playBtn.textContent = ctx.state.mode === 'play' ? '▶ PLAYING' : '▶ PLAY';
    var botBtn = ctx.$('btnSpawnBot');
    if (botBtn) botBtn.disabled = ctx.state.mode === 'edit';
  };

  ctx.newProject = function () {
    if (!confirm('Create a new cartridge? Unsaved changes will be lost.')) return;
    ctx.project = ctx.normalizeProject(ctx.defaultProject());
    FourD.dimensions.setMode(ctx.project.dimension, { noSave: true });
    ctx.state.selectedId = null;
    ctx.state.triggered = {};
    ctx.state.win = false;
    ctx.state.winMessage = '';
    ctx.stopRuntime();
    ctx.syncAllUI();
    ctx.log('New cartridge created.', 'sys');
    ctx.saveToStorage();
  };

  ctx.quickSave = function () { ctx.syncProjectFromUI(); ctx.saveToStorage(); ctx.log('Quick saved to localStorage.', 'ok'); };
  ctx.quickLoad = function () {
    var p = ctx.loadFromStorage();
    if (!p) { ctx.log('No local save found.', 'warn'); return; }
    ctx.project = p;
    FourD.dimensions.setMode(ctx.project.dimension, { noSave: true });
    ctx.state.selectedId = null;
    ctx.stopRuntime();
    ctx.syncAllUI();
    ctx.log('Quick loaded from localStorage.', 'ok');
  };

  // ------------------------------------------------------------
  // Input
  // ------------------------------------------------------------
  function setupInput() {
    window.addEventListener('keydown', function (e) {
      if (isTypingTarget(e.target)) return;
      ctx.state.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
      if (e.code === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (ctx.state.mode === 'edit') ctx.startRuntime(); else ctx.stopRuntime();
      }
      if (e.code === 'KeyP' && e.shiftKey) { e.preventDefault(); ctx.playtest.run({}); }
      if (e.code === 'KeyB' && e.shiftKey) { e.preventDefault(); ctx.spawnBot({}); }
    });
    window.addEventListener('keyup', function (e) { ctx.state.keys[e.code] = false; });

    // On-screen Game Boy hold buttons
    document.querySelectorAll('[data-hold]').forEach(function (btn) {
      var code = btn.getAttribute('data-hold');
      var down = function (ev) { ev.preventDefault(); ctx.state.keys[code] = true; btn.classList.add('pressed'); };
      var up = function (ev) { ev.preventDefault(); ctx.state.keys[code] = false; btn.classList.remove('pressed'); };
      btn.addEventListener('mousedown', down);
      btn.addEventListener('touchstart', down, { passive: false });
      window.addEventListener('mouseup', up);
      window.addEventListener('touchend', up);
      window.addEventListener('touchcancel', up);
      btn.addEventListener('mouseleave', up);
    });
  }
  function isTypingTarget(el) {
    if (!el || !el.tagName) return false; // window/document targets are never typing targets
    var tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  // ------------------------------------------------------------
  // Static UI wiring (top bar + transport + checkboxes)
  // ------------------------------------------------------------
  function bindUI() {
    ctx.on(ctx.$('btnNew'), 'click', ctx.newProject);
    ctx.on(ctx.$('btnSave'), 'click', ctx.exportCartridge);
    ctx.on(ctx.$('btnLoad'), 'click', function () { ctx.$('fileInput').click(); });
    ctx.on(ctx.$('fileInput'), 'change', function (e) { if (e.target.files[0]) ctx.importCartridge(e.target.files[0]); e.target.value = ''; });

    ctx.on(ctx.$('btnAdd'), 'click', function () { ctx.addObject(ctx.$('addType').value); });
    ctx.on(ctx.$('btnPlay'), 'click', function () {
      if (ctx.state.mode === 'edit') ctx.startRuntime();
      else if (ctx.state.mode === 'paused') { ctx.state.mode = 'play'; ctx.updatePlayButtons(); ctx.setStatus('PLAYING.'); }
    });
    ctx.on(ctx.$('btnPause'), 'click', ctx.pauseRuntime);
    ctx.on(ctx.$('btnStop'), 'click', ctx.stopRuntime);
    ctx.on(ctx.$('btnReset'), 'click', ctx.resetRuntime);
    ctx.on(ctx.$('btnStep'), 'click', ctx.stepRuntime);
    ctx.on(ctx.$('btnSpawnBot'), 'click', function () { ctx.spawnBot({}); });
    ctx.on(ctx.$('btnBotRace'), 'click', function () {
      // race: spawn one of each strategy
      ['greedy', 'cautious', 'random'].forEach(function (s) { ctx.spawnBot({ strategy: s }); });
    });

    var speedSel = ctx.$('speedSel');
    if (speedSel) speedSel.addEventListener('change', function () {
      ctx.state.timeScale = ctx.num(speedSel.value, 1);
      ctx.log('Time scale: ' + ctx.state.timeScale + 'x', 'sys');
    });

    // Game Boy START/SELECT
    ctx.on(ctx.$('btnStart'), 'click', function () {
      if (ctx.state.mode === 'edit') ctx.startRuntime();
      else if (ctx.state.mode === 'play') ctx.pauseRuntime();
      else if (ctx.state.mode === 'paused') { ctx.state.mode = 'play'; ctx.updatePlayButtons(); ctx.setStatus('PLAYING.'); }
    });
    ctx.on(ctx.$('btnSelect'), 'click', function () {
      // SELECT cycles dimension modes: 2D -> 2.5D -> 3D -> 4D
      var order = ['2d', '2.5d', '3d', '4d'];
      var next = order[(order.indexOf(FourD.dimensions.mode()) + 1) % order.length];
      FourD.dimensions.setMode(next);
    });

    ctx.on(ctx.$('chkHitboxes'), 'change', function () { ctx.state.showHitboxes = ctx.$('chkHitboxes').checked; });
    ctx.on(ctx.$('chkGrid'), 'change', function () { ctx.state.showGrid = ctx.$('chkGrid').checked; });
    ctx.on(ctx.$('chkGhosts'), 'change', function () { ctx.state.showGhosts = ctx.$('chkGhosts').checked; });

    ctx.on(ctx.$('projectName'), 'input', function () { ctx.project.name = ctx.$('projectName').value; ctx.saveToStorage(); });

    // Triggers + console + json (module-provided handlers)
    ctx.on(ctx.$('btnAddTrigger'), 'click', ctx.addTrigger);
    ctx.on(ctx.$('btnClearConsole'), 'click', function () { ctx.state.logs = []; ctx.renderConsole(); });
    ctx.on(ctx.$('btnRefreshJson'), 'click', ctx.refreshJsonPreview);
    ctx.on(ctx.$('btnCopyJson'), 'click', function () {
      ctx.refreshJsonPreview();
      var jp = ctx.$('jsonPreview');
      jp.select();
      document.execCommand('copy');
      ctx.log('JSON copied to clipboard.', 'ok');
    });

    ctx.bindWorldUI();
    ctx.setupTabs();
    ctx.setupCanvasInput();
  }

  // ------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!ctx.state.lastTs) ctx.state.lastTs = ts;
    var dt = Math.min(0.05, (ts - ctx.state.lastTs) / 1000);
    ctx.state.lastTs = ts;

    if (ctx.state.mode === 'play' && ctx.state.runtime) {
      var scaled = dt * ctx.state.timeScale;
      ctx.physics.tick(ctx.state.runtime, scaled, ctx.physics.humanInput());
      ctx.registry.updateAll(ctx.state.runtime, scaled);
    } else if (ctx.state.mode !== 'play') {
      ctx.state.time += dt; // idle animation clock
    }

    ctx.registry.frameAll(dt);
  }

  // ------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------
  function boot() {
    // 1) placeholder project so module enable-states can apply during init
    ctx.project = { format: '4d-boy-cartridge', version: 2, modules: {}, objects: [], triggers: [], dimension: '4d' };
    // 2) init + start all modules (world module attaches load/normalize here)
    FourD.registry.initAll(ctx);
    // 3) load the real cartridge (or default), re-apply saved module states
    var loaded = ctx.loadFromStorage();
    ctx.project = ctx.normalizeProject(loaded || ctx.defaultProject());
    Object.keys(ctx.project.modules || {}).forEach(function (name) {
      ctx.registry.setEnabled(name, !!ctx.project.modules[name], true);
    });

    FourD.dimensions.setMode(ctx.project.dimension || '4d', { noSave: true });

    bindUI();
    setupInput();
    ctx.syncAllUI();
    if (ctx.audio) { ctx.audio.renderTab(); ctx.audio.renderAiTab(); } // AUDIO + AI tabs
    ctx.compileScript();
    ctx.renderConsole();
    ctx.log('4D-BOY STUDIO ready — modular engine v2.', 'sys');
    ctx.log('Dimension modes: 2D / 2.5D / 3D / 4D (SELECT button cycles them).', 'sys');
    ctx.log('Try the PLAYTEST tab: an AI bot plays your cartridge headless and reports issues.', 'sys');
    ctx.updatePlayButtons();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
