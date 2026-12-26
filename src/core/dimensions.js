/* 4D-BOY STUDIO — DIMENSIONS module (core).
 * Lets a cartridge select how many spatial dimensions the game uses:
 *
 *   2D   — pure side-scroller. Z and W ignored entirely. Flat rendering.
 *   2.5D — Z gives parallax depth (visual only). W ignored.
 *   3D   — Z matters: objects collide only when their Z-range overlaps the
 *          player's depth, and rendering uses perspective scaling.
 *          R/F walks the player in depth.
 *   4D   — full 4D: Z + W. W-slice collision, XW/ZW rotation, W pull,
 *          4D ghosts, tesseract viz. R/F shifts the W slice.
 *
 * The current mode gates collision (see axes()), controls and rendering.
 */
(function (global) {
  'use strict';
  var M = global.Math4D;

  var MODES = {
    '2d': {
      label: '2D', dims: 2, axes: [],
      wControls: false, zControls: false,
      ghosts: false, parallax: false, perspective: false,
      description: 'Flat platformer. X/Y only.'
    },
    '2.5d': {
      label: '2.5D', dims: 2.5, axes: [],
      wControls: false, zControls: true,
      ghosts: false, parallax: true, perspective: false,
      description: 'X/Y gameplay + Z parallax depth (visual).'
    },
    '3d': {
      label: '3D', dims: 3, axes: ['z'],
      wControls: false, zControls: true,
      ghosts: false, parallax: true, perspective: true,
      description: 'Z is physical: depth overlap gates collision.'
    },
    '4d': {
      label: '4D', dims: 4, axes: ['z', 'w'],
      wControls: true, zControls: true,
      ghosts: true, parallax: true, perspective: true,
      description: 'Full 4D: W-slice collision + XW/ZW rotation.'
    }
  };

  var current = '4d';

  var dimensions = {
    modes: MODES,
    mode: function () { return current; },
    label: function () { return MODES[current].label; },
    config: function () { return MODES[current]; },
    dims: function () { return MODES[current].dims; },

    // Which axes gate collision in the current mode (e.g. ['z','w'] for 4D).
    axes: function () { return MODES[current].axes; },
    usesAxis: function (axis) { return MODES[current].axes.indexOf(axis) >= 0; },
    wControls: function () { return MODES[current].wControls; },
    zControls: function () { return MODES[current].zControls; },
    showGhosts: function () { return MODES[current].ghosts; },
    parallax: function () { return MODES[current].parallax; },
    perspective: function () { return MODES[current].perspective; },

    // -- Collision gate ----------------------------------------------------
    // Returns true when an object and an entity (player/bot/cpu) can interact
    // on every axis the current dimension mode cares about.
    canInteract: function (obj, objPos, entity) {
      var axes = MODES[current].axes;
      for (var i = 0; i < axes.length; i++) {
        var axis = axes[i];
        if (axis === 'z') {
          var oz = Number(objPos.z) || 0;
          var ez = Number(entity.z) || 0;
          var oh = (Number(obj.zSize) || 0.6) / 2;
          var eh = (Number(entity.zSize) || 0.6) / 2;
          if (!M.zOverlap(oz, oh, ez, eh)) return false;
        } else if (axis === 'w') {
          var ow = Number(objPos.w) || 0;
          var ew = Number(entity.w !== undefined ? entity.w : entity.wSlice) || 0;
          var owh = (Number(obj.wSize) || 0.5) / 2;
          var ewh = (Number(entity.wSize) || 0.7) / 2;
          if (!M.wOverlap(ow, owh, ew, ewh)) return false;
        }
      }
      return true;
    },

    // -- Mode switching ----------------------------------------------------
    setMode: function (mode, opts) {
      opts = opts || {};
      if (!MODES[mode]) {
        if (global.FourD && FourD.ctx) FourD.ctx.log('Unknown dimension mode: ' + mode, 'warn');
        return false;
      }
      if (mode === current) return true;
      var from = current;
      current = mode;
      var ctx = global.FourD && FourD.ctx;
      if (ctx) {
        ctx.project.dimension = mode;
        ctx.log('DIMENSION → ' + MODES[mode].label + ' (' + MODES[mode].description + ')', 'sys');
        // Running runtimes adapt immediately.
        if (ctx.state.runtime) {
          var rt = ctx.state.runtime;
          if (!MODES[mode].wControls) rt.world.rotXW = 0, rt.world.rotZW = 0;
        }
        if (ctx.saveToStorage && !opts.noSave) ctx.saveToStorage();
      }
      FourD.events.emit('dimension:change', { from: from, to: mode });
      return true;
    },

    // Direction label for the R/F depth key (changes per mode).
    depthKeyLabel: function () {
      return MODES[current].wControls ? 'W' : 'Z';
    }
  };

  global.FourD = global.FourD || {};
  FourD.dimensions = dimensions;

  // Register as a CORE module (cannot be disabled; toggling it off makes no sense).
  if (FourD.registerModule) {
    FourD.registerModule({
      name: 'dimensions',
      title: 'Dimension Manager',
      category: 'system',
      core: true,
      description: '2D / 2.5D / 3D / 4D mode selection: controls collision axes, controls and rendering.',
      api: {
        dimension: function () { return dimensions.mode(); },
        setDimension: function (mode) { dimensions.setMode(mode); }
      }
    });
  }
})(window);
