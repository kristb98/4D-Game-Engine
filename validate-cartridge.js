#!/usr/bin/env node
/**
 * Validate a 4D-BOY cartridge (.gb4d.json)
 * Usage: node tools/validate-cartridge.js path/to/cartridge.gb4d.json
 */
const fs = require('fs');
const path = process.argv[2];
if (!path) {
  console.error('Usage: node tools/validate-cartridge.js <cartridge.gb4d.json>');
  process.exit(2);
}
try {
  const raw = fs.readFileSync(path, 'utf8');
  const data = JSON.parse(raw);
  const errors = [];
  if (!data || typeof data !== 'object') errors.push('Cartridge is not an object');
  if (data.format !== '4d-boy-cartridge') errors.push('format must be "4d-boy-cartridge"');
  if (!data.name) errors.push('name is required');
  if (!data.world) errors.push('world is required');
  if (!data.player) errors.push('player is required');
  if (!Array.isArray(data.objects)) errors.push('objects must be an array');
  if (!Array.isArray(data.triggers)) errors.push('triggers must be an array');
  if (!data.code || typeof data.code.source !== 'string') errors.push('code.source is required');

  const types = new Set(['platform','mover','coin','hazard','goal','decor']);
  (data.objects || []).forEach((o, i) => {
    if (!o.id) errors.push(objects[] missing id);
    if (!types.has(o.type)) errors.push(objects[] invalid type: );
    ['x','y','z','w','width','height','wSize'].forEach(k => {
      if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) errors.push(objects[]  must be a number);
    });
  });

  if (errors.length) {
    console.error('INVALID cartridge:\n- ' + errors.join('\n- '));
    process.exit(1);
  }
  console.log('OK: valid 4D-BOY cartridge');
  console.log(  name: );
  console.log(  objects: );
  console.log(  triggers: );
  console.log(  code:  ( chars));
} catch (e) {
  console.error('ERROR: ' + e.message);
  process.exit(1);
}
