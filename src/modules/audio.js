/* 4D-BOY STUDIO — AUDIO module: SFX maker/editor, chiptune music tracker,
 * MP3/WAV import (URL or local file), song transcription and AI generation.
 *
 * Sub-systems:
 *  - SFX LIBRARY: step-based chiptune effects ({f,d,t,v,s} steps), editable
 *    in the SFX MAKER, assignable to game events (coin/jump/win/lose/hit/ui),
 *    usable from triggers (playSfx by name) and scripts (game.playSfx(name)).
 *  - MUSIC TRACKER: 3 channels (lead/bass/noise), 16-64 steps of 16th notes,
 *    plays in the editor and (optionally) during gameplay.
 *  - IMPORT: fetch MP3/WAV from a URL (needs CORS) or pick a local file,
 *    play it as a music bed, or transcribe it approximately into the tracker.
 *  - AI HELPERS: generate SFX (zap/coin/boom/rise/laser/power/alarm...),
 *    generate music in a style, generate levels (procgen module), and
 *    "recreate a song" from note text (C4 E4 G4:2 - ...) or from audio files.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var ctx = null; // captured in init, used by the module api below

  FourD.registerModule({
    name: 'audio',
    title: 'Audio Studio (SFX + Music)',
    category: 'system',
    description: 'SFX maker/editor, chiptune music tracker, MP3/WAV import, transcription and AI sound generation.',
    defaultEnabled: true,

    init: function (c) {
      ctx = c;
      var A = ctx.audio = {};
      var ac = null;
      var music = { playing: false, step: 0, nextTime: 0, source: null };

      function audioCtx() {
        if (!ctx.registry.isEnabled('audio')) return null;
        try {
          if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
          if (ac.state === 'suspended') ac.resume();
          return ac;
        } catch (e) { return null; }
      }

      // ---------------- notes ----------------
      var CHROMA = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      function noteFreq(name) {
        if (typeof name === 'number') return name;
        var m = /^([A-G])([#b]?)(-?\d)$/.exec(String(name).trim());
        if (!m) return 440;
        var idx = CHROMA.indexOf(m[1]);
        if (m[2] === '#') idx += 1;
        if (m[2] === 'b') idx -= 1;
        var octave = parseInt(m[3], 10);
        var midi = (octave + 1) * 12 + idx; // C4 = 60
        return 440 * Math.pow(2, (midi - 69) / 12);
      }
      function freqToNote(f) {
        if (!f || f < 20 || f > 5000) return null;
        var midi = Math.round(69 + 12 * Math.log2(f / 440));
        return CHROMA[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
      }
      A.noteFreq = noteFreq;
      A.freqToNote = freqToNote;
      A.PALETTE = (function () {
        var list = [];
        for (var oct = 2; oct <= 5; oct++) {
          for (var i = 0; i < 12; i++) list.push(CHROMA[i] + oct);
        }
        return list;
      })();

      // ---------------- default cartridge audio ----------------
      ctx.defaultAudio = function () {
        return {
          musicOn: true,
          bpm: 130,
          steps: 32,
          channels: [
            { name: 'Lead', wave: 'square', vol: 0.10, notes: { 0: 'E4', 2: 'G4', 4: 'A4', 6: 'G4', 8: 'E4', 10: 'D4', 12: 'C4', 14: 'D4', 16: 'E4', 18: 'G4', 20: 'A4', 22: 'B4', 24: 'C5', 26: 'B4', 28: 'A4', 30: 'G4' } },
            { name: 'Bass', wave: 'triangle', vol: 0.16, notes: { 0: 'C3', 4: 'C3', 8: 'A2', 12: 'A2', 16: 'F2', 20: 'F2', 24: 'G2', 28: 'G2' } },
            { name: 'Drums', wave: 'noise', vol: 0.07, notes: { 0: 'X', 4: 'x', 8: 'X', 12: 'x', 16: 'X', 20: 'x', 24: 'X', 26: 'x', 28: 'x', 30: 'x' } }
          ],
          sfxLibrary: {
            coin: { name: 'coin', steps: [{ f: 880, d: 0.06, t: 'square', v: 0.08 }, { f: 1318, d: 0.09, t: 'square', v: 0.08 }] },
            jump: { name: 'jump', steps: [{ f: 330, d: 0.08, t: 'square', v: 0.05, s: 660 }] },
            win: { name: 'win', steps: [{ f: 523, d: 0.12, t: 'square', v: 0.09 }, { f: 659, d: 0.12, t: 'square', v: 0.09 }, { f: 784, d: 0.12, t: 'square', v: 0.09 }, { f: 1047, d: 0.2, t: 'square', v: 0.09 }] },
            lose: { name: 'lose', steps: [{ f: 400, d: 0.12, t: 'sawtooth', v: 0.07 }, { f: 300, d: 0.12, t: 'sawtooth', v: 0.07 }, { f: 200, d: 0.12, t: 'sawtooth', v: 0.07 }, { f: 120, d: 0.2, t: 'sawtooth', v: 0.07 }] },
            hit: { name: 'hit', steps: [{ f: 150, d: 0.15, t: 'sawtooth', v: 0.1, s: 60 }] },
            ui: { name: 'ui', steps: [{ f: 660, d: 0.04, t: 'square', v: 0.04 }] }
          },
          events: { coin: 'coin', jump: 'jump', win: 'win', lose: 'lose', hit: 'hit', ui: 'ui' },
          imports: []
        };
      };

      ctx.ensureAudio = function (p) {
        var d = ctx.defaultAudio();
        if (!p.audio || typeof p.audio !== 'object') p.audio = d;
        var a = p.audio;
        a.musicOn = a.musicOn !== false;
        a.bpm = ctx.clamp(ctx.num(a.bpm, 130), 40, 240);
        a.steps = [16, 32, 64].indexOf(a.steps) >= 0 ? a.steps : 32;
        if (!Array.isArray(a.channels) || !a.channels.length) a.channels = d.channels;
        if (!a.sfxLibrary || typeof a.sfxLibrary !== 'object') a.sfxLibrary = d.sfxLibrary;
        if (!a.events || typeof a.events !== 'object') a.events = d.events;
        if (!Array.isArray(a.imports)) a.imports = [];
        return a;
      };

      // ---------------- SFX playback ----------------
      // A step: { f: Hz or note name, d: seconds, t: wave, v: 0..1, s: slide-to Hz }
      A.playSteps = function (steps, when) {
        var a = audioCtx();
        if (!a || !steps || !steps.length) return;
        if (ctx.state.playtesting) return; // headless tests stay silent
        var t = (when || a.currentTime) + 0.01;
        steps.forEach(function (st) {
          var f0 = noteFreq(st.f);
          var f1 = st.s ? noteFreq(st.s) : null;
          var dur = Math.max(0.01, ctx.num(st.d, 0.08));
          var vol = ctx.clamp(ctx.num(st.v, 0.08), 0, 0.4);
          var osc = a.createOscillator();
          var gain = a.createGain();
          osc.type = (st.t === 'noise') ? 'square' : (st.t || 'square');
          osc.frequency.setValueAtTime(f0, t);
          if (f1 !== null) osc.frequency.linearRampToValueAtTime(f1, t + dur);
          gain.gain.setValueAtTime(vol, t);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(gain).connect(a.destination);
          osc.start(t); osc.stop(t + dur + 0.02);
          t += dur;
        });
        return t;
      };

      A.playNamed = function (name) {
        var lib = ctx.project.audio && ctx.project.audio.sfxLibrary;
        if (lib && lib[name]) return A.playSteps(lib[name].steps);
        ctx.log('SFX "' + name + '" not found in library.', 'warn');
        return null;
      };

      // Game-event sounds: use the assigned library entry (SFX MAKER), fall
      // back to the sfx module's builtins. Silent during play tests.
      A.playEventSfx = function (evName) {
        if (!ctx.registry.isEnabled('audio') || ctx.state.playtesting) return;
        var a = ctx.project.audio;
        var name = a && a.events && a.events[evName];
        if (name && a.sfxLibrary && a.sfxLibrary[name]) { A.playSteps(a.sfxLibrary[name].steps); return; }
        // builtin fallbacks (sfx module)
        var sfx = ctx.sfx;
        if (!sfx) return;
        if (evName === 'coin') sfx.coin();
        else if (evName === 'win') sfx.win();
        else if (evName === 'lose' || evName === 'death') sfx.lose();
        else if (evName === 'hit') sfx.hit();
        else if (evName === 'jump') sfx.beep(330, 0.08, 'square', 0.05);
        else sfx.ui();
      };

      // ---------------- music tracker ----------------
      var noiseBuf = null;
      function noise(a) {
        if (!noiseBuf) {
          noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
          var d = noiseBuf.getChannelData(0);
          for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        var src = a.createBufferSource();
        src.buffer = noiseBuf;
        return src;
      }

      function scheduleNote(ch, noteName, when, stepDur) {
        var a = ac;
        if (ch.wave === 'noise') {
          var accent = noteName === 'X';
          var src = noise(a);
          var g = a.createGain();
          var hp = a.createBiquadFilter();
          hp.type = accent ? 'lowpass' : 'highpass';
          hp.frequency.value = accent ? 200 : 5000;
          var dur = accent ? 0.12 : 0.05;
          var vol = ctx.clamp(ctx.num(ch.vol, 0.07), 0, 0.4) * (accent ? 1.6 : 1);
          g.gain.setValueAtTime(vol, when);
          g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
          src.connect(hp).connect(g).connect(a.destination);
          src.start(when); src.stop(when + dur + 0.02);
          return;
        }
        var f = noteFreq(noteName);
        if (!f) return;
        var osc = a.createOscillator();
        var gain = a.createGain();
        osc.type = ch.wave || 'square';
        osc.frequency.value = f;
        var vol = ctx.clamp(ctx.num(ch.vol, 0.1), 0, 0.4);
        var dur = stepDur * 0.9;
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(vol, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc.connect(gain).connect(a.destination);
        osc.start(when); osc.stop(when + dur + 0.02);
      }

      A.playMusic = function () {
        var a = audioCtx();
        if (!a) return;
        if (ctx.state.playtesting) return;
        var au = ctx.project.audio;
        var hasNotes = au.channels.some(function (ch) { return ch.notes && Object.keys(ch.notes).length; });
        if (!hasNotes) { ctx.log('Tracker is empty — add notes in the AUDIO tab first.', 'warn'); return; }
        music.playing = true;
        music.step = 0;
        music.nextTime = a.currentTime + 0.06;
        ctx.log('Music: playing "' + (au.name || 'tracker song') + '" @ ' + au.bpm + ' BPM.', 'sys');
      };
      A.stopMusic = function () {
        music.playing = false;
      };
      A.musicPlaying = function () { return music.playing; };

      this.frame = function () {
        if (!music.playing || !ctx.registry.isEnabled('audio')) return;
        var a = audioCtx();
        if (!a) return;
        var au = ctx.project.audio;
        var stepDur = 60 / au.bpm / 4;
        while (music.nextTime < a.currentTime + 0.12) {
          au.channels.forEach(function (ch) {
            var n = ch.notes && ch.notes[music.step];
            if (n) scheduleNote(ch, n, music.nextTime, stepDur);
          });
          music.step = (music.step + 1) % au.steps;
          music.nextTime += stepDur;
        }
      };

      // Music follows gameplay: start on play, stop on stop.
      FourD.events.on('start', function (d) {
        if (d.rt !== ctx.state.runtime) return;
        if (ctx.project.audio && ctx.project.audio.musicOn) A.playMusic();
      });
      FourD.events.on('stopgame', function () { A.stopMusic(); });
      // event sounds (replaces hardcoded beeps in the sfx module)
      FourD.events.on('coin', function () { A.playEventSfx('coin'); });
      FourD.events.on('win', function () { A.playEventSfx('win'); });
      FourD.events.on('death', function () { A.playEventSfx('lose'); });
      FourD.events.on('cpu:contact', function () { A.playEventSfx('hit'); });

      // ---------------- imports (URL / file) ----------------
      function decodeArrayBuffer(ab, name) {
        var a = audioCtx();
        if (!a) return;
        return new Promise(function (resolve, reject) {
          a.decodeAudioData(ab, resolve, function () { reject(new Error('Could not decode audio (MP3/WAV expected).')); });
        }).then(function (buf) {
          var item = { id: ctx.uid(), name: name, duration: buf.duration, sampleRate: buf.sampleRate, buffer: buf };
          ctx.project.audio.imports.push(item);
          ctx.log('Imported audio "' + name + '" (' + buf.duration.toFixed(1) + 's).', 'ok');
          A.renderImportPanel();
          return item;
        });
      }

      A.importFromUrl = function (url, opts) {
        if (!url) return;
        ctx.log('Fetching ' + url + ' …', 'sys');
        fetch(url)
          .then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.arrayBuffer();
          })
          .then(function (ab) { return decodeArrayBuffer(ab, opts && opts.name || url.split('/').pop().split('?')[0] || 'import'); })
          .catch(function (e) {
            ctx.log('URL import failed: ' + e.message + ' — the host may block CORS. Download the file and use FILE IMPORT instead.', 'error');
          });
      };

      A.importFromFile = function (file) {
        if (!file) return;
        var rd = new FileReader();
        rd.onload = function (e) {
          decodeArrayBuffer(e.target.result, file.name).catch(function (err) {
            ctx.log('File import failed: ' + err.message, 'error');
          });
        };
        rd.readAsArrayBuffer(file);
      };

      A.playImport = function (id, loop) {
        var a = audioCtx();
        if (!a) return;
        var item = ctx.project.audio.imports.filter(function (i) { return i.id === id; })[0];
        if (!item || !item.buffer) return;
        A.stopImport();
        var src = a.createBufferSource();
        src.buffer = item.buffer;
        src.loop = !!loop;
        var gain = a.createGain();
        gain.gain.value = 0.5;
        src.connect(gain).connect(a.destination);
        src.start();
        music.source = { node: src, gain: gain, id: id };
        ctx.log('Playing imported audio: ' + item.name + (loop ? ' (loop)' : ''), 'sys');
      };
      A.stopImport = function () {
        if (music.source) {
          try { music.source.node.stop(); } catch (e) {}
          music.source = null;
        }
      };
      A.removeImport = function (id) {
        ctx.project.audio.imports = ctx.project.audio.imports.filter(function (i) { return i.id !== id; });
        A.renderImportPanel();
        ctx.saveToStorage();
      };

      // ---------------- transcription (audio -> tracker) ----------------
      // Approximate chiptune transcription: onset detection via RMS envelope,
      // pitch via autocorrelation, quantized onto the tracker's 16th grid.
      function estimatePitch(data, sr, start, len) {
        var maxLag = Math.floor(sr / 70);
        var minLag = Math.floor(sr / 900);
        var best = 0, bestLag = -1;
        var n = Math.min(len, data.length - start - maxLag - 1);
        if (n < minLag * 2) return null;
        for (var lag = minLag; lag <= maxLag; lag++) {
          var sum = 0;
          for (var i = 0; i < n; i += 2) sum += data[start + i] * data[start + i + lag];
          if (sum > best) { best = sum; bestLag = lag; }
        }
        if (bestLag < 0) return null;
        // confidence: compare against lag=0 energy
        var energy = 0;
        for (var j = 0; j < n; j += 2) energy += data[start + j] * data[start + j];
        if (best < energy * 0.3) return null;
        return sr / bestLag;
      }

      A.transcribe = function (id) {
        var item = ctx.project.audio.imports.filter(function (i) { return i.id === id; })[0];
        if (!item || !item.buffer) return;
        var buf = item.buffer;
        var data = buf.getChannelData(0);
        var sr = buf.sampleRate;
        var win = 1024;
        var au = ctx.project.audio;
        var stepDur = 60 / au.bpm / 4;

        // envelope
        var env = [];
        for (var s = 0; s + win <= data.length; s += win) {
          var rms = 0;
          for (var i = 0; i < win; i += 4) rms += data[s + i] * data[s + i];
          env.push(Math.sqrt(rms / (win / 4)));
        }
        var peak = Math.max.apply(null, env);
        if (peak < 0.001) { ctx.log('Import is silent — nothing to transcribe.', 'warn'); return; }
        var thr = peak * 0.15;
        var gate = thr * 0.5;

        // segments
        var segments = [];
        var inSeg = false, segStart = 0, segEnd = 0;
        for (var k = 0; k < env.length; k++) {
          if (!inSeg && env[k] > thr) { inSeg = true; segStart = k; segEnd = k; }
          else if (inSeg && env[k] > gate) { segEnd = k; }
          else if (inSeg) {
            if (segEnd - segStart >= 2) segments.push([segStart, segEnd]);
            inSeg = false;
          }
        }
        if (inSeg && segEnd - segStart >= 2) segments.push([segStart, segEnd]);
        if (!segments.length) { ctx.log('No clear notes detected — try a cleaner/cleaner-melody file.', 'warn'); return; }

        // to notes
        var lead = au.channels[0];
        var notes = {};
        var count = 0;
        segments.forEach(function (seg) {
          var startSample = seg[0] * win;
          var lenSamples = (seg[1] - seg[0] + 1) * win;
          var f = estimatePitch(data, sr, startSample, lenSamples);
          if (!f) return;
          var note = freqToNote(f);
          if (!note) return;
          var tSec = startSample / sr;
          var stepIdx = Math.min(au.steps - 1, Math.round(tSec / stepDur));
          if (notes[stepIdx]) return;
          notes[stepIdx] = note;
          count++;
        });
        if (!count) { ctx.log('Detected sound but no stable pitches (maybe noisy/polyphonic). Try AI GENERATE instead.', 'warn'); return; }
        lead.notes = notes;
        ctx.log('Transcribed ~' + count + ' notes into the Lead channel from "' + item.name + '". Adjust BPM (' + au.bpm + ') to align timing.', 'ok');
        A.renderMusicPanel();
        ctx.saveToStorage();
      };

      // ---------------- AI: SFX generation ----------------
      function rng(seed) {
        var h = 2166136261;
        var s = String(seed || Math.random());
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return function () {
          h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
          return ((h >>> 0) % 100000) / 100000;
        };
      }
      A.rng = rng;

      var SFX_KINDS = {
        zap: function (r) { return [{ f: 600 + r() * 800, d: 0.06, t: 'square', v: 0.09, s: 150 + r() * 150 }]; },
        coin: function (r) { return [{ f: 700 + r() * 500, d: 0.06, t: 'square', v: 0.08 }, { f: 1100 + r() * 500, d: 0.1, t: 'square', v: 0.08 }]; },
        boom: function (r) { return [{ f: 90 + r() * 60, d: 0.35, t: 'sawtooth', v: 0.12, s: 30 }]; },
        rise: function (r) { return [{ f: 180 + r() * 120, d: 0.3 + r() * 0.2, t: 'square', v: 0.08, s: 900 + r() * 900 }]; },
        fall: function (r) { return [{ f: 900 + r() * 600, d: 0.3 + r() * 0.2, t: 'square', v: 0.08, s: 100 + r() * 80 }]; },
        laser: function (r) { return [{ f: 1200 + r() * 700, d: 0.12, t: 'sawtooth', v: 0.07, s: 200 + r() * 200 }]; },
        power: function (r) {
          var base = 330 + Math.floor(r() * 3) * 110;
          return [0, 4, 7, 12].map(function (semi) {
            return { f: base * Math.pow(2, semi / 12), d: 0.09, t: 'square', v: 0.08 };
          });
        },
        alarm: function (r) {
          var f = 500 + r() * 300, steps = [];
          for (var i = 0; i < 3; i++) {
            steps.push({ f: f, d: 0.09, t: 'square', v: 0.07 });
            steps.push({ f: f * 0.7, d: 0.09, t: 'square', v: 0.07 });
          }
          return steps;
        },
        blip: function (r) { return [{ f: 400 + r() * 900, d: 0.04, t: 'square', v: 0.06 }]; }
      };
      A.SFX_KINDS = Object.keys(SFX_KINDS);

      A.genSfx = function (kind, seed) {
        var make = SFX_KINDS[kind] || SFX_KINDS.blip;
        return { name: kind + '-' + Math.floor((seed ? rng(seed)() : Math.random()) * 1000), steps: make(rng(seed || kind + Date.now())) };
      };

      // ---------------- AI: music generation ----------------
      var SCALES = {
        major: [0, 2, 4, 5, 7, 9, 11],
        minor: [0, 2, 3, 5, 7, 8, 10],
        penta: [0, 2, 4, 7, 9],
        phryg: [0, 1, 3, 5, 7, 8, 10]
      };
      var STYLES = {
        adventure: { bpm: 130, scale: 'penta', root: 'C4', prog: [0, 4, 5, 3], lead: 'square', density: 0.75, bass8: false, drums: { 0: 'X', 4: 'x', 8: 'X', 12: 'x', 16: 'X', 20: 'x', 24: 'X', 26: 'x', 28: 'x', 30: 'x' } },
        chill: { bpm: 85, scale: 'major', root: 'F4', prog: [0, 5, 3, 4], lead: 'triangle', density: 0.4, bass8: false, drums: { 0: 'X', 8: 'x', 16: 'X', 24: 'x' } },
        dark: { bpm: 100, scale: 'phryg', root: 'E4', prog: [0, 1, 0, 6], lead: 'sawtooth', density: 0.5, bass8: false, drums: { 0: 'X', 6: 'x', 8: 'X', 16: 'X', 22: 'x', 24: 'X' } },
        bouncy: { bpm: 150, scale: 'major', root: 'G4', prog: [0, 3, 4, 4], lead: 'square', density: 0.85, bass8: true, drums: { 0: 'X', 2: 'x', 4: 'x', 8: 'X', 10: 'x', 12: 'x', 16: 'X', 18: 'x', 20: 'x', 24: 'X', 26: 'x', 28: 'x', 30: 'x' } },
        epic: { bpm: 120, scale: 'minor', root: 'A4', prog: [0, 5, 3, 4], lead: 'square', density: 0.7, bass8: true, drums: { 0: 'X', 4: 'x', 8: 'x', 12: 'x', 16: 'X', 20: 'x', 24: 'X', 28: 'x' } }
      };
      A.MUSIC_STYLES = Object.keys(STYLES);

      A.genMusic = function (styleName, bars, seed) {
        var st = STYLES[styleName] || STYLES.adventure;
        bars = bars || 2; // bars of 16 steps (music uses 32/64-step tracker)
        var r = rng(seed || styleName + Date.now());
        var au = ctx.project.audio;
        au.bpm = st.bpm;
        au.steps = bars === 1 ? 16 : (bars >= 4 ? 64 : 32);
        var total = au.steps;
        var scale = SCALES[st.scale];
        var rootMidi = (function () { var f = noteFreq(st.root); return Math.round(69 + 12 * Math.log2(f / 440)); })();

        function degToNote(deg, octaveShift) {
          var idx = ((deg % scale.length) + scale.length) % scale.length;
          var oct = Math.floor(deg / scale.length) + (octaveShift || 0);
          var midi = rootMidi + scale[idx] + oct * 12;
          return freqToNote(440 * Math.pow(2, (midi - 69) / 12));
        }

        // motif of one bar (16 steps), then repeat with variation per bar
        var motif = {};
        for (var s = 0; s < 16; s++) {
          var strong = (s % 4 === 0);
          if (strong || r() < st.density * 0.45) {
            motif[s] = { deg: Math.floor(r() * scale.length * 2) - 2, hold: false };
          }
        }
        if (!motif[0]) motif[0] = { deg: 0 };

        var leadNotes = {};
        for (var bar = 0; bar < Math.ceil(total / 16); bar++) {
          var chordDeg = st.prog[bar % st.prog.length];
          var shift = (r() < 0.3 ? 1 : 0);
          for (var s2 = 0; s2 < 16; s2++) {
            var at = bar * 16 + s2;
            if (at >= total) break;
            var m = motif[s2];
            if (!m) continue;
            if (bar > 0 && r() < 0.15) continue; // variation: drop some notes
            var deg = (s2 % 8 === 0) ? chordDeg : m.deg + (r() < 0.2 ? 1 : 0);
            leadNotes[at] = degToNote(deg, shift);
          }
        }

        // bass: chord roots
        var bassNotes = {};
        for (var b = 0; b < Math.ceil(total / 16); b++) {
          var cd = st.prog[b % st.prog.length];
          var rootNote = degToNote(cd, -2);
          if (st.bass8) {
            for (var e = 0; e < 16; e += 2) if (e < total - b * 16) bassNotes[b * 16 + e] = rootNote;
          } else {
            bassNotes[b * 16] = rootNote;
            bassNotes[b * 16 + 8] = rootNote;
          }
        }

        // drums: pattern scaled to length
        var drumNotes = {};
        for (var d = 0; d < total; d++) {
          var src = st.drums[d % 32] || st.drums[d % 16];
          if (src) drumNotes[d] = src;
        }

        au.channels[0] = { name: 'Lead', wave: st.lead, vol: 0.10, notes: leadNotes };
        au.channels[1] = { name: 'Bass', wave: 'triangle', vol: 0.16, notes: bassNotes };
        au.channels[2] = { name: 'Drums', wave: 'noise', vol: 0.07, notes: drumNotes };
        ctx.log('AI generated "' + styleName + '" song: ' + total + ' steps @ ' + st.bpm + ' BPM (' + st.scale + ' scale).', 'ok');
        A.renderMusicPanel();
        ctx.saveToStorage();
        return au;
      };

      // ---------------- "recreate a song" from note text ----------------
      // Accepts: "C4 E4 G4:2 - - E4 ..."  (note, :duration in steps, - = rest)
      A.parseSongText = function (text) {
        if (!text || !text.trim()) return null;
        var au = ctx.project.audio;
        var tokens = text.trim().split(/[\s,]+/);
        var notes = {};
        var step = 0;
        var bad = [];
        tokens.forEach(function (tok) {
          var parts = tok.split(':');
          var note = parts[0];
          var len = Math.max(1, parseInt(parts[1] || '1', 10) || 1);
          if (note === '-' || note === '.') { step += len; return; }
          if (/^[A-G](#|b)?-?\d$/.test(note)) {
            if (step < au.steps) notes[step] = note;
            step += len;
          } else {
            bad.push(tok);
          }
        });
        if (bad.length) ctx.log('Skipped ' + bad.length + ' unrecognized token(s): ' + bad.slice(0, 5).join(' '), 'warn');
        if (!Object.keys(notes).length) { ctx.log('No valid notes found. Use format: C4 E4 G4:2 - E4', 'warn'); return null; }
        au.channels[0].notes = notes;
        ctx.log('Song text imported: ' + Object.keys(notes).length + ' notes into the Lead channel.', 'ok');
        A.renderMusicPanel();
        ctx.saveToStorage();
        return notes;
      };

      // ============================================================
      // UI (AUDIO & AI tab)
      // ============================================================
      var subTab = 'sfx'; // sfx | music | import (AUDIO tab sub-views)
      var curSfx = null;  // currently edited sfx name
      var palette = { note: 'C4', drum: 'x', erase: false };

      function esc(s) { return ctx.escapeHtml(String(s)); }

      A.renderTab = function () { A.renderAudioTab(); };

      A.renderAudioTab = function () {
        var root = ctx.$('tab-audio');
        if (!root) return;
        var subs = [['sfx', 'SFX MAKER'], ['music', 'MUSIC TRACKER'], ['import', 'IMPORT / RECREATE']];
        var html = '<div class="subtabs">' + subs.map(function (s) {
          return '<button class="asub-btn' + (subTab === s[0] ? ' active' : '') + '" data-asub="' + s[0] + '">' + s[1] + '</button>';
        }).join('') + '</div><div id="audioPane"></div>';
        root.innerHTML = html;
        root.querySelectorAll('[data-asub]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            subTab = btn.getAttribute('data-asub');
            A.renderAudioTab();
          });
        });
        var pane = ctx.$('audioPane');
        if (subTab === 'sfx') renderSfxPane(pane);
        else if (subTab === 'music') renderMusicPane(pane);
        else renderImportPane(pane);
      };

      // The AI HELPER lives in its own top-level tab (#tab-ai).
      A.renderAiTab = function () {
        var root = ctx.$('tab-ai');
        if (!root) return;
        root.innerHTML = '<div id="aiPane"></div>';
        renderAiPane(ctx.$('aiPane'));
      };

      // ---------- SFX MAKER ----------
      function renderSfxPane(pane) {
        var au = ctx.project.audio;
        if (!curSfx || !au.sfxLibrary[curSfx]) curSfx = Object.keys(au.sfxLibrary)[0] || null;
        var names = Object.keys(au.sfxLibrary);

        var html = '<div class="code-toolbar">' +
          '<label class="field field-inline"><span>LIBRARY</span><select id="sfxSel" class="input">' +
          names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === curSfx ? ' selected' : '') + '>' + esc(au.sfxLibrary[n].name || n) + '</option>'; }).join('') +
          '</select></label>' +
          '<button id="btnSfxNew" class="btn">+ NEW</button>' +
          '<button id="btnSfxDup" class="btn">DUPLICATE</button>' +
          '<button id="btnSfxDel" class="btn btn-danger">DELETE</button>' +
          '<button id="btnSfxPlay" class="btn btn-primary">▶ PLAY SFX</button>' +
          '<label class="field field-inline"><span>PRESETS</span><select id="sfxPreset" class="input">' +
          A.SFX_KINDS.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('') +
          '</select></label>' +
          '<button id="btnSfxGen" class="btn">APPLY PRESET</button>' +
          '</div>';

        html += '<div class="audio-note small muted">Each step: frequency/note, wave, duration, volume, optional slide-to. Assign this SFX to a game event below.</div>';

        var sfx = curSfx ? au.sfxLibrary[curSfx] : null;
        if (sfx && sfx.steps.length) {
          html += '<div class="sfx-steps">' + sfx.steps.map(function (st, i) {
            return '<div class="sfx-step-row" data-step="' + i + '">' +
              '<span class="sfx-step-num">' + (i + 1) + '</span>' +
              '<input class="input input-tiny" data-fld="f" value="' + esc(st.f) + '" title="freq or note (C4)" />' +
              '<select class="input input-tiny" data-fld="t">' + ['square', 'triangle', 'sawtooth', 'sine'].map(function (w) {
                return '<option' + (st.t === w ? ' selected' : '') + '>' + w + '</option>';
              }).join('') + '</select>' +
              '<input class="input input-tiny" data-fld="d" type="number" step="0.01" value="' + ctx.num(st.d, 0.08) + '" title="duration s" />' +
              '<input class="input input-tiny" data-fld="v" type="number" step="0.01" value="' + ctx.num(st.v, 0.08) + '" title="volume 0..1" />' +
              '<input class="input input-tiny" data-fld="s" value="' + (st.s !== undefined ? esc(st.s) : '') + '" title="slide to freq/note" />' +
              '<button class="btn btn-small" data-playstep="' + i + '">▶</button>' +
              '<button class="btn btn-small btn-danger" data-delstep="' + i + '">X</button>' +
              '</div>';
          }).join('') + '</div>';
        } else {
          html += '<div class="muted small" style="padding:10px">No steps. Use presets or add a step.</div>';
        }
        html += '<button id="btnSfxAddStep" class="btn btn-small">+ ADD STEP</button>';

        // event assignment
        var evs = ['coin', 'jump', 'win', 'lose', 'hit', 'ui'];
        html += '<div class="code-toolbar" style="margin-top:10px"><span class="small"><b>GAME EVENTS</b></span>' +
          evs.map(function (ev) {
            return '<label class="field field-inline"><span>' + ev.toUpperCase() + '</span><select class="input input-tiny" data-evsel="' + ev + '">' +
              '<option value="">(builtin)</option>' +
              names.map(function (n) { return '<option value="' + esc(n) + '"' + (au.events[ev] === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') +
              '</select></label>';
          }).join('') + '</div>';

        pane.innerHTML = html;

        var sel = ctx.$('sfxSel');
        if (sel) sel.addEventListener('change', function () { curSfx = sel.value; renderSfxPane(pane); });
        ctx.$('btnSfxPlay').addEventListener('click', function () { if (sfx) A.playSteps(sfx.steps); });
        ctx.$('btnSfxNew').addEventListener('click', function () {
          var name = prompt('New SFX name:', 'sfx-' + (names.length + 1));
          if (!name) return;
          au.sfxLibrary[name] = { name: name, steps: [{ f: 440, d: 0.08, t: 'square', v: 0.08 }] };
          curSfx = name;
          renderSfxPane(pane); ctx.saveToStorage();
        });
        ctx.$('btnSfxDup').addEventListener('click', function () {
          if (!curSfx) return;
          var name = curSfx + '-copy';
          au.sfxLibrary[name] = { name: name, steps: ctx.clone(au.sfxLibrary[curSfx].steps) };
          curSfx = name; renderSfxPane(pane); ctx.saveToStorage();
        });
        ctx.$('btnSfxDel').addEventListener('click', function () {
          if (!curSfx || !confirm('Delete SFX "' + curSfx + '"?')) return;
          delete au.sfxLibrary[curSfx];
          Object.keys(au.events).forEach(function (k) { if (au.events[k] === curSfx) au.events[k] = ''; });
          curSfx = Object.keys(au.sfxLibrary)[0] || null;
          renderSfxPane(pane); ctx.saveToStorage();
        });
        ctx.$('btnSfxGen').addEventListener('click', function () {
          var kind = ctx.$('sfxPreset').value;
          var gen = A.genSfx(kind, kind + Date.now());
          if (!curSfx) curSfx = gen.name;
          au.sfxLibrary[curSfx] = { name: curSfx, steps: gen.steps };
          renderSfxPane(pane); A.playSteps(gen.steps); ctx.saveToStorage();
        });
        ctx.$('btnSfxAddStep').addEventListener('click', function () {
          if (!curSfx) return;
          au.sfxLibrary[curSfx].steps.push({ f: 440, d: 0.08, t: 'square', v: 0.08 });
          renderSfxPane(pane); ctx.saveToStorage();
        });

        pane.querySelectorAll('[data-fld]').forEach(function (inp) {
          inp.addEventListener('input', function () {
            if (!sfx) return;
            var step = sfx.steps[parseInt(inp.parentElement.getAttribute('data-step'), 10)];
            var fld = inp.getAttribute('data-fld');
            if (fld === 't') step.t = inp.value;
            else if (fld === 'f') step.f = isNaN(parseFloat(inp.value)) ? inp.value : parseFloat(inp.value);
            else if (fld === 's') step.s = inp.value === '' ? undefined : (isNaN(parseFloat(inp.value)) ? inp.value : parseFloat(inp.value));
            else step[fld] = ctx.num(inp.value, step[fld]);
            ctx.saveToStorage();
          });
        });
        pane.querySelectorAll('[data-playstep]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (!sfx) return;
            A.playSteps([sfx.steps[parseInt(btn.getAttribute('data-playstep'), 10)]]);
          });
        });
        pane.querySelectorAll('[data-delstep]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (!sfx) return;
            sfx.steps.splice(parseInt(btn.getAttribute('data-delstep'), 10), 1);
            renderSfxPane(pane); ctx.saveToStorage();
          });
        });
        pane.querySelectorAll('[data-evsel]').forEach(function (sel2) {
          sel2.addEventListener('change', function () {
            au.events[sel2.getAttribute('data-evsel')] = sel2.value;
            ctx.saveToStorage();
            ctx.log('Event ' + sel2.getAttribute('data-evsel').toUpperCase() + ' sound → ' + (sel2.value || '(builtin)'), 'sys');
          });
        });
      }
      A.renderSfxPanel = function () { A.renderTab(); };

      // ---------- MUSIC TRACKER ----------
      function renderMusicPane(pane) {
        var au = ctx.project.audio;
        var html = '<div class="code-toolbar">' +
          '<label class="field field-inline"><span>BPM</span><input id="musBpm" class="input input-tiny" type="number" value="' + au.bpm + '" min="40" max="240" /></label>' +
          '<label class="field field-inline"><span>STEPS</span><select id="musSteps" class="input input-tiny">' +
          [16, 32, 64].map(function (n) { return '<option value="' + n + '"' + (au.steps === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
          '<button id="btnMusPlay" class="btn btn-primary">' + (music.playing ? '■ STOP' : '▶ PLAY') + '</button>' +
          '<label class="check-inline"><input type="checkbox" id="musOn"' + (au.musicOn ? ' checked' : '') + ' /> MUSIC DURING GAMEPLAY</label>' +
          '<button id="btnMusClear" class="btn btn-danger">CLEAR ALL</button>' +
          '</div>';

        // palette
        html += '<div class="code-toolbar"><span class="small"><b>PALETTE</b></span>' +
          '<label class="field field-inline"><span>NOTE</span><select id="musPalette" class="input input-tiny">' +
          A.PALETTE.map(function (n) { return '<option' + (palette.note === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
          '</select></label>' +
          '<label class="field field-inline"><span>DRUM</span><select id="musDrumPal" class="input input-tiny">' +
          ['x', 'X'].map(function (n) { return '<option' + (palette.drum === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
          '</label>' +
          '<label class="check-inline"><input type="checkbox" id="musErase"' + (palette.erase ? ' checked' : '') + ' /> ERASE MODE</label>' +
          '<span class="small muted">click empty cell = place · click filled cell = clear</span></div>';

        // channel strips
        html += au.channels.map(function (ch, ci) {
          var isNoise = ch.wave === 'noise';
          var cells = '';
          for (var s = 0; s < au.steps; s++) {
            var filled = ch.notes && ch.notes[s];
            cells += '<button class="trk-cell' + (filled ? ' filled' : '') + (s % 16 === 0 ? ' beat' : '') + '" data-ch="' + ci + '" data-step="' + s + '" title="step ' + s + '">' +
              (filled ? esc(ch.notes[s]) : '·') + '</button>';
          }
          return '<div class="trk-row">' +
            '<div class="trk-ch">' +
            '<span class="trk-ch-name">' + esc(ch.name) + '</span>' +
            (isNoise ? '' : '<select class="input input-tiny" data-chwave="' + ci + '">' + ['square', 'triangle', 'sawtooth', 'sine'].map(function (w) {
              return '<option' + (ch.wave === w ? ' selected' : '') + '>' + w + '</option>';
            }).join('') + '</select>') +
            '<input class="input input-tiny" data-chvol="' + ci + '" type="number" step="0.01" value="' + ctx.num(ch.vol, 0.1) + '" title="volume" />' +
            '</div><div class="trk-cells">' + cells + '</div></div>';
        }).join('');

        html += '<div class="small muted" style="margin-top:8px">Lead/Bass: note names. Drums: x = hat, X = kick-ish accent. 16 steps per beat-group; 4 steps = 1 beat.</div>';
        pane.innerHTML = html;

        ctx.$('musBpm').addEventListener('input', function () { au.bpm = ctx.clamp(ctx.num(ctx.$('musBpm').value, 120), 40, 240); ctx.saveToStorage(); });
        ctx.$('musSteps').addEventListener('change', function () {
          au.steps = parseInt(ctx.$('musSteps').value, 10) || 32;
          renderMusicPane(pane); ctx.saveToStorage();
        });
        ctx.$('musOn').addEventListener('change', function () { au.musicOn = ctx.$('musOn').checked; ctx.saveToStorage(); });
        ctx.$('btnMusPlay').addEventListener('click', function () {
          if (music.playing) { A.stopMusic(); ctx.log('Music stopped.', 'sys'); }
          else A.playMusic();
          renderMusicPane(pane);
        });
        ctx.$('btnMusClear').addEventListener('click', function () {
          if (!confirm('Clear all notes in the tracker?')) return;
          au.channels.forEach(function (ch) { ch.notes = {}; });
          renderMusicPane(pane); ctx.saveToStorage();
        });
        ctx.$('musPalette').addEventListener('change', function () { palette.note = ctx.$('musPalette').value; });
        ctx.$('musDrumPal').addEventListener('change', function () { palette.drum = ctx.$('musDrumPal').value; });
        ctx.$('musErase').addEventListener('change', function () { palette.erase = ctx.$('musErase').checked; });

        pane.querySelectorAll('[data-chwave]').forEach(function (sel) {
          sel.addEventListener('change', function () {
            au.channels[parseInt(sel.getAttribute('data-chwave'), 10)].wave = sel.value;
            ctx.saveToStorage();
          });
        });
        pane.querySelectorAll('[data-chvol]').forEach(function (inp) {
          inp.addEventListener('input', function () {
            au.channels[parseInt(inp.getAttribute('data-chvol'), 10)].vol = ctx.clamp(ctx.num(inp.value, 0.1), 0, 0.4);
            ctx.saveToStorage();
          });
        });
        pane.querySelectorAll('.trk-cell').forEach(function (cell) {
          cell.addEventListener('click', function () {
            var ci = parseInt(cell.getAttribute('data-ch'), 10);
            var s = parseInt(cell.getAttribute('data-step'), 10);
            var ch = au.channels[ci];
            ch.notes = ch.notes || {};
            if (ch.notes[s] && !palette.erase) { delete ch.notes[s]; }
            else if (palette.erase) { delete ch.notes[s]; }
            else {
              ch.notes[s] = (ch.wave === 'noise') ? palette.drum : palette.note;
            }
            renderMusicPane(pane); ctx.saveToStorage();
          });
        });
      }
      A.renderMusicPanel = function () { A.renderTab(); };

      // ---------- AI HELPER ----------
      function renderAiPane(pane) {
        var html = '<div class="ai-grid">' +

          '<div class="ai-card"><div class="ai-card-title">GENERATE MUSIC</div>' +
          '<div class="ai-row"><label class="field field-inline"><span>STYLE</span><select id="aiMusicStyle" class="input">' +
          A.MUSIC_STYLES.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('') + '</select></label>' +
          '<label class="field field-inline"><span>BARS</span><select id="aiMusicBars" class="input input-tiny"><option value="1">1</option><option value="2" selected>2</option><option value="4">4</option></select></label>' +
          '<label class="field field-inline"><span>SEED</span><input id="aiMusicSeed" class="input input-tiny" placeholder="any text" /></label></div>' +
          '<button id="btnAiMusic" class="btn btn-primary">AI COMPOSE → TRACKER</button>' +
          '<div class="small muted">Composes a chiptune song (lead + bass + drums) in the chosen style and loads it into the tracker.</div></div>' +

          '<div class="ai-card"><div class="ai-card-title">GENERATE SFX</div>' +
          '<div class="ai-row"><label class="field field-inline"><span>KIND</span><select id="aiSfxKind" class="input">' +
          A.SFX_KINDS.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('') + '</select></label>' +
          '<label class="field field-inline"><span>SEED</span><input id="aiSfxSeed" class="input input-tiny" placeholder="any text" /></label></div>' +
          '<button id="btnAiSfx" class="btn btn-primary">AI SYNTH → LIBRARY</button>' +
          '<div class="small muted">Creates a randomized step-based sound effect, adds it to the SFX library and previews it.</div></div>' +

          '<div class="ai-card"><div class="ai-card-title">GENERATE GAME (LEVEL)</div>' +
          '<div class="ai-row"><label class="field field-inline"><span>DIFFICULTY</span><select id="aiLvlDiff" class="input"><option value="easy">easy</option><option value="medium" selected>medium</option><option value="hard">hard</option></select></label>' +
          '<label class="field field-inline"><span>LENGTH</span><select id="aiLvlLen" class="input"><option value="short">short</option><option value="medium" selected>medium</option><option value="long">long</option></select></label>' +
          '<label class="field field-inline"><span>SEED</span><input id="aiLvlSeed" class="input input-tiny" placeholder="any text" /></label></div>' +
          '<button id="btnAiLevel" class="btn btn-primary">AI BUILD LEVEL → SCENE</button>' +
          '<div class="small muted">Generates a full level (platforms, coins, spikes, CPU enemies, movers/portals in 4D) for the current dimension mode. Play-testable instantly.</div></div>' +

          '<div class="ai-card"><div class="ai-card-title">RECREATE A SONG (notes)</div>' +
          '<div class="ai-row"><textarea id="aiSongText" class="input" rows="2" placeholder="C4 E4 G4:2 - - E4 G4 B4:2 ..."></textarea></div>' +
          '<button id="btnAiSongText" class="btn btn-primary">NOTES → TRACKER LEAD</button>' +
          '<div class="small muted">Type/paste a melody (note + optional :length in steps, "-" = rest) to recreate an existing song by ear. For recreating from an audio FILE, use IMPORT → transcribe.</div></div>' +

          '</div>';
        pane.innerHTML = html;

        ctx.$('btnAiMusic').addEventListener('click', function () {
          A.genMusic(ctx.$('aiMusicStyle').value, parseInt(ctx.$('aiMusicBars').value, 10) || 2, ctx.$('aiMusicSeed').value || undefined);
          A.playMusic();
        });
        ctx.$('btnAiSfx').addEventListener('click', function () {
          var gen = A.genSfx(ctx.$('aiSfxKind').value, ctx.$('aiSfxSeed').value || undefined);
          ctx.project.audio.sfxLibrary[gen.name] = { name: gen.name, steps: gen.steps };
          A.playSteps(gen.steps);
          ctx.log('AI SFX "' + gen.name + '" added to library (edit it in SFX MAKER).', 'ok');
          ctx.saveToStorage();
        });
        ctx.$('btnAiLevel').addEventListener('click', function () {
          if (!ctx.proggen) { ctx.log('Level generator module not available.', 'warn'); return; }
          ctx.proggen.generate({
            difficulty: ctx.$('aiLvlDiff').value,
            length: ctx.$('aiLvlLen').value,
            seed: ctx.$('aiLvlSeed').value || undefined
          });
        });
        ctx.$('btnAiSongText').addEventListener('click', function () {
          A.parseSongText(ctx.$('aiSongText').value);
        });
      }

      // ---------- IMPORT / RECREATE ----------
      function renderImportPane(pane) {
        var au = ctx.project.audio;
        var html = '<div class="code-toolbar">' +
          '<label class="field field-inline"><span>AUDIO URL (MP3/WAV)</span><input id="impUrl" class="input" style="width:340px" placeholder="https://example.com/song.mp3" /></label>' +
          '<button id="btnImpUrl" class="btn btn-primary">FETCH & DECODE</button>' +
          '<label class="field field-inline"><span>LOCAL FILE</span><input id="impFile" class="input" type="file" accept=".mp3,.wav,.ogg,.m4a" /></label>' +
          '</div>' +
          '<div class="small muted" style="margin-bottom:8px">URL imports need the host to allow CORS — otherwise download the file and use LOCAL FILE. Imported audio can be played as a music bed or <b>transcribed</b> (approx.) into the chiptune tracker to recreate its melody.</div>';

        if (!au.imports.length) {
          html += '<div class="muted small">No imported audio yet.</div>';
        } else {
          html += '<div class="imp-list">' + au.imports.map(function (item) {
            return '<div class="imp-item">' +
              '<span class="imp-name">' + esc(item.name) + '</span>' +
              '<span class="small muted">' + item.duration.toFixed(1) + 's · ' + Math.round(item.sampleRate) + 'Hz</span>' +
              '<button class="btn btn-small" data-impplay="' + item.id + '">▶ PLAY</button>' +
              '<button class="btn btn-small" data-imploop="' + item.id + '">↻ LOOP</button>' +
              '<button class="btn btn-small btn-danger" data-impstop="1">■</button>' +
              '<button class="btn btn-small" data-imptr="' + item.id + '" title="Approximate chiptune transcription">♪ TRANSCRIBE → TRACKER</button>' +
              '<button class="btn btn-small btn-danger" data-impdel="' + item.id + '">X</button>' +
              '</div>';
          }).join('') + '</div>';
          html += '<div class="small muted" style="margin-top:8px">Transcription works best on clean, single-instrument melodies. After transcribing, adjust BPM in the tracker to align timing.</div>';
        }
        pane.innerHTML = html;

        ctx.$('btnImpUrl').addEventListener('click', function () {
          A.importFromUrl(ctx.$('impUrl').value.trim());
        });
        ctx.$('impFile').addEventListener('change', function (e) {
          if (e.target.files[0]) A.importFromFile(e.target.files[0]);
          e.target.value = '';
        });
        pane.querySelectorAll('[data-impplay]').forEach(function (b) {
          b.addEventListener('click', function () { A.playImport(b.getAttribute('data-impplay'), false); });
        });
        pane.querySelectorAll('[data-imploop]').forEach(function (b) {
          b.addEventListener('click', function () { A.playImport(b.getAttribute('data-imploop'), true); });
        });
        pane.querySelectorAll('[data-impstop]').forEach(function (b) {
          b.addEventListener('click', function () { A.stopImport(); });
        });
        pane.querySelectorAll('[data-imptr]').forEach(function (b) {
          b.addEventListener('click', function () { A.transcribe(b.getAttribute('data-imptr')); });
        });
        pane.querySelectorAll('[data-impdel]').forEach(function (b) {
          b.addEventListener('click', function () { A.removeImport(b.getAttribute('data-impdel')); });
        });
      }
      A.renderImportPanel = function () { A.renderTab(); };

      // Rendering is triggered by the ui module (tab switch) and engine boot,
      // after the cartridge (and its audio section) is loaded.
    },

    api: {
      playMusic: function () { ctx.audio.playMusic(); },
      stopMusic: function () { ctx.audio.stopMusic(); },
      playSfx: function (name) { ctx.audio.playNamed(name); },
      audio: function () {
        var a = ctx.project.audio;
        return {
          bpm: a.bpm, steps: a.steps, musicOn: a.musicOn,
          sfxNames: Object.keys(a.sfxLibrary),
          imports: a.imports.map(function (i) { return { name: i.name, duration: i.duration }; })
        };
      }
    }
  });
})(window);
