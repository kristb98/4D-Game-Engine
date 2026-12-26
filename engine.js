/* 4D-BOY STUDIO engine
 * Plain JavaScript (runtime). TypeScript types live in src/types.ts.
 */
(function () {
  'use strict';

  var M = window.Math4D;
  var Templates = window.CodeTemplates;

  // ------------------------------------------------------------
  // DOM helpers
  // ------------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function on(el, ev, fn) { el.addEventListener(ev, fn); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function now() { return performance.now(); }
  function uid() { return 'e' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 5); }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function fmt(n, d) { return Number(n).toFixed(d === undefined ? 2 : d); }

  // ------------------------------------------------------------
  // Constants
  // ------------------------------------------------------------
  var STORAGE_KEY = '4dboy_studio_cartridge_v1';
  var GB = {
    darkest: '#0f380f',
    dark: '#306230',
    light: '#8bac0f',
    lightest: '#9bbc0f'
  };
  var TYPE_COLORS = {
    platform: '#306230',
    mover: '#306230',
    coin: '#8bac0f',
    hazard: '#0f380f',
    goal: '#9bbc0f',
    decor: '#306230',
    player: '#0f380f'
  };

  // ------------------------------------------------------------
  // Default project (the cool demo game)
  // ------------------------------------------------------------
  function defaultProject() {
    return {
      format: '4d-boy-cartridge',
      version: 1,
      name: 'HYPER 4D RUN',
      createdAt: new Date().toISOString(),
      world: {
        gravity: 1500,
        moveSpeed: 220,
        jumpVelocity: 620,
        wRange: 2.0,
        wSlice: 0,
        rotXW: 0,
        rotZW: 0,
        wPull: 0.65,
        cameraFollow: true
      },
      player: {
        x: 60, y: 280, z: 0, w: 0,
        w: 0, z: 0,
        width: 24, height: 24, wSize: 0.7,
        vx: 0, vy: 0, onGround: false, facing: 1, alive: true
      },
      objects: [
        { id: uid(), name: 'Ground A', type: 'platform', x: 0, y: 340, z: 0, w: 0, width: 320, height: 32, wSize: 1.2, solid: true, color: '#306230' },
        { id: uid(), name: 'Ground B', type: 'platform', x: 360, y: 340, z: 0, w: 0, width: 240, height: 32, wSize: 1.2, solid: true, color: '#306230' },
        { id: uid(), name: 'Ground C', type: 'platform', x: 700, y: 340, z: 0, w: 0, width: 360, height: 32, wSize: 1.2, solid: true, color: '#306230' },
        { id: uid(), name: 'Float 1', type: 'platform', x: 240, y: 270, z: 0, w: 0.8, width: 96, height: 20, wSize: 0.45, solid: true, color: '#306230' },
        { id: uid(), name: 'Float 2', type: 'platform', x: 430, y: 230, z: 0, w: -0.8, width: 96, height: 20, wSize: 0.45, solid: true, color: '#306230' },
        { id: uid(), name: 'Float 3', type: 'platform', x: 600, y: 190, z: 0, w: 0.8, width: 96, height: 20, wSize: 0.45, solid: true, color: '#306230' },
        { id: uid(), name: 'Bridge 4D', type: 'mover', x: 300, y: 300, z: 0, w: 0, width: 72, height: 16, wSize: 0.45, solid: true, color: '#306230', move: { axis: 'w', from: -1.0, to: 1.0, speed: 0.8, phase: 0 } },
        { id: uid(), name: 'Lift 4D', type: 'mover', x: 760, y: 280, z: 0, w: 0.5, width: 72, height: 16, wSize: 0.45, solid: true, color: '#306230', move: { axis: 'y', from: 180, to: 300, speed: 1.2, phase: 0 } },
        { id: uid(), name: 'Coin 1', type: 'coin', x: 140, y: 300, z: 0, w: 0, width: 16, height: 16, wSize: 0.5, solid: false, color: '#8bac0f', collected: false },
        { id: uid(), name: 'Coin 2', type: 'coin', x: 268, y: 232, z: 0, w: 0.8, width: 16, height: 16, wSize: 0.45, solid: false, color: '#8bac0f', collected: false },
        { id: uid(), name: 'Coin 3', type: 'coin', x: 458, y: 192, z: 0, w: -0.8, width: 16, height: 16, wSize: 0.45, solid: false, color: '#8bac0f', collected: false },
        { id: uid(), name: 'Coin 4', type: 'coin', x: 628, y: 152, z: 0, w: 0.8, width: 16, height: 16, wSize: 0.45, solid: false, color: '#8bac0f', collected: false },
        { id: uid(), name: 'Coin 5', type: 'coin', x: 820, y: 300, z: 0, w: 0, width: 16, height: 16, wSize: 0.5, solid: false, color: '#8bac0f', collected: false },
        { id: uid(), name: 'Spike A', type: 'hazard', x: 500, y: 324, z: 0, w: 0, width: 64, height: 16, wSize: 0.8, solid: false, color: '#0f380f' },
        { id: uid(), name: 'Spike B', type: 'hazard', x: 640, y: 324, z: 0, w: -0.8, width: 48, height: 16, wSize: 0.45, solid: false, color: '#0f380f' },
        { id: uid(), name: 'Tesseract', type: 'decor', x: 900, y: 250, z: 0, w: 0.5, width: 48, height: 48, wSize: 0.8, solid: false, color: '#306230' },
        { id: uid(), name: 'Goal Gate', type: 'goal', x: 980, y: 276, z: 0, w: 0, width: 32, height: 64, wSize: 0.8, solid: false, color: '#9bbc0f' }
      ],
      triggers: [
        { id: uid(), enabled: true, when: 'onStart', value: '', then: 'message', arg: 'Use Q/E to rotate 4D. R/F shifts W slice.' },
        { id: uid(), enabled: true, when: 'onReachX', value: '400', then: 'rotateXW', arg: '25' },
        { id: uid(), enabled: true, when: 'onCoin', value: '', then: 'message', arg: 'Nice! Coins can exist in different W layers.' },
        { id: uid(), enabled: true, when: 'onWSlice', value: '0.8', then: 'message', arg: 'You shifted into W +0.8. New platforms are solid!' },
        { id: uid(), enabled: true, when: 'onWin', value: '', then: 'message', arg: 'Cartridge cleared! Export your .gb4d.json to share.' }
      ],
      code: {
        language: 'javascript',
        source: Templates.javascript
      }
    };
  }

  // ------------------------------------------------------------
  // State
  // ------------------------------------------------------------
  var project = loadFromStorage() || defaultProject();
  // fix player dup keys from default (defensive)
  normalizeProject(project);

  var state = {
    mode: 'edit', // edit | play | paused
    selectedId: null,
    view: 'game', // game | scene | split
    showHitboxes: true,
    showGrid: true,
    showGhosts: true,
    camera: { x: 0, y: 0 },
    runtime: null,
    logs: [],
    lastTs: 0,
    accumulator: 0,
    keys: {},
    mouse: { down: false, x: 0, y: 0, worldX: 0, worldY: 0, dragging: false, dragId: null, dragOffX: 0, dragOffY: 0 },
    script: { ok: false, hooks: {}, lang: 'javascript', error: null },
    triggered: {},
    time: 0,
    win: false,
    winMessage: ''
  };

  // ------------------------------------------------------------
  // Normalization / migration
  // ------------------------------------------------------------
  function normalizeProject(p) {
    if (!p.world) p.world = defaultProject().world;
    if (!p.player) p.player = defaultProject().player;
    if (!Array.isArray(p.objects)) p.objects = [];
    if (!Array.isArray(p.triggers)) p.triggers = [];
    if (!p.code) p.code = { language: 'javascript', source: Templates.javascript };
    // ensure numeric fields
    var w = p.world;
    w.gravity = num(w.gravity, 1500);
    w.moveSpeed = num(w.moveSpeed, 220);
    w.jumpVelocity = num(w.jumpVelocity, 620);
    w.wRange = num(w.wRange, 2);
    w.wSlice = num(w.wSlice, 0);
    w.rotXW = num(w.rotXW, 0);
    w.rotZW = num(w.rotZW, 0);
    w.wPull = num(w.wPull, 0.65);
    if (w.cameraFollow === undefined) w.cameraFollow = true;
    var pl = p.player;
    pl.x = num(pl.x, 60); pl.y = num(pl.y, 280); pl.z = num(pl.z, 0); pl.w = num(pl.w, 0);
    pl.width = num(pl.width, 24); pl.height = num(pl.height, 24); pl.wSize = num(pl.wSize, 0.7);
    p.objects.forEach(function (o, i) {
      if (!o.id) o.id = uid();
      if (!o.name) o.name = o.type + ' ' + (i + 1);
      o.x = num(o.x, 0); o.y = num(o.y, 0); o.z = num(o.z, 0); o.w = num(o.w, 0);
      o.width = num(o.width, 32); o.height = num(o.height, 16); o.wSize = num(o.wSize, 0.5);
      if (o.solid === undefined) o.solid = (o.type === 'platform' || o.type === 'mover');
      if (!o.color) o.color = TYPE_COLORS[o.type] || GB.dark;
    });
    p.triggers.forEach(function (t) { if (!t.id) t.id = uid(); if (t.enabled === undefined) t.enabled = true; });
    return p;
  }
  function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : fallback; }
  // ------------------------------------------------------------
  // Storage
  // ------------------------------------------------------------
  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return normalizeProject(JSON.parse(raw));
    } catch (e) {
      return null;
    }
  }
  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setAutosave('autosave: saved ' + new Date().toLocaleTimeString());
    } catch (e) {
      setAutosave('autosave: failed');
    }
  }
  function setAutosave(msg) { var el = $('autosaveStatus'); if (el) el.textContent = msg; }

  // ------------------------------------------------------------
  // Logging
  // ------------------------------------------------------------
  function log(msg, type) {
    var entry = { t: new Date().toLocaleTimeString(), msg: String(msg), type: type || 'info' };
    state.logs.push(entry);
    if (state.logs.length > 200) state.logs.shift();
    renderConsole();
  }
  function clearLogs() { state.logs = []; renderConsole(); }
  function renderConsole() {
    var el = $('console');
    if (!el) return;
    el.innerHTML = state.logs.map(function (e) {
      var cls = e.type === 'error' ? 'error' : e.type === 'warn' ? 'warn' : e.type === 'ok' ? 'ok' : e.type === 'sys' ? 'sys' : '';
      return '<div class="log-line ' + cls + '">[' + escapeHtml(e.t) + '] ' + escapeHtml(e.msg) + '</div>';
    }).join('');
    el.scrollTop = el.scrollHeight;
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // ------------------------------------------------------------
  // Project / cartridge
  // ------------------------------------------------------------
  function newProject() {
    if (!confirm('Create a new cartridge? Unsaved changes will be lost.')) return;
    project = normalizeProject(defaultProject());
    state.selectedId = null;
    state.triggered = {};
    state.win = false;
    state.winMessage = '';
    stopRuntime();
    syncAllUI();
    log('New cartridge created.', 'sys');
    saveToStorage();
  }

  function exportCartridge() {
    syncProjectFromUI();
    project.updatedAt = new Date().toISOString();
    var json = JSON.stringify(project, null, 2);
    var blob = new Blob([json], { type: 'application/json' });
    var a = document.createElement('a');
    var safeName = (project.name || 'cartridge').replace(/[^a-z0-9_\-]+/gi, '_').toLowerCase();
    a.href = URL.createObjectURL(blob);
    a.download = safeName + '.gb4d.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    log('Exported cartridge: ' + a.download, 'ok');
    setAutosave('exported: ' + a.download);
  }

  function importCartridge(file) {
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var data = JSON.parse(e.target.result);
        if (!data || (data.format !== '4d-boy-cartridge' && !data.objects)) {
          throw new Error('Not a valid 4D-BOY cartridge.');
        }
        project = normalizeProject(data);
        state.selectedId = null;
        state.triggered = {};
        state.win = false;
        stopRuntime();
        syncAllUI();
        saveToStorage();
        log('Cartridge loaded: ' + project.name, 'ok');
      } catch (err) {
        log('Load failed: ' + err.message, 'error');
        alert('Could not load cartridge: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function quickSave() { syncProjectFromUI(); saveToStorage(); log('Quick saved to localStorage.', 'ok'); }
  function quickLoad() {
    var p = loadFromStorage();
    if (!p) { log('No local save found.', 'warn'); return; }
    project = p;
    state.selectedId = null; state.triggered = {}; state.win = false;
    stopRuntime(); syncAllUI(); log('Quick loaded from localStorage.', 'ok');
  }
  // ------------------------------------------------------------
  // Runtime
  // ------------------------------------------------------------
  function makeRuntime() {
    var p = clone(project.player);
    return {
      player: {
        x: num(p.x,60), y: num(p.y,280), z: num(p.z,0), w: num(p.w,0),
        width: num(p.width,24), height: num(p.height,24), wSize: num(p.wSize,0.7),
        vx: 0, vy: 0, onGround: false, facing: 1, alive: true
      },
      objects: clone(project.objects).map(function(o){ o._base = {x:o.x,y:o.y,z:o.z,w:o.w}; o.collected = false; return o; }),
      world: clone(project.world),
      time: 0,
      score: 0,
      coins: 0,
      won: false,
      winMessage: '',
      deadTimer: 0,
      camera: { x: 0, y: 0 }
    };
  }

  function startRuntime() {
    syncProjectFromUI();
    state.runtime = makeRuntime();
    state.mode = 'play';
    state.triggered = {};
    state.time = 0;
    state.win = false;
    state.winMessage = '';
    compileScript();
    log('PLAY: ' + project.name, 'sys');
    fireTrigger('onStart', {});
    callHook('onStart', [api()]);
    updatePlayButtons();
    setStatus('PLAYING — Arrow/A,D move, Space jump, Q/E rotate 4D, R/F shift W slice.');
  }

  function pauseRuntime() {
    if (state.mode === 'play') {
      state.mode = 'paused';
      setStatus('PAUSED.');
      log('Paused.', 'sys');
    } else if (state.mode === 'paused') {
      state.mode = 'play';
      setStatus('PLAYING.');
      log('Resumed.', 'sys');
    }
    updatePlayButtons();
  }

  function stopRuntime() {
    state.mode = 'edit';
    state.runtime = null;
    state.time = 0;
    state.win = false;
    state.winMessage = '';
    updatePlayButtons();
    setStatus('EDIT MODE. Build in 4D, then press PLAY.');
    renderInspector();
  }

  function resetRuntime() {
    if (state.mode === 'edit') {
      project.world.wSlice = 0; project.world.rotXW = 0; project.world.rotZW = 0;
      syncWorldUI();
      setStatus('Reset world rotation/slice.');
      return;
    }
    startRuntime();
  }

  function stepRuntime() {
    if (state.mode === 'edit') startRuntime();
    if (state.mode === 'play') {
      tick(1/60);
      state.mode = 'paused';
      updatePlayButtons();
      setStatus('Stepped one frame.');
    } else if (state.mode === 'paused') {
      state.mode = 'play';
      tick(1/60);
      state.mode = 'paused';
      setStatus('Stepped one frame.');
    }
  }

  function updatePlayButtons() {
    var led = $('powerLed');
    if (led) led.classList.toggle('on', state.mode === 'play');
    var playBtn = $('btnPlay');
    if (playBtn) playBtn.textContent = state.mode === 'play' ? '▶ PLAYING' : '▶ PLAY';
  }

  function setStatus(msg) { var el = $('statusLine'); if (el) el.textContent = msg; }
  // ------------------------------------------------------------
  // Input
  // ------------------------------------------------------------
  function setupInput() {
    window.addEventListener('keydown', function (e) {
      if (isTypingTarget(e.target)) return;
      state.keys[e.code] = true;
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code) >= 0) e.preventDefault();
      if (e.code === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (state.mode==='edit') startRuntime(); else stopRuntime(); }
    });
    window.addEventListener('keyup', function (e) {
      state.keys[e.code] = false;
    });

    // On-screen hold buttons
    document.querySelectorAll('[data-hold]').forEach(function (btn) {
      var code = btn.getAttribute('data-hold');
      var down = function (ev) { ev.preventDefault(); state.keys[code] = true; btn.classList.add('pressed'); };
      var up = function (ev) { ev.preventDefault(); state.keys[code] = false; btn.classList.remove('pressed'); };
      btn.addEventListener('mousedown', down);
      btn.addEventListener('touchstart', down, {passive:false});
      window.addEventListener('mouseup', up);
      window.addEventListener('touchend', up);
      window.addEventListener('touchcancel', up);
      btn.addEventListener('mouseleave', up);
    });
  }
  function isTypingTarget(el) {
    if (!el) return false;
    var tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }
  function key(code) { return !!state.keys[code]; }
  // ------------------------------------------------------------
  // Script compiler / API
  // ------------------------------------------------------------
  function compileScript() {
    state.script = { ok: false, hooks: {}, lang: project.code.language || 'javascript', error: null };
    if (state.script.lang !== 'javascript') {
      log('Script mode "' + state.script.lang + '": saved as template (JS runtime active for hooks only if JS).', 'sys');
      // If not JS, no live hooks
      return;
    }
    var src = project.code.source || '';
    try {
      var fn = new Function('game', 'state', '"use strict";\n' + src + '\n; return { onStart: typeof onStart!=="undefined"?onStart:null, onUpdate: typeof onUpdate!=="undefined"?onUpdate:null, onCollision: typeof onCollision!=="undefined"?onCollision:null, onCollect: typeof onCollect!=="undefined"?onCollect:null, onWin: typeof onWin!=="undefined"?onWin:null };');
      var hooks = fn(api(), state);
      state.script.hooks = hooks || {};
      state.script.ok = true;
      log('Script compiled (JavaScript).', 'ok');
    } catch (e) {
      state.script.error = e.message;
      log('Script compile error: ' + e.message, 'error');
    }
  }

  function callHook(name, args) {
    if (!state.script.ok) return;
    var h = state.script.hooks[name];
    if (typeof h !== 'function') return;
    try { h.apply(null, args); }
    catch (e) { log('Script ' + name + ' error: ' + e.message, 'error'); }
  }

  function api() {
    return {
      log: function(msg) { log(String(msg), 'ok'); },
      time: function() { return state.runtime ? state.runtime.time : 0; },
      player: function() { return state.runtime ? clone(state.runtime.player) : clone(project.player); },
      objects: function() { return clone(getObjects()); },
      find: function(idOrName) {
        var list = getObjects();
        for (var i=0;i<list.length;i++) { if (list[i].id===idOrName || list[i].name===idOrName) return clone(list[i]); }
        return null;
      },
      setW: function(v) { getWorld().wSlice = clamp(Number(v)||0, -getWorld().wRange, getWorld().wRange); syncWorldUI(); },
      shiftW: function(d) { var w=getWorld(); w.wSlice = clamp(w.wSlice + (Number(d)||0), -w.wRange, w.wRange); syncWorldUI(); },
      rotateXW: function(deg) { getWorld().rotXW = (Number(getWorld().rotXW)||0) + (Number(deg)||0); syncWorldUI(); },
      rotateZW: function(deg) { getWorld().rotZW = (Number(getWorld().rotZW)||0) + (Number(deg)||0); syncWorldUI(); },
      spawn: function(type, props) {
        var o = makeObject(type || 'platform', props || {});
        getObjects().push(o);
        renderHierarchy();
        log('Spawned ' + o.type + ' "' + o.name + '"', 'sys');
        return clone(o);
      },
      destroy: function(idOrName) {
        var list = getObjects();
        var idx = -1;
        for (var i=0;i<list.length;i++) if (list[i].id===idOrName || list[i].name===idOrName) { idx=i; break; }
        if (idx>=0) { var removed=list.splice(idx,1)[0]; renderHierarchy(); log('Destroyed ' + removed.name, 'sys'); return true; }
        return false;
      },
      setProp: function(idOrName, key, val) {
        var list = getObjects();
        for (var i=0;i<list.length;i++) {
          if (list[i].id===idOrName || list[i].name===idOrName) { list[i][key]=val; if(state.selectedId===list[i].id) renderInspector(); renderHierarchy(); return true; }
        }
        return false;
      },
      cameraFollow: function(v) { getWorld().cameraFollow = !!v; syncWorldUI(); },
      win: function(text) { doWin(text || 'YOU WIN!'); },
      lose: function(text) { doLose(text || 'TRY AGAIN'); }
    };
  }

  function getWorld() { return state.runtime ? state.runtime.world : project.world; }
  function getObjects() { return state.runtime ? state.runtime.objects : project.objects; }
  function getPlayer() { return state.runtime ? state.runtime.player : project.player; }
  // ------------------------------------------------------------
  // Objects
  // ------------------------------------------------------------
  function makeObject(type, props) {
    var base = {
      id: uid(),
      name: type.charAt(0).toUpperCase() + type.slice(1),
      type: type,
      x: 120, y: 260, z: 0, w: getWorld().wSlice || 0,
      width: 48, height: 20, wSize: 0.5,
      solid: (type === 'platform' || type === 'mover'),
      color: TYPE_COLORS[type] || GB.dark
    };
    if (type === 'platform') { base.width = 96; base.height = 24; base.wSize = 0.8; base.solid = true; }
    if (type === 'mover') { base.width = 72; base.height = 16; base.wSize = 0.45; base.solid = true; base.move = { axis: 'w', from: -1, to: 1, speed: 0.8, phase: 0 }; base.name = 'Mover 4D'; }
    if (type === 'coin') { base.width = 16; base.height = 16; base.wSize = 0.45; base.solid = false; base.collected = false; base.name = 'Coin'; }
    if (type === 'hazard') { base.width = 48; base.height = 16; base.wSize = 0.6; base.solid = false; base.name = 'Spike'; }
    if (type === 'goal') { base.width = 32; base.height = 64; base.wSize = 0.8; base.solid = false; base.name = 'Goal Gate'; }
    if (type === 'decor') { base.width = 48; base.height = 48; base.wSize = 0.8; base.solid = false; base.name = 'Tesseract'; }
    var o = Object.assign(base, props || {});
    if (!o.id) o.id = uid();
    return o;
  }

  function addObject(type) {
    var o = makeObject(type, {});
    // place near camera/player
    var px = state.mode === 'edit' ? project.player.x : (state.runtime ? state.runtime.player.x : 60);
    o.x = Math.round(px + 120 + Math.random() * 40);
    o.y = 260;
    getObjects().push(o);
    state.selectedId = o.id;
    renderHierarchy();
    renderInspector();
    log('Added ' + o.type + ': ' + o.name, 'sys');
    saveToStorage();
  }

  function deleteSelected() {
    if (!state.selectedId) return;
    var list = getObjects();
    var idx = -1;
    for (var i=0;i<list.length;i++) if (list[i].id === state.selectedId) { idx = i; break; }
    if (idx < 0) return;
    var removed = list.splice(idx,1)[0];
    state.selectedId = list.length ? list[Math.max(0, idx-1)].id : null;
    renderHierarchy();
    renderInspector();
    log('Deleted: ' + removed.name, 'warn');
    saveToStorage();
  }

  function duplicateSelected() {
    if (!state.selectedId) return;
    var list = getObjects();
    var src = null;
    for (var i=0;i<list.length;i++) if (list[i].id === state.selectedId) { src = list[i]; break; }
    if (!src) return;
    var copy = clone(src);
    copy.id = uid();
    copy.name = src.name + ' Copy';
    copy.x = num(copy.x,0) + 24;
    copy.y = num(copy.y,0) - 24;
    list.push(copy);
    state.selectedId = copy.id;
    renderHierarchy();
    renderInspector();
    saveToStorage();
  }
  // ------------------------------------------------------------
  // Physics / 4D collision
  // ------------------------------------------------------------
  function getActiveW(obj, world) {
    // Base W plus mover animation, plus optional 4D rotation pull
    var w = num(obj.w, 0);
    if (obj.type === 'mover' && obj.move) {
      var mv = obj.move;
      var t = (state.runtime ? state.runtime.time : state.time) * num(mv.speed, 1) + num(mv.phase, 0);
      var osc = (Math.sin(t * Math.PI * 2) + 1) / 2; // 0..1
      var from = num(mv.from, -1), to = num(mv.to, 1);
      var val = from + (to - from) * osc;
      if (mv.axis === 'w') w = val;
    }
    // 4D gameplay pull: XW rotation shifts effective W based on X position
    var pull = num(world.wPull, 0);
    if (pull > 0) {
      var refX = 480; // world reference
      var dx = ((num(obj.x,0) + num(obj.width,0)/2) - refX) / 480;
      var angle = (num(world.rotXW,0) * Math.PI / 180);
      var rotatedW = dx * Math.sin(angle) + (w / Math.max(0.001, num(world.wRange,2))) * Math.cos(angle);
      w = lerp(w, rotatedW * num(world.wRange,2), clamp(pull, 0, 1));
    }
    return w;
  }

  function getActivePos(obj, world) {
    var x = num(obj.x,0), y = num(obj.y,0), z = num(obj.z,0), w = getActiveW(obj, world);
    if (obj.type === 'mover' && obj.move) {
      var mv = obj.move;
      var t = (state.runtime ? state.runtime.time : state.time) * num(mv.speed, 1) + num(mv.phase, 0);
      var osc = (Math.sin(t * Math.PI * 2) + 1) / 2;
      var val = num(mv.from,-1) + (num(mv.to,1)-num(mv.from,-1)) * osc;
      if (mv.axis === 'x') x = val;
      if (mv.axis === 'y') y = val;
      if (mv.axis === 'z') z = val;
    }
    return { x:x, y:y, z:z, w:w };
  }

  function wOverlaps(w1, s1, w2, s2) {
    return Math.abs(w1 - w2) <= (s1 + s2);
  }

  function aabb(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function tick(dt) {
    var rt = state.runtime;
    if (!rt) return;
    var world = rt.world;
    var player = rt.player;
    rt.time += dt;
    state.time = rt.time;

    if (rt.won) {
      // still allow gentle animation
      updateCamera(rt);
      return;
    }

    // Death/reset timer
    if (!player.alive) {
      rt.deadTimer -= dt;
      if (rt.deadTimer <= 0) {
        respawnPlayer(rt);
      }
      updateCamera(rt);
      return;
    }

    // Input
    var moveX = 0;
    if (key('ArrowLeft') || key('KeyA')) moveX -= 1;
    if (key('ArrowRight') || key('KeyD')) moveX += 1;
    player.vx = moveX * num(world.moveSpeed, 220);
    if (moveX !== 0) player.facing = moveX;

    // Jump
    var jumpPressed = key('Space') || key('ArrowUp') || key('KeyW');
    if (jumpPressed && player.onGround) {
      player.vy = -num(world.jumpVelocity, 620);
      player.onGround = false;
    }

    // 4D controls
    if (key('KeyQ')) world.rotXW -= 90 * dt;
    if (key('KeyE')) world.rotXW += 90 * dt;
    if (key('KeyZ')) world.rotZW -= 90 * dt;
    if (key('KeyC')) world.rotZW += 90 * dt;
    if (key('KeyR')) world.wSlice = clamp(num(world.wSlice,0) + 1.5 * dt, -num(world.wRange,2), num(world.wRange,2));
    if (key('KeyF')) world.wSlice = clamp(num(world.wSlice,0) - 1.5 * dt, -num(world.wRange,2), num(world.wRange,2));

    // Apply gravity
    player.vy += num(world.gravity, 1500) * dt;
    if (player.vy > 900) player.vy = 900;

    // Horizontal move + collision
    player.x += player.vx * dt;
    resolveCollisions(rt, 'x');

    // Vertical move + collision
    player.y += player.vy * dt;
    player.onGround = false;
    resolveCollisions(rt, 'y');

    // World bounds / fall
    if (player.y > 700) {
      doLose('You fell out of the level. Press RESET.');
    }

    // Collectibles / hazards / goal
    var playerW = num(world.wSlice, 0); // player lives on the slice
    var playerBox = { x: player.x, y: player.y, width: player.width, height: player.height };
    for (var i = 0; i < rt.objects.length; i++) {
      var o = rt.objects[i];
      if (o.collected) continue;
      var pos = getActivePos(o, world);
      var inW = wOverlaps(playerW, num(player.wSize,0.7)/2, pos.w, num(o.wSize,0.5)/2);
      if (!inW) continue;
      var box = { x: pos.x, y: pos.y, width: o.width, height: o.height };
      if (!aabb(playerBox, box)) continue;

      if (o.type === 'coin') {
        o.collected = true;
        rt.coins += 1;
        rt.score += 100;
        log('Coin collected! (' + rt.coins + ')', 'ok');
        fireTrigger('onCoin', { coin: o });
        callHook('onCollect', [api(), clone(o)]);
      } else if (o.type === 'hazard') {
        fireTrigger('onHitHazard', { hazard: o });
        callHook('onCollision', [api(), clone(player), clone(o)]);
        doLose('Hit a spike! Press RESET.');
        return;
      } else if (o.type === 'goal') {
        fireTrigger('onWin', {});
        doWin('GOAL! 4D CLEAR! Coins: ' + rt.coins);
        return;
      }
    }

    // Triggers: position/slice/time
    checkPosTriggers(rt);
    checkSliceTriggers(rt);
    checkTimerTriggers(rt);

    // Script update
    callHook('onUpdate', [api(), dt]);

    updateCamera(rt);
    syncWorldUI();
  }

  function resolveCollisions(rt, axis) {
    var world = rt.world;
    var player = rt.player;
    var playerW = num(world.wSlice, 0);
    var playerBox = { x: player.x, y: player.y, width: player.width, height: player.height };

    for (var i = 0; i < rt.objects.length; i++) {
      var o = rt.objects[i];
      if (!o.solid) continue;
      var pos = getActivePos(o, world);
      var inW = wOverlaps(playerW, num(player.wSize,0.7)/2, pos.w, num(o.wSize,0.5)/2);
      if (!inW) continue;
      var box = { x: pos.x, y: pos.y, width: o.width, height: o.height };
      if (!aabb(playerBox, box)) continue;

      if (axis === 'x') {
        if (player.vx > 0) player.x = box.x - player.width;
        else if (player.vx < 0) player.x = box.x + box.width;
        player.vx = 0;
      } else {
        if (player.vy > 0) {
          player.y = box.y - player.height;
          player.vy = 0;
          player.onGround = true;
        } else if (player.vy < 0) {
          player.y = box.y + box.height;
          player.vy = 0;
        }
      }
      playerBox.x = player.x; playerBox.y = player.y;
    }
  }

  function respawnPlayer(rt) {
    var p = project.player;
    rt.player.x = num(p.x,60); rt.player.y = num(p.y,280);
    rt.player.vx = 0; rt.player.vy = 0;
    rt.player.alive = true; rt.player.onGround = false;
    rt.world.wSlice = num(project.world.wSlice,0);
    rt.world.rotXW = num(project.world.rotXW,0);
    rt.world.rotZW = num(project.world.rotZW,0);
    rt.won = false; rt.winMessage = '';
    log('Respawned.', 'sys');
  }

  function doLose(msg) {
    var rt = state.runtime;
    if (!rt) return;
    rt.player.alive = false;
    rt.deadTimer = 0.8;
    setStatus(msg);
    log(msg, 'warn');
  }

  function doWin(msg) {
    var rt = state.runtime;
    if (rt) { rt.won = true; rt.winMessage = msg; }
    state.win = true;
    state.winMessage = msg;
    setStatus(msg);
    log(msg, 'ok');
    callHook('onWin', [api()]);
  }

  function updateCamera(rt) {
    var world = rt.world;
    var targetX = rt.player.x - 240 + rt.player.width / 2;
    var targetY = rt.player.y - 180 + rt.player.height / 2;
    if (world.cameraFollow) {
      rt.camera.x = lerp(rt.camera.x, targetX, 0.12);
      rt.camera.y = lerp(rt.camera.y, targetY, 0.08);
    }
    rt.camera.x = clamp(rt.camera.x, -40, 2000);
    rt.camera.y = clamp(rt.camera.y, -200, 400);
  }
  // ------------------------------------------------------------
  // Triggers
  // ------------------------------------------------------------
  function fireTrigger(when, ctx) {
    var list = project.triggers || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t.enabled || t.when !== when) continue;
      // de-dupe per-run for some triggers
      var key = t.id + ':' + when;
      if (when === 'onStart' || when === 'onWin') {
        if (state.triggered[key]) continue;
        state.triggered[key] = true;
      }
      executeTriggerAction(t, ctx);
    }
  }

  function checkPosTriggers(rt) {
    var p = rt.player;
    var list = project.triggers || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t.enabled) continue;
      if (t.when === 'onReachX') {
        var vx = num(t.value, 0);
        var key = t.id + ':x:' + vx;
        if (p.x >= vx && !state.triggered[key]) { state.triggered[key] = true; executeTriggerAction(t, {}); }
      }
      if (t.when === 'onReachY') {
        var vy = num(t.value, 0);
        var key2 = t.id + ':y:' + vy;
        if (p.y >= vy && !state.triggered[key2]) { state.triggered[key2] = true; executeTriggerAction(t, {}); }
      }
    }
  }

  function checkSliceTriggers(rt) {
    var w = num(rt.world.wSlice, 0);
    var list = project.triggers || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t.enabled || t.when !== 'onWSlice') continue;
      var target = num(t.value, 0);
      var key = t.id + ':ws:' + target;
      if (Math.abs(w - target) < 0.12 && !state.triggered[key]) {
        state.triggered[key] = true;
        executeTriggerAction(t, {});
      }
      // allow re-trigger if moved away
      if (Math.abs(w - target) > 0.25) {
        state.triggered[key] = false;
      }
    }
  }

  function checkTimerTriggers(rt) {
    var list = project.triggers || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t.enabled || t.when !== 'onTimer') continue;
      var sec = num(t.value, 0);
      var key = t.id + ':timer:' + sec;
      if (rt.time >= sec && !state.triggered[key]) {
        state.triggered[key] = true;
        executeTriggerAction(t, {});
      }
    }
  }

  function executeTriggerAction(t, ctx) {
    var world = getWorld();
    var arg = t.arg;
    switch (t.then) {
      case 'rotateXW': world.rotXW = num(world.rotXW,0) + num(arg,0); log('Trigger: rotateXW ' + arg, 'sys'); break;
      case 'rotateZW': world.rotZW = num(world.rotZW,0) + num(arg,0); log('Trigger: rotateZW ' + arg, 'sys'); break;
      case 'setW': world.wSlice = clamp(num(arg,0), -num(world.wRange,2), num(world.wRange,2)); log('Trigger: setW ' + arg, 'sys'); break;
      case 'shiftW': world.wSlice = clamp(num(world.wSlice,0) + num(arg,0), -num(world.wRange,2), num(world.wRange,2)); log('Trigger: shiftW ' + arg, 'sys'); break;
      case 'spawn': api().spawn(String(arg || 'coin'), {}); break;
      case 'destroyType': {
        var list = getObjects();
        for (var i = list.length - 1; i >= 0; i--) { if (list[i].type === String(arg)) list.splice(i,1); }
        renderHierarchy(); log('Trigger: destroyed type ' + arg, 'sys'); break;
      }
      case 'message': log(String(arg || ''), 'ok'); setStatus(String(arg || '')); break;
      case 'setGravity': world.gravity = num(arg, world.gravity); syncWorldUI(); log('Trigger: gravity=' + arg, 'sys'); break;
      case 'win': doWin(String(arg || 'YOU WIN!')); break;
      default: break;
    }
    syncWorldUI();
  }
  // ------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------
  var screen = $('screen');
  var sctx = screen.getContext('2d');
  var tess = $('tesseractCanvas');
  var tctx = tess.getContext('2d');
  var sliceCv = $('sliceCanvas');
  var slctx = sliceCv.getContext('2d');

  function clear(ctx, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0,0,w,h);
  }

  function draw() {
    drawScreen();
    drawTesseract();
    drawSliceView();
  }

  function getDrawState() {
    if (state.runtime) {
      return {
        world: state.runtime.world,
        player: state.runtime.player,
        objects: state.runtime.objects,
        camera: state.runtime.camera,
        runtime: true
      };
    }
    return {
      world: project.world,
      player: project.player,
      objects: project.objects,
      camera: { x: clamp(project.player.x - 200, -40, 2000), y: clamp(project.player.y - 160, -200, 400) },
      runtime: false
    };
  }

  function drawScreen() {
    var ds = getDrawState();
    var world = ds.world;
    var cam = ds.camera;
    var W = screen.width;
    var H = screen.height;

    clear(sctx, W, H, GB.lightest);

    var view = state.view;
    if (view === 'split') {
      // left: game, right: scene/map
      sctx.save();
      sctx.beginPath(); sctx.rect(0,0,W/2,H); sctx.clip();
      drawGameView(ds, 0, 0, W/2, H);
      sctx.restore();

      sctx.save();
      sctx.beginPath(); sctx.rect(W/2,0,W/2,H); sctx.clip();
      drawSceneView(ds, W/2, 0, W/2, H);
      sctx.restore();

      // divider
      sctx.fillStyle = GB.darkest;
      sctx.fillRect(W/2-2, 0, 4, H);
      label(sctx, 'GAME', 6, 12, 10);
      label(sctx, 'SCENE', W/2 + 8, 12, 10);
    } else if (view === 'scene') {
      drawSceneView(ds, 0, 0, W, H);
    } else {
      drawGameView(ds, 0, 0, W, H);
    }

    // HUD overlay
    drawHUD(ds, W, H);
  }

  function drawHUD(ds, W, H) {
    var world = ds.world;
    sctx.fillStyle = GB.darkest;
    sctx.globalAlpha = 0.18;
    sctx.fillRect(0,0,W,20);
    sctx.globalAlpha = 1;
    label(sctx, (project.name || '4D-BOY').slice(0, 14), 6, 14, 10);
    var right = 'W' + fmt(world.wSlice,1) + ' XW' + Math.round(num(world.rotXW,0));
    label(sctx, right, W - right.length * 7 - 4, 14, 10);

    if (state.runtime && state.runtime.won) {
      sctx.fillStyle = GB.darkest;
      sctx.globalAlpha = 0.35;
      sctx.fillRect(30, H/2 - 46, W-60, 92);
      sctx.globalAlpha = 1;
      sctx.strokeStyle = GB.lightest;
      sctx.lineWidth = 2;
      sctx.strokeRect(34, H/2 - 42, W-68, 84);
      label(sctx, 'LEVEL CLEAR!', W/2 - 60, H/2 - 10, 14);
      label(sctx, (state.runtime.winMessage || 'You did it!').slice(0, 28), W/2 - 100, H/2 + 14, 10);
      label(sctx, 'COINS: ' + (state.runtime.coins||0), W/2 - 38, H/2 + 34, 10);
    } else if (state.runtime && !state.runtime.player.alive) {
      label(sctx, 'OUCH!', W/2 - 24, H/2, 16);
    }

    // bottom info
    if (state.mode === 'edit') {
      label(sctx, 'EDIT MODE - CLICK TO SELECT', 6, H-6, 8);
    } else {
      var coins = state.runtime ? state.runtime.coins : 0;
      label(sctx, 'COINS:' + coins, 6, H-6, 8);
    }
  }

  function label(ctx, text, x, y, size) {
    ctx.save();
    ctx.fillStyle = GB.darkest;
    ctx.font = 'bold ' + (size||10) + 'px monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(text), x, y);
    ctx.restore();
  }
  function drawGameView(ds, ox, oy, vw, vh) {
    var world = ds.world;
    var cam = ds.camera;
    var player = ds.player;

    // parallax background hills
    sctx.fillStyle = GB.light;
    sctx.globalAlpha = 0.35;
    for (var i=0;i<8;i++) {
      var hx = ((i*140) - (cam.x*0.3 % 140)) + ox;
      sctx.fillRect(hx, oy + vh - 90 - (i%3)*18, 80, 90 + (i%3)*18);
    }
    sctx.globalAlpha = 1;

    // grid (subtle)
    if (state.showGrid) {
      sctx.strokeStyle = GB.light;
      sctx.globalAlpha = 0.25;
      sctx.lineWidth = 1;
      var grid = 48;
      var startX = -((cam.x % grid) + grid) % grid;
      for (var gx = startX; gx < vw; gx += grid) {
        sctx.beginPath(); sctx.moveTo(ox + gx, oy); sctx.lineTo(ox + gx, oy + vh); sctx.stroke();
      }
      sctx.globalAlpha = 1;
    }

    // ground line far
    sctx.fillStyle = GB.dark;
    sctx.globalAlpha = 0.1;
    sctx.fillRect(ox, oy + vh - 30, vw, 30);
    sctx.globalAlpha = 1;

    // draw objects
    var list = ds.objects;
    // sort by W distance so in-slice pops
    var sliceW = num(world.wSlice,0);
    var decorated = list.map(function(o){
      var pos = getActivePos(o, world);
      var inW = wOverlaps(sliceW, num((state.runtime?state.runtime.player:project.player).wSize,0.7)/2, pos.w, num(o.wSize,0.5)/2);
      return {o:o, pos:pos, inW:inW, dw: Math.abs(pos.w - sliceW)};
    });
    decorated.sort(function(a,b){ return a.inW === b.inW ? (b.dw - a.dw) : (a.inW ? 1 : -1); });

    for (var j=0;j<decorated.length;j++) {
      var d = decorated[j];
      if (d.o.collected) continue;
      if (!d.inW && !state.showGhosts) continue;
      drawObject(d.o, d.pos, d.inW, cam, ox, oy, vw, vh, world, false);
    }

    // player
    drawPlayer(player, world, cam, ox, oy);

    // selection box (game view)
    if (state.selectedId && state.mode === 'edit') {
      var sel = findObjById(ds.objects, state.selectedId);
      if (sel) {
        var sp = getActivePos(sel, world);
        var sx = ox + (sp.x - cam.x);
        var sy = oy + (sp.y - cam.y);
        sctx.strokeStyle = GB.darkest;
        sctx.lineWidth = 2;
        sctx.setLineDash([4,3]);
        sctx.strokeRect(sx-2, sy-2, sel.width+4, sel.height+4);
        sctx.setLineDash([]);
      }
    }
  }

  function drawSceneView(ds, ox, oy, vw, vh) {
    var world = ds.world;
    var cam = ds.camera;
    // Lighter editor-like view
    sctx.fillStyle = '#a8b888';
    sctx.fillRect(ox, oy, vw, vh);

    // grid
    sctx.strokeStyle = '#8a9a70';
    sctx.globalAlpha = 0.5;
    sctx.lineWidth = 1;
    var grid = 32;
    var startX = -((cam.x % grid) + grid) % grid;
    var startY = -((cam.y % grid) + grid) % grid;
    for (var gx = startX; gx < vw; gx += grid) { sctx.beginPath(); sctx.moveTo(ox+gx, oy); sctx.lineTo(ox+gx, oy+vh); sctx.stroke(); }
    for (var gy = startY; gy < vh; gy += grid) { sctx.beginPath(); sctx.moveTo(ox, oy+gy); sctx.lineTo(ox+vw, oy+gy); sctx.stroke(); }
    sctx.globalAlpha = 1;

    // objects always visible in scene view
    for (var i=0;i<ds.objects.length;i++) {
      var o = ds.objects[i];
      if (o.collected) continue;
      var pos = getActivePos(o, world);
      var sliceW = num(world.wSlice,0);
      var inW = wOverlaps(sliceW, num((state.runtime?state.runtime.player:project.player).wSize,0.7)/2, pos.w, num(o.wSize,0.5)/2);
      drawObject(o, pos, inW, cam, ox, oy, vw, vh, world, true);
    }
    drawPlayer(ds.player, world, cam, ox, oy);

    // selection
    if (state.selectedId) {
      var sel = findObjById(ds.objects, state.selectedId);
      if (sel) {
        var sp = getActivePos(sel, world);
        var sx = ox + (sp.x - cam.x);
        var sy = oy + (sp.y - cam.y);
        sctx.strokeStyle = '#0f380f';
        sctx.lineWidth = 2;
        sctx.setLineDash([4,3]);
        sctx.strokeRect(sx-2, sy-2, sel.width+4, sel.height+4);
        sctx.setLineDash([]);
        // name label
        label(sctx, sel.name, sx, sy - 6, 9);
      }
    }

    label(sctx, 'SCENE EDITOR (click to select/drag)', ox+6, oy+vh-6, 8);
  }
  function drawObject(o, pos, inW, cam, ox, oy, vw, vh, world, sceneMode) {
    var x = ox + (pos.x - cam.x);
    var y = oy + (pos.y - cam.y);
    var w = o.width, h = o.height;

    // cull
    if (x + w < ox - 20 || x > ox + vw + 20 || y + h < oy - 20 || y > oy + vh + 20) return;

    sctx.save();
    if (!inW && !sceneMode) {
      sctx.globalAlpha = 0.22;
    } else if (!inW && sceneMode) {
      sctx.globalAlpha = 0.45;
    } else {
      sctx.globalAlpha = 1;
    }

    switch (o.type) {
      case 'platform':
      case 'mover':
        drawPlatform(x,y,w,h,o,inW);
        break;
      case 'coin':
        drawCoin(x,y,w,h,o,inW);
        break;
      case 'hazard':
        drawHazard(x,y,w,h,o,inW);
        break;
      case 'goal':
        drawGoal(x,y,w,h,o,inW);
        break;
      case 'decor':
        drawDecor(x,y,w,h,o,inW, world);
        break;
      default:
        sctx.fillStyle = GB.dark;
        sctx.fillRect(x,y,w,h);
    }

    // hitbox
    if (state.showHitboxes && inW) {
      sctx.strokeStyle = GB.darkest;
      sctx.globalAlpha = 0.6;
      sctx.lineWidth = 1;
      sctx.strokeRect(x+0.5,y+0.5,w-1,h-1);
    }

    // w label in scene mode or for movers
    if (sceneMode || (o.type === 'mover' && inW)) {
      sctx.globalAlpha = 0.9;
      label(sctx, 'w' + fmt(pos.w,1), x, y - 3, 7);
    }

    sctx.restore();
  }

  function drawPlatform(x,y,w,h,o,inW) {
    sctx.fillStyle = inW ? GB.dark : GB.dark;
    sctx.fillRect(x, y, w, h);
    // top highlight
    sctx.fillStyle = GB.light;
    sctx.fillRect(x, y, w, 3);
    // brick pattern
    sctx.fillStyle = GB.darkest;
    sctx.globalAlpha = sctx.globalAlpha * 0.25;
    for (var bx = 0; bx < w; bx += 16) {
      sctx.fillRect(x + bx, y, 1, h);
    }
    for (var by = 8; by < h; by += 8) {
      sctx.fillRect(x, y + by, w, 1);
    }
    sctx.globalAlpha = inW ? 1 : 0.22;
    // 4D edge marks for off-w objects
    if (o.type === 'mover') {
      sctx.fillStyle = GB.lightest;
      sctx.fillRect(x+2, y+h/2-2, 4, 4);
      sctx.fillRect(x+w-6, y+h/2-2, 4, 4);
    }
  }

  function drawCoin(x,y,w,h,o,inW) {
    var cx = x + w/2, cy = y + h/2;
    var bob = Math.sin(state.time * 4 + (x+y)*0.01) * 2;
    cy += bob;
    sctx.fillStyle = GB.darkest;
    sctx.fillRect(cx-5, cy-7, 10, 14);
    sctx.fillStyle = GB.lightest;
    sctx.fillRect(cx-3, cy-5, 6, 10);
    sctx.fillStyle = GB.dark;
    sctx.fillRect(cx-1, cy-3, 2, 6);
  }

  function drawHazard(x,y,w,h,o,inW) {
    sctx.fillStyle = GB.darkest;
    var spikes = Math.max(1, Math.floor(w / 8));
    for (var i=0;i<spikes;i++) {
      var sx = x + i * 8;
      sctx.beginPath();
      sctx.moveTo(sx, y+h);
      sctx.lineTo(sx+4, y);
      sctx.lineTo(sx+8, y+h);
      sctx.closePath();
      sctx.fill();
    }
    sctx.fillStyle = GB.dark;
    sctx.fillRect(x, y+h-3, w, 3);
  }

  function drawGoal(x,y,w,h,o,inW) {
    // flag pole
    sctx.fillStyle = GB.darkest;
    sctx.fillRect(x + w/2 - 2, y, 4, h);
    // flag
    sctx.fillStyle = GB.light;
    sctx.fillRect(x + w/2 + 2, y + 4, 14, 10);
    sctx.fillStyle = GB.darkest;
    sctx.strokeStyle = GB.darkest;
    sctx.lineWidth = 1;
    sctx.strokeRect(x + w/2 + 2, y + 4, 14, 10);
    // base
    sctx.fillStyle = GB.dark;
    sctx.fillRect(x, y + h - 6, w, 6);
  }

  function drawDecor(x,y,w,h,o,inW, world) {
    // Mini tesseract projection
    var cx = x + w/2;
    var cy = y + h/2;
    var size = Math.min(w,h) * 0.35;
    drawMiniTesseract(sctx, cx, cy, size, num(world.rotXW,0) + state.time*20, num(world.rotZW,0) + state.time*15, inW ? 1 : 0.4);
  }

  function drawPlayer(p, world, cam, ox, oy) {
    var x = ox + (p.x - cam.x);
    var y = oy + (p.y - cam.y);
    var w = p.width, h = p.height;
    var blink = p.alive ? 1 : (Math.floor(state.time*10)%2);
    if (!blink) return;

    sctx.save();
    // body
    sctx.fillStyle = GB.darkest;
    sctx.fillRect(x+4, y, w-8, h); // head/body
    sctx.fillRect(x+2, y+6, w-4, h-10); // wider
    sctx.fillRect(x, y+10, w, h-16); // arms area
    // face screen (Game Boy-ish character)
    sctx.fillStyle = GB.lightest;
    sctx.fillRect(x+6, y+4, w-12, 8);
    // eyes
    sctx.fillStyle = GB.darkest;
    var eyeX = p.facing >= 0 ? 2 : 0;
    sctx.fillRect(x+8+eyeX, y+6, 2, 2);
    sctx.fillRect(x+13+eyeX, y+6, 2, 2);
    // legs
    sctx.fillStyle = GB.darkest;
    var legOff = (Math.abs(p.vx) > 10 && p.onGround) ? (Math.floor(state.time*10)%2)*2 : 0;
    sctx.fillRect(x+5-legOff, y+h-6, 4, 6);
    sctx.fillRect(x+w-9+legOff, y+h-6, 4, 6);
    // cap
    sctx.fillStyle = GB.dark;
    sctx.fillRect(x+4, y-2, w-8, 4);
    sctx.fillRect(x+6, y-4, w-10, 2);

    sctx.restore();
  }
  function findObjById(list, id) {
    for (var i=0;i<list.length;i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ------------------------------------------------------------
  // Tesseract / 4D viz
  // ------------------------------------------------------------
  var TESS = M.createTesseract(1);

  function drawMiniTesseract(ctx, cx, cy, size, rotXWdeg, rotZWdeg, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    var pts = [];
    for (var i=0;i<TESS.vertices.length;i++) {
      var p = TESS.vertices[i];
      var r = M.rotate4D(p, rotXWdeg, rotZWdeg, 0);
      var pr = M.project4D(r, { d4: 3.0, d3: 3.5, scale: size * 22, cx: cx, cy: cy });
      pts.push(pr);
    }
    // draw edges
    for (var e=0;e<TESS.edges.length;e++) {
      var a = pts[TESS.edges[e][0]];
      var b = pts[TESS.edges[e][1]];
      var depth = (a.w + b.w) / 2;
      var shade = depth > 0 ? GB.darkest : GB.dark;
      ctx.strokeStyle = shade;
      ctx.lineWidth = depth > 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // vertices
    for (var v=0;v<pts.length;v++) {
      var pv = pts[v];
      ctx.fillStyle = pv.w > 0 ? GB.darkest : GB.dark;
      ctx.fillRect(pv.x-1.5, pv.y-1.5, 3, 3);
    }
    ctx.restore();
  }

  function drawTesseract() {
    var W = tess.width, H = tess.height;
    clear(tctx, W, H, GB.lightest);
    var world = getWorld();
    // frame
    tctx.strokeStyle = GB.dark;
    tctx.lineWidth = 2;
    tctx.strokeRect(4,4,W-8,H-8);

    drawMiniTesseract(tctx, W/2, H/2 + 8, 2.2, num(world.rotXW,0), num(world.rotZW,0), 1);

    // labels
    tctx.fillStyle = GB.darkest;
    tctx.font = 'bold 12px monospace';
    tctx.fillText('4D CUBE', 10, 18);
    tctx.font = '11px monospace';
    tctx.fillText('XW:' + Math.round(num(world.rotXW,0)) + '°', 10, H-10);
    tctx.fillText('ZW:' + Math.round(num(world.rotZW,0)) + '°', 110, H-10);

    $('rotXWVal').textContent = Math.round(num(world.rotXW,0));
    $('rotZWVal').textContent = Math.round(num(world.rotZW,0));
  }

  function drawSliceView() {
    var W = sliceCv.width, H = sliceCv.height;
    clear(slctx, W, H, GB.lightest);
    var world = getWorld();
    var objs = getObjects();
    var player = getPlayer();
    var sliceW = num(world.wSlice,0);
    var range = Math.max(1.2, num(world.wRange,2));
    var padL = 90, padR = 20, padT = 24, padB = 24;
    var innerW = W - padL - padR;
    var innerH = H - padT - padB;

    function wToX(wv) {
      var t = (wv + range) / (range*2);
      return padL + t * innerW;
    }
    function yFor(i) { return padT + 14 + i * 16; }

    // axis
    slctx.strokeStyle = GB.dark;
    slctx.lineWidth = 1;
    slctx.beginPath();
    slctx.moveTo(padL, padT);
    slctx.lineTo(padL, H-padB);
    slctx.lineTo(W-padR, H-padB);
    slctx.stroke();
    slctx.fillStyle = GB.darkest;
    slctx.font = '10px monospace';
    slctx.fillText('W-', padL-2, H-8);
    slctx.fillText('W+', W-padR-16, H-8);
    slctx.fillText('0', wToX(0)-3, H-8);

    // zero line
    slctx.strokeStyle = GB.dark;
    slctx.globalAlpha = 0.25;
    slctx.beginPath();
    slctx.moveTo(wToX(0), padT);
    slctx.lineTo(wToX(0), H-padB);
    slctx.stroke();
    slctx.globalAlpha = 1;

    // slice line
    var sx = wToX(sliceW);
    slctx.strokeStyle = GB.darkest;
    slctx.lineWidth = 2;
    slctx.beginPath();
    slctx.moveTo(sx, padT);
    slctx.lineTo(sx, H-padB);
    slctx.stroke();
    slctx.fillStyle = GB.darkest;
    slctx.font = 'bold 10px monospace';
    slctx.fillText('SLICE', clamp(sx-18, padL, W-50), padT-6);

    // player marker
    var py = padT + 6;
    slctx.fillStyle = GB.darkest;
    slctx.fillRect(sx-4, py-4, 8, 8);
    slctx.font = '10px monospace';
    slctx.fillText('PLAYER', 8, py+4);

    // objects
    var maxRows = Math.floor((innerH - 20) / 16);
    for (var i=0;i<objs.length && i<maxRows;i++) {
      var o = objs[i];
      if (o.collected) continue;
      var pos = getActivePos(o, world);
      var ow = num(pos.w,0);
      var half = num(o.wSize,0.5)/2;
      var x1 = wToX(ow - half);
      var x2 = wToX(ow + half);
      var y = yFor(i);
      var inW = wOverlaps(sliceW, num(player.wSize,0.7)/2, ow, half);
      slctx.fillStyle = inW ? GB.dark : GB.light;
      slctx.fillRect(x1, y-5, Math.max(3, x2-x1), 10);
      slctx.strokeStyle = GB.darkest;
      slctx.lineWidth = 1;
      slctx.strokeRect(x1, y-5, Math.max(3, x2-x1), 10);
      slctx.fillStyle = GB.darkest;
      slctx.font = '10px monospace';
      slctx.fillText((o.name||o.type).slice(0,10), 8, y+4);
      if (inW) {
        slctx.fillText('SOLID', W-padR-34, y+4);
      }
    }

    // slice readout
    $('wSliceReadout').textContent = 'slice: ' + fmt(sliceW,2) + ' / wPull: ' + fmt(world.wPull,2);
    updateWLanes(world, objs, player);
  }

  function updateWLanes(world, objs, player) {
    var sliceW = num(world.wSlice,0);
    function countNear(target) {
      var c = 0;
      for (var i=0;i<objs.length;i++) {
        var o = objs[i]; if (o.collected) continue;
        var w = getActiveW(o, world);
        if (Math.abs(w - target) < 0.5) c++;
      }
      return c;
    }
    var max = Math.max(1, objs.length);
    $('laneP1').style.width = Math.min(100, countNear(1)*25) + '%';
    $('lane0').style.width  = Math.min(100, countNear(0)*25) + '%';
    $('laneN1').style.width = Math.min(100, countNear(-1)*25) + '%';
    // highlight active
    $('laneP1').style.background = Math.abs(sliceW-1)<0.35 ? '#0f380f' : '#6a8a32';
    $('lane0').style.background  = Math.abs(sliceW)<0.35 ? '#0f380f' : '#6a8a32';
    $('laneN1').style.background = Math.abs(sliceW+1)<0.35 ? '#0f380f' : '#6a8a32';
  }
  // ------------------------------------------------------------
  // UI: hierarchy, inspector, world, triggers, code, tabs
  // ------------------------------------------------------------
  function renderHierarchy() {
    var list = $('hierarchy');
    var objs = getObjects();
    $('sceneCount').textContent = String(objs.length);
    var html = '';
    // player pseudo-entry
    html += '<div class="h-item ' + (state.selectedId==='__player__'?'selected':'') + '" data-sel="__player__">' +
      '<div class="h-icon player"></div>' +
      '<div class="h-name">Player</div>' +
      '<div class="h-w">W' + fmt(getWorld().wSlice,1) + '</div>' +
    '</div>';
    for (var i=0;i<objs.length;i++) {
      var o = objs[i];
      var sel = state.selectedId === o.id ? 'selected' : '';
      html += '<div class="h-item ' + sel + '" data-sel="' + o.id + '">' +
        '<div class="h-icon ' + escapeHtml(o.type) + '"></div>' +
        '<div class="h-name">' + escapeHtml(o.name || o.type) + '</div>' +
        '<div class="h-w">W' + fmt(num(o.w,0),1) + '</div>' +
      '</div>';
    }
    list.innerHTML = html;
    list.querySelectorAll('[data-sel]').forEach(function(el){
      el.addEventListener('click', function(){ state.selectedId = el.getAttribute('data-sel'); renderHierarchy(); renderInspector(); });
    });
  }

  function renderInspector() {
    var el = $('inspector');
    var id = state.selectedId;
    if (!id) {
      el.innerHTML = '<div class="inspector-empty">Select an object to edit its properties.</div>';
      $('inspectorId').textContent = 'none';
      return;
    }
    if (id === '__player__') {
      var p = project.player;
      $('inspectorId').textContent = 'player';
      el.innerHTML =
        section('PLAYER', grid([
          prop('Name', '<input class="input" value="Player" disabled />', true),
          prop('X', numInput('p_x', p.x)),
          prop('Y', numInput('p_y', p.y)),
          prop('Z', numInput('p_z', p.z, 0.1)),
          prop('W', numInput('p_w', p.w, 0.1)),
          prop('Width', numInput('p_width', p.width,1)),
          prop('Height', numInput('p_height', p.height,1)),
          prop('W Size', numInput('p_wSize', p.wSize,0.1))
        ])) +
        '<div class="small muted">Player uses the world W slice for collision. W size is the player\'s 4D thickness.</div>';
      bindInspectorPlayer();
      return;
    }
    var o = findObjById(getObjects(), id);
    if (!o) { el.innerHTML = '<div class="inspector-empty">Object not found.</div>'; $('inspectorId').textContent='?'; return; }
    $('inspectorId').textContent = o.type;

    var typeOpts = ['platform','mover','coin','hazard','goal','decor'].map(function(t){
      return '<option value="'+t+'"'+(o.type===t?' selected':'')+'>'+t+'</option>';
    }).join('');

    var html = section('OBJECT', grid([
      prop('Name', '<input class="input" id="o_name" value="'+escapeHtml(o.name||'')+'" />', true),
      prop('Type', '<select class="input" id="o_type">'+typeOpts+'</select>'),
      prop('X', numInput('o_x', o.x)),
      prop('Y', numInput('o_y', o.y)),
      prop('Z', numInput('o_z', o.z, 0.1)),
      prop('W', numInput('o_w', o.w, 0.1)),
      prop('Width', numInput('o_width', o.width,1)),
      prop('Height', numInput('o_height', o.height,1)),
      prop('W Size', numInput('o_wSize', o.wSize,0.1)),
      prop('Solid', '<select class="input" id="o_solid"><option value="true"'+(o.solid?' selected':'')+'>true</option><option value="false"'+(!o.solid?' selected':'')+'>false</option></select>')
    ]));

    if (o.type === 'mover') {
      var mv = o.move || {axis:'w',from:-1,to:1,speed:0.8,phase:0};
      html += section('MOVER (4D)', grid([
        prop('Axis', '<select class="input" id="m_axis"><option value="w"'+(mv.axis==='w'?' selected':'')+'>W (4D)</option><option value="x"'+(mv.axis==='x'?' selected':'')+'>X</option><option value="y"'+(mv.axis==='y'?' selected':'')+'>Y</option><option value="z"'+(mv.axis==='z'?' selected':'')+'>Z</option></select>'),
        prop('From', numInput('m_from', mv.from,0.1)),
        prop('To', numInput('m_to', mv.to,0.1)),
        prop('Speed', numInput('m_speed', mv.speed,0.1)),
        prop('Phase', numInput('m_phase', mv.phase,0.1))
      ])) + '<div class="small muted">Mover animates along an axis. Use W axis to create real 4D moving platforms.</div>';
    }

    html += '<div class="inspector-actions">' +
      '<button class="btn btn-small" id="btnDup">DUPLICATE</button>' +
      '<button class="btn btn-small btn-danger" id="btnDel">DELETE</button>' +
    '</div>';

    el.innerHTML = html;
    bindInspectorObject(o);
  }

  function section(title, content) {
    return '<div class="inspector-section"><div class="inspector-section-title">'+title+'</div>'+content+'</div>';
  }
  function grid(items) { return '<div class="inspector-grid">'+items.join('')+'</div>'; }
  function prop(label, input, full) { return '<label class="prop'+(full?' full':'')+'"><span>'+label+'</span>'+input+'</label>'; }
  function numInput(id, val, step) { return '<input class="input" id="'+id+'" type="number" step="'+(step||1)+'" value="'+val+'" />'; }

  function bindInspectorPlayer() {
    var p = project.player;
    bindNum('p_x', function(v){ p.x=v; });
    bindNum('p_y', function(v){ p.y=v; });
    bindNum('p_z', function(v){ p.z=v; });
    bindNum('p_w', function(v){ p.w=v; });
    bindNum('p_width', function(v){ p.width=Math.max(8,v); });
    bindNum('p_height', function(v){ p.height=Math.max(8,v); });
    bindNum('p_wSize', function(v){ p.wSize=Math.max(0.1,v); });
  }
  function bindInspectorObject(o) {
    bindStr('o_name', function(v){ o.name=v; renderHierarchy(); });
    bindStr('o_type', function(v){ o.type=v; o.solid=(v==='platform'||v==='mover'); o.color=TYPE_COLORS[v]||GB.dark; renderHierarchy(); renderInspector(); });
    bindNum('o_x', function(v){ o.x=v; });
    bindNum('o_y', function(v){ o.y=v; });
    bindNum('o_z', function(v){ o.z=v; });
    bindNum('o_w', function(v){ o.w=v; renderHierarchy(); });
    bindNum('o_width', function(v){ o.width=Math.max(4,v); });
    bindNum('o_height', function(v){ o.height=Math.max(4,v); });
    bindNum('o_wSize', function(v){ o.wSize=Math.max(0.1,v); });
    bindStr('o_solid', function(v){ o.solid = (v === 'true'); });

    if (o.type === 'mover') {
      if (!o.move) o.move = {axis:'w',from:-1,to:1,speed:0.8,phase:0};
      bindStr('m_axis', function(v){ o.move.axis=v; });
      bindNum('m_from', function(v){ o.move.from=v; });
      bindNum('m_to', function(v){ o.move.to=v; });
      bindNum('m_speed', function(v){ o.move.speed=v; });
      bindNum('m_phase', function(v){ o.move.phase=v; });
    }

    var dup = $('btnDup'); if (dup) dup.addEventListener('click', duplicateSelected);
    var del = $('btnDel'); if (del) del.addEventListener('click', deleteSelected);
  }

  function bindNum(id, fn) { var el=$(id); if(!el) return; el.addEventListener('input', function(){ fn(Number(el.value)); saveToStorage(); }); }
  function bindStr(id, fn) { var el=$(id); if(!el) return; el.addEventListener('input', function(){ fn(el.value); saveToStorage(); }); el.addEventListener('change', function(){ fn(el.value); saveToStorage(); }); }
  function syncWorldUI() {
    var w = getWorld();
    $('setGravity').value = num(w.gravity,1500);
    $('setSpeed').value = num(w.moveSpeed,220);
    $('setJump').value = num(w.jumpVelocity,620);
    $('setWRange').value = num(w.wRange,2);
    $('setWSlice').value = fmt(num(w.wSlice,0),2);
    $('setRotXW').value = Math.round(num(w.rotXW,0));
    $('setRotZW').value = Math.round(num(w.rotZW,0));
    $('setWPull').value = num(w.wPull,0.65);
  }

  function bindWorldUI() {
    bindNum('setGravity', function(v){ project.world.gravity=v; });
    bindNum('setSpeed', function(v){ project.world.moveSpeed=v; });
    bindNum('setJump', function(v){ project.world.jumpVelocity=v; });
    bindNum('setWRange', function(v){ project.world.wRange=Math.max(0.5,v); });
    bindNum('setWSlice', function(v){ project.world.wSlice=v; });
    bindNum('setRotXW', function(v){ project.world.rotXW=v; });
    bindNum('setRotZW', function(v){ project.world.rotZW=v; });
    bindNum('setWPull', function(v){ project.world.wPull=clamp(v,0,1); });
  }

  function syncProjectFromUI() {
    project.name = $('projectName').value || project.name;
    project.code.language = $('codeLang').value;
    project.code.source = $('codeEditor').value;
    // world is already bound live
  }

  function syncAllUI() {
    $('projectName').value = project.name || '';
    $('codeLang').value = project.code.language || 'javascript';
    $('codeEditor').value = project.code.source || Templates.javascript;
    $('chkHitboxes').checked = !!state.showHitboxes;
    $('chkGrid').checked = !!state.showGrid;
    $('chkGhosts').checked = !!state.showGhosts;
    syncWorldUI();
    renderHierarchy();
    renderInspector();
    renderTriggers();
    refreshJsonPreview();
    updatePlayButtons();
  }
  // ------------------------------------------------------------
  // Triggers UI
  // ------------------------------------------------------------
  function renderTriggers() {
    var el = $('triggersList');
    var list = project.triggers || [];
    if (!list.length) {
      el.innerHTML = '<div class="muted small">No triggers yet. Add one above (Geometry-Dash-style logic).</div>';
      return;
    }
    el.innerHTML = list.map(function(t){
      return '<div class="trigger-item '+(t.enabled?'':'disabled')+'">' +
        '<div class="trigger-text"><b>WHEN</b> ' + escapeHtml(t.when) + (t.value? ' <b>=</b> '+escapeHtml(String(t.value)):'') +
        ' &nbsp; <b>THEN</b> ' + escapeHtml(t.then) + (t.arg? ' <b>→</b> '+escapeHtml(String(t.arg)):'') + '</div>' +
        '<div class="trigger-actions">' +
          '<button class="btn btn-small" data-tog="'+t.id+'">'+(t.enabled?'ON':'OFF')+'</button>' +
          '<button class="btn btn-small btn-danger" data-deltrig="'+t.id+'">X</button>' +
        '</div>' +
      '</div>';
    }).join('');
    el.querySelectorAll('[data-tog]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-tog');
        for (var i=0;i<list.length;i++) if(list[i].id===id) list[i].enabled=!list[i].enabled;
        renderTriggers(); saveToStorage();
      });
    });
    el.querySelectorAll('[data-deltrig]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-deltrig');
        project.triggers = list.filter(function(t){ return t.id!==id; });
        renderTriggers(); saveToStorage();
      });
    });
  }

  function addTrigger() {
    var t = {
      id: uid(),
      enabled: true,
      when: $('trigWhen').value,
      value: $('trigValue').value,
      then: $('trigThen').value,
      arg: $('trigArg').value
    };
    project.triggers.push(t);
    renderTriggers();
    saveToStorage();
    log('Trigger added: ' + t.when + ' -> ' + t.then, 'sys');
  }

  // ------------------------------------------------------------
  // Tabs / view
  // ------------------------------------------------------------
  function setupTabs() {
    document.querySelectorAll('[data-tab]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var tab = btn.getAttribute('data-tab');
        document.querySelectorAll('[data-tab]').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-tab')===tab); });
        document.querySelectorAll('.tab-pane').forEach(function(p){ p.classList.toggle('active', p.id === 'tab-' + tab); });
        if (tab === 'cartridge') refreshJsonPreview();
      });
    });

    document.querySelectorAll('[data-view]').forEach(function(btn){
      btn.addEventListener('click', function(){
        state.view = btn.getAttribute('data-view');
        document.querySelectorAll('[data-view]').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-view')===state.view); });
      });
    });
  }

  function refreshJsonPreview() {
    syncProjectFromUI();
    $('jsonPreview').value = JSON.stringify(project, null, 2);
  }

  // ------------------------------------------------------------
  // Mouse / scene interaction
  // ------------------------------------------------------------
  function setupCanvasInput() {
    screen.addEventListener('mousedown', function(e){
      var rect = screen.getBoundingClientRect();
      var scaleX = screen.width / rect.width;
      var scaleY = screen.height / rect.height;
      var mx = (e.clientX - rect.left) * scaleX;
      var my = (e.clientY - rect.top) * scaleY;
      handlePointerDown(mx, my);
    });
    window.addEventListener('mousemove', function(e){
      if (!state.mouse.down) return;
      var rect = screen.getBoundingClientRect();
      var scaleX = screen.width / rect.width;
      var scaleY = screen.height / rect.height;
      var mx = (e.clientX - rect.left) * scaleX;
      var my = (e.clientY - rect.top) * scaleY;
      handlePointerMove(mx, my);
    });
    window.addEventListener('mouseup', function(){ state.mouse.down=false; state.mouse.dragging=false; state.mouse.dragId=null; });
  }

  function handlePointerDown(mx, my) {
    state.mouse.down = true;
    var ds = getDrawState();
    var cam = ds.camera;
    var view = state.view;
    var ox = 0, oy = 0, vw = screen.width, vh = screen.height;
    if (view === 'split') { vw = screen.width/2; if (mx > vw) return; } // only left side for picking
    var wx = mx - ox + cam.x;
    var wy = my - oy + cam.y;

    // hit test top-down
    var objs = ds.objects;
    var hit = null;
    for (var i = objs.length - 1; i >= 0; i--) {
      var o = objs[i]; if (o.collected) continue;
      var pos = getActivePos(o, ds.world);
      if (wx >= pos.x && wx <= pos.x + o.width && wy >= pos.y && wy <= pos.y + o.height) { hit = o; break; }
    }
    // player hit
    var p = ds.player;
    if (!hit && wx >= p.x && wx <= p.x + p.width && wy >= p.y && wy <= p.y + p.height) {
      state.selectedId = '__player__';
      state.mouse.dragging = true;
      state.mouse.dragId = '__player__';
      state.mouse.dragOffX = wx - p.x;
      state.mouse.dragOffY = wy - p.y;
      renderHierarchy(); renderInspector();
      return;
    }

    if (hit) {
      state.selectedId = hit.id;
      state.mouse.dragging = true;
      state.mouse.dragId = hit.id;
      state.mouse.dragOffX = wx - posOf(hit, ds.world).x;
      state.mouse.dragOffY = wy - posOf(hit, ds.world).y;
      renderHierarchy(); renderInspector();
    } else {
      state.selectedId = null;
      state.mouse.dragging = false;
      renderHierarchy(); renderInspector();
    }
  }

  function posOf(o, world) { return getActivePos(o, world); }

  function handlePointerMove(mx, my) {
    if (!state.mouse.dragging || !state.mouse.dragId) return;
    if (state.mode === 'play') return; // don't drag during play
    var ds = getDrawState();
    var cam = ds.camera;
    var wx = mx + cam.x;
    var wy = my + cam.y;
    if (state.mouse.dragId === '__player__') {
      project.player.x = Math.round((wx - state.mouse.dragOffX) / 4) * 4;
      project.player.y = Math.round((wy - state.mouse.dragOffY) / 4) * 4;
      renderInspector();
      saveToStorage();
      return;
    }
    var o = findObjById(project.objects, state.mouse.dragId);
    if (!o) return;
    o.x = Math.round((wx - state.mouse.dragOffX) / 4) * 4;
    o.y = Math.round((wy - state.mouse.dragOffY) / 4) * 4;
    if (state.selectedId === o.id) {
      // lightweight inspector update
      var ox=$('o_x'), oy=$('o_y'); if(ox) ox.value=o.x; if(oy) oy.value=o.y;
    }
    saveToStorage();
  }
  // ------------------------------------------------------------
  // Wiring
  // ------------------------------------------------------------
  function bindUI() {
    on($('btnNew'), 'click', newProject);
    on($('btnSave'), 'click', exportCartridge);
    on($('btnLoad'), 'click', function(){ $('fileInput').click(); });
    on($('fileInput'), 'change', function(e){ if (e.target.files[0]) importCartridge(e.target.files[0]); e.target.value=''; });

    on($('btnAdd'), 'click', function(){ addObject($('addType').value); });
    on($('btnPlay'), 'click', function(){ if (state.mode==='edit') startRuntime(); else if(state.mode==='paused'){ state.mode='play'; updatePlayButtons(); setStatus('PLAYING.'); } });
    on($('btnPause'), 'click', pauseRuntime);
    on($('btnStop'), 'click', stopRuntime);
    on($('btnReset'), 'click', resetRuntime);
    on($('btnStep'), 'click', stepRuntime);

    // START button on Game Boy
    on($('btnStart'), 'click', function(){
      if (state.mode === 'edit') startRuntime();
      else if (state.mode === 'play') pauseRuntime();
      else if (state.mode === 'paused') { state.mode='play'; updatePlayButtons(); setStatus('PLAYING.'); }
    });
    // SELECT rotates 4D quickly
    on($('btnSelect'), 'click', function(){ getWorld().rotXW = num(getWorld().rotXW,0) + 45; syncWorldUI(); log('Rotated XW +45°', 'sys'); });

    on($('chkHitboxes'), 'change', function(){ state.showHitboxes = $('chkHitboxes').checked; });
    on($('chkGrid'), 'change', function(){ state.showGrid = $('chkGrid').checked; });
    on($('chkGhosts'), 'change', function(){ state.showGhosts = $('chkGhosts').checked; });

    on($('projectName'), 'input', function(){ project.name = $('projectName').value; saveToStorage(); });

    // Code
    on($('btnApplyCode'), 'click', function(){
      syncProjectFromUI();
      compileScript();
      saveToStorage();
      if (state.script.ok) setStatus('Script compiled.');
      else if (project.code.language !== 'javascript') setStatus('Template saved (non-JS mode).');
      else setStatus('Script error. See console.');
    });
    on($('btnResetCode'), 'click', function(){
      var lang = $('codeLang').value;
      $('codeEditor').value = Templates[lang] || Templates.javascript;
      project.code.source = $('codeEditor').value;
      project.code.language = lang;
      saveToStorage();
      log('Code template reset for ' + lang, 'sys');
    });
    on($('codeLang'), 'change', function(){
      var lang = $('codeLang').value;
      project.code.language = lang;
      // If switching to a template language and current code is the old template, swap it
      if (Templates[lang] && (!$('codeEditor').value.trim() || confirm('Replace editor with ' + lang + ' template? (Cancel keeps current text)'))) {
        $('codeEditor').value = Templates[lang];
        project.code.source = $('codeEditor').value;
      }
      saveToStorage();
      log('Language mode: ' + lang, 'sys');
    });
    on($('codeEditor'), 'input', function(){ project.code.source = $('codeEditor').value; });

    // Triggers
    on($('btnAddTrigger'), 'click', addTrigger);

    // Console
    on($('btnClearConsole'), 'click', clearLogs);

    // Cartridge JSON
    on($('btnRefreshJson'), 'click', refreshJsonPreview);
    on($('btnCopyJson'), 'click', function(){
      refreshJsonPreview();
      $('jsonPreview').select();
      document.execCommand('copy');
      log('JSON copied to clipboard.', 'ok');
    });

    bindWorldUI();
    setupTabs();
    setupCanvasInput();
  }
  // ------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    if (state.mode === 'play') {
      tick(dt);
    } else {
      // idle animation time for decor
      state.time += dt;
      // allow live W slider to affect player visual in edit mode
      syncWorldUIReadback();
    }

    // pulse power LED when playing
    updatePlayButtons();
    draw();
  }

  function syncWorldUIReadback() {
    // keep display values in sync when script/triggers modify world
    // but don't fight the user while typing: only update readouts
    $('wSliceReadout').textContent = 'slice: ' + fmt(getWorld().wSlice,2) + ' / wPull: ' + fmt(getWorld().wPull,2);
  }

  // ------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------
  function boot() {
    normalizeProject(project);
    bindUI();
    setupInput();
    syncAllUI();
    compileScript();
    renderConsole();
    log('4D-BOY STUDIO ready.', 'sys');
    log('Demo cartridge: HYPER 4D RUN. Press PLAY.', 'sys');
    log('4D tip: rotate XW (Q/E) or shift W (R/F) to align platforms.', 'sys');
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
