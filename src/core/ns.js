/* 4D-BOY STUDIO — core namespace, event bus and module registry.
 * Everything in the engine is a module registered here.
 * Modules have a lifecycle: init -> start -> update/frame -> stop.
 * A module can be enabled/disabled at runtime (and via triggers / the MODULES panel).
 */
(function (global) {
  'use strict';

  var FourD = global.FourD = global.FourD || {};

  // ------------------------------------------------------------
  // Tiny event bus. Modules and triggers communicate through this.
  // Events emitted by the engine include:
  //   'start' {rt}            'coin' {rt, obj}
  //   'hazard' {rt, obj}      'goal' {rt, obj}
  //   'death' {rt, reason}    'win' {rt, message}
  //   'lose' {rt, reason}     'respawn' {rt}
  //   'cpu:contact' {rt, cpu} 'bot:win' {rt, bot}
  //   'bot:death' {rt, bot}   'dimension:change' {from, to}
  //   'module:toggle' {name, enabled}
  //   'score' {rt, amount, total}
  // ------------------------------------------------------------
  var events = {
    _map: {},
    on: function (name, fn) {
      (this._map[name] = this._map[name] || []).push(fn);
      return fn;
    },
    off: function (name, fn) {
      var l = this._map[name];
      if (!l) return;
      this._map[name] = l.filter(function (f) { return f !== fn; });
    },
    emit: function (name, data) {
      var l = this._map[name];
      if (!l) return;
      for (var i = 0; i < l.length; i++) {
        try { l[i](data || {}); }
        catch (e) { if (FourD.log) FourD.log('event "' + name + '" handler error: ' + e.message, 'error'); }
      }
    }
  };

  // ------------------------------------------------------------
  // Module registry
  // ------------------------------------------------------------
  var registry = {
    _defs: [],          // definitions in registration order
    _byName: {},
    ctx: null,

    register: function (def) {
      if (!def || !def.name) throw new Error('Module needs a name');
      if (this._byName[def.name]) throw new Error('Module already registered: ' + def.name);
      def.instance = {
        name: def.name,
        title: def.title || def.name,
        description: def.description || '',
        category: def.category || 'gameplay',
        core: !!def.core,
        enabled: def.defaultEnabled !== false,
        booted: false
      };
      this._defs.push(def);
      this._byName[def.name] = def;
      return def;
    },

    list: function () { return this._defs.map(function (d) { return d.instance; }); },
    get: function (name) { return this._byName[name] || null; },
    mod: function (name) {
      var d = this._byName[name];
      return d ? d.instance : null;
    },
    def: function (name) { return this._byName[name] || null; },

    isEnabled: function (name) {
      var m = this.mod(name);
      return !!m && m.enabled;
    },

    // Set enabled/disabled. Persists into project.modules and emits events.
    setEnabled: function (name, enabled, silent) {
      var d = this._byName[name];
      if (!d) return false;
      var inst = d.instance;
      if (inst.core) {
        if (this.ctx) this.ctx.log('Module "' + name + '" is core and cannot be disabled.', 'warn');
        return false;
      }
      enabled = !!enabled;
      if (inst.enabled === enabled) return true;
      inst.enabled = enabled;
      try {
        if (enabled) { if (d.start) d.start(this.ctx); }
        else { if (d.stop) d.stop(this.ctx); }
      } catch (e) {
        if (this.ctx) this.ctx.log('Module "' + name + '" ' + (enabled ? 'start' : 'stop') + ' error: ' + e.message, 'error');
      }
      if (this.ctx && this.ctx.project) {
        this.ctx.project.modules = this.ctx.project.modules || {};
        this.ctx.project.modules[name] = enabled;
        if (this.ctx.saveToStorage) this.ctx.saveToStorage();
      }
      if (!silent) events.emit('module:toggle', { name: name, enabled: enabled });
      if (this.ctx) this.ctx.log('Module ' + (enabled ? 'ON' : 'OFF') + ': ' + inst.title, 'sys');
      return true;
    },

    // Boot everything (called once by engine.js after ctx exists)
    initAll: function (ctx) {
      this.ctx = ctx;
      this._defs.forEach(function (d) {
        try { if (d.init) d.init(ctx); d.instance.booted = true; }
        catch (e) { ctx.log('Module "' + d.name + '" init error: ' + e.message, 'error'); }
      });
      // start the ones that should be on
      this._defs.forEach(function (d) {
        var saved = ctx.project && ctx.project.modules && ctx.project.modules[d.name];
        if (saved === false && !d.instance.core) d.instance.enabled = false;
        if (saved === true) d.instance.enabled = true;
        if (d.instance.enabled && d.start) {
          try { d.start(ctx); }
          catch (e) { ctx.log('Module "' + d.name + '" start error: ' + e.message, 'error'); }
        }
      });
    },

    // Per-tick update while a runtime is playing (ordered by registration).
    updateAll: function (rt, dt) {
      this._defs.forEach(function (d) {
        if (!d.instance.enabled || !d.update) return;
        try { d.update(rt, dt); }
        catch (e) { if (this.ctx) this.ctx.log('Module "' + d.name + '" update error: ' + e.message, 'error'); }
      }, this);
    },

    // Per-frame update (rAF) — runs in edit mode too (rendering, playtest sim, ui).
    frameAll: function (dt) {
      this._defs.forEach(function (d) {
        if (!d.instance.enabled || !d.frame) return;
        try { d.frame(dt); }
        catch (e) { if (this.ctx) this.ctx.log('Module "' + d.name + '" frame error: ' + e.message, 'error'); }
      }, this);
    }
  };

  FourD.events = events;
  FourD.registry = registry;
  FourD.registerModule = function (def) { return registry.register(def); };
  FourD.log = null; // set by engine.js once ctx exists
})(window);
