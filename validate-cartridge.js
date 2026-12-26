#!/usr/bin/env node
/**
 * Validate a 4D-BOY cartridge (.gb4d.json) — format v2 (modular engine)
 * Usage: node validate-cartridge.js path/to/cartridge.gb4d.json
 */
const fs = require('fs');
const path = process.argv[2];
if (!path) {
  console.error('Usage: node validate-cartridge.js <cartridge.gb4d.json>');
  process.exit(2);
}
try {
  const raw = fs.readFileSync(path, 'utf8');
  const data = JSON.parse(raw);
  const errors = [];
  const warnings = [];
  if (!data || typeof data !== 'object') errors.push('Cartridge is not an object');
  if (data.format !== '4d-boy-cartridge') errors.push('format must be "4d-boy-cartridge"');
  if (!data.name) errors.push('name is required');
  if (!data.world) errors.push('world is required');
  if (!data.player) errors.push('player is required');
  if (!Array.isArray(data.objects)) errors.push('objects must be an array');
  if (!Array.isArray(data.triggers)) errors.push('triggers must be an array');
  if (!data.code || typeof data.code.source !== 'string') errors.push('code.source is required');
  if (data.dimension && !['2d', '2.5d', '3d', '4d'].includes(data.dimension)) {
    errors.push('dimension must be one of 2d/2.5d/3d/4d');
  }
  if (data.version !== 2) warnings.push('version is ' + data.version + ' (engine expects 2; v1 cartridges still load)');

  const types = new Set(['platform', 'mover', 'coin', 'hazard', 'goal', 'decor', 'cpu', 'bot', 'portal']);
  (data.objects || []).forEach((o, i) => {
    const at = `objects[${i}]`;
    if (!o.id) errors.push(`${at}: missing id`);
    if (!types.has(o.type)) errors.push(`${at}: invalid type "${o.type}"`);
    ['x', 'y', 'z', 'w', 'width', 'height', 'wSize'].forEach(k => {
      if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) errors.push(`${at}: "${k}" must be a number`);
    });
    if (o.type === 'cpu' && !o.ai) warnings.push(`${at}: cpu enemy without ai config (defaults apply)`);
    if (o.type === 'portal' && !o.portal) warnings.push(`${at}: portal without portal config (defaults apply)`);
  });

  const whens = new Set(['onStart','onCoin','onCoinCount','onHitHazard','onDeath','onReachX','onReachY','onWSlice','onZDepth','onTimer','onInterval','onWin','onLose','onDimension','onModule','onBotWin','onBotDeath','onCPUContact','onPortal','onNearObject','onScore']);
  const thens = new Set(['rotateXW','rotateZW','setW','shiftW','setZ','spawn','spawnBot','destroyType','destroyNamed','message','setGravity','setSpeed','setJump','teleport','setDimension','toggleModule','enableModule','disableModule','cameraShake','colorAll','addScore','playSfx','playMusic','stopMusic','setBpm','win','lose']);
  (data.triggers || []).forEach((t, i) => {
    const at = `triggers[${i}]`;
    if (!t.id) errors.push(`${at}: missing id`);
    if (!whens.has(t.when)) errors.push(`${at}: unknown WHEN "${t.when}"`);
    if (!thens.has(t.then)) errors.push(`${at}: unknown THEN "${t.then}"`);
  });

  if (data.audio) {
    if (typeof data.audio !== 'object') errors.push('audio must be an object');
    if (data.audio.bpm && (data.audio.bpm < 40 || data.audio.bpm > 240)) errors.push('audio.bpm out of range 40-240');
    if (data.audio.channels && !Array.isArray(data.audio.channels)) errors.push('audio.channels must be an array');
    if (data.audio.sfxLibrary && typeof data.audio.sfxLibrary !== 'object') errors.push('audio.sfxLibrary must be an object');
  }

  if (errors.length) {
    console.error('INVALID cartridge:\n- ' + errors.join('\n- '));
    if (warnings.length) console.error('Warnings:\n- ' + warnings.join('\n- '));
    process.exit(1);
  }
  console.log('OK: valid 4D-BOY cartridge' + (warnings.length ? ' (with warnings)' : ''));
  console.log('  name: ' + data.name);
  console.log('  dimension: ' + (data.dimension || '4d'));
  console.log('  objects: ' + (data.objects || []).length);
  console.log('  triggers: ' + (data.triggers || []).length);
  console.log('  code: ' + (data.code.language || 'javascript') + ' (' + data.code.source.length + ' chars)');
  if (data.audio) {
    console.log('  sfx: ' + Object.keys(data.audio.sfxLibrary || {}).length + ' effects, music ' + (data.audio.steps || 32) + ' steps @ ' + (data.audio.bpm || 130) + ' bpm');
  }
  if (warnings.length) console.log('Warnings:\n- ' + warnings.join('\n- '));
} catch (e) {
  console.error('ERROR: ' + e.message);
  process.exit(1);
}
