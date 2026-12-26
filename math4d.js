/* 4D math helpers for 4D-BOY STUDIO */
(function (global) {
  'use strict';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function degToRad(d) { return d * Math.PI / 180; }

  // Rotate a 4D point in the XW plane
  function rotateXW(p, angleRad) {
    var c = Math.cos(angleRad), s = Math.sin(angleRad);
    return { x: p.x * c - p.w * s, y: p.y, z: p.z, w: p.x * s + p.w * c };
  }
  // Rotate in ZW plane
  function rotateZW(p, angleRad) {
    var c = Math.cos(angleRad), s = Math.sin(angleRad);
    return { x: p.x, y: p.y, z: p.z * c - p.w * s, w: p.z * s + p.w * c };
  }
  // Rotate in YW plane (optional)
  function rotateYW(p, angleRad) {
    var c = Math.cos(angleRad), s = Math.sin(angleRad);
    return { x: p.x, y: p.y * c - p.w * s, z: p.z, w: p.y * s + p.w * c };
  }

  // Project 4D -> 3D -> 2D (perspective)
  function project4D(p, opts) {
    var d4 = opts.d4 || 3.2;
    var d3 = opts.d3 || 3.8;
    var scale = opts.scale || 90;
    var cx = opts.cx || 0;
    var cy = opts.cy || 0;
    // 4D perspective (w)
    var wDenom = d4 - p.w;
    if (Math.abs(wDenom) < 0.001) wDenom = 0.001;
    var k4 = 1 / wDenom;
    var x3 = p.x * k4;
    var y3 = p.y * k4;
    var z3 = (p.z || 0) * k4;
    // 3D perspective (z)
    var zDenom = d3 - z3;
    if (Math.abs(zDenom) < 0.001) zDenom = 0.001;
    var k3 = 1 / zDenom;
    return {
      x: cx + x3 * k3 * scale,
      y: cy + y3 * k3 * scale,
      scale: k3 * k4 * scale,
      w: p.w,
      z: z3
    };
  }

  // Tesseract (4D hypercube) vertices and edges
  function createTesseract(size) {
    size = size || 1;
    var verts = [];
    var coords = [-size, size];
    for (var i = 0; i < coords.length; i++) {
      for (var j = 0; j < coords.length; j++) {
        for (var k = 0; k < coords.length; k++) {
          for (var l = 0; l < coords.length; l++) {
            verts.push({ x: coords[i], y: coords[j], z: coords[k], w: coords[l] });
          }
        }
      }
    }
    var edges = [];
    for (var a = 0; a < verts.length; a++) {
      for (var b = a + 1; b < verts.length; b++) {
        var diff = 0;
        if (verts[a].x !== verts[b].x) diff++;
        if (verts[a].y !== verts[b].y) diff++;
        if (verts[a].z !== verts[b].z) diff++;
        if (verts[a].w !== verts[b].w) diff++;
        if (diff === 1) edges.push([a, b]);
      }
    }
    return { vertices: verts, edges: edges };
  }

  // Rotate point by world rotation settings
  function rotate4D(p, rotXWdeg, rotZWdeg, rotYWdeg) {
    var out = { x: p.x, y: p.y, z: p.z || 0, w: p.w || 0 };
    if (rotXWdeg) out = rotateXW(out, degToRad(rotXWdeg));
    if (rotZWdeg) out = rotateZW(out, degToRad(rotZWdeg));
    if (rotYWdeg) out = rotateYW(out, degToRad(rotYWdeg));
    return out;
  }

  // Compute effective W for an object given world XW rotation and W pull.
  // This makes 4D rotation mechanically meaningful (not just visual):
  // when the world rotates in XW, an object's X position can shift it into/out of the slice.
  function effectiveW(obj, world) {
    var baseW = Number(obj.w) || 0;
    var pull = Number(world.wPull) || 0;
    if (!pull) return baseW;
    // Use object's center X relative to a reference point (player start / world center-ish)
    var refX = 240; // screen middle in world units
    var dx = ((Number(obj.x) || 0) + (Number(obj.w) || 0) * 0 - refX) / 240;
    var angle = degToRad(Number(world.rotXW) || 0);
    // XW rotation mixes x and w: w' = x*sin(a) + w*cos(a)
    // We blend this in as a gameplay "pull" so rotation reveals platforms.
    var rotatedW = dx * Math.sin(angle) + (baseW / Math.max(1, world.wRange || 2)) * Math.cos(angle);
    return lerp(baseW, rotatedW * (world.wRange || 2), clamp(pull, 0, 1));
  }

  function wOverlap(aW, aHalf, bW, bHalf) {
    return Math.abs(aW - bW) <= (aHalf + bHalf);
  }

  global.Math4D = {
    clamp: clamp,
    lerp: lerp,
    degToRad: degToRad,
    rotateXW: rotateXW,
    rotateZW: rotateZW,
    rotateYW: rotateYW,
    rotate4D: rotate4D,
    project4D: project4D,
    createTesseract: createTesseract,
    effectiveW: effectiveW,
    wOverlap: wOverlap
  };
})(window);
