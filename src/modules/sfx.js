/* 4D-BOY STUDIO — SFX module: tiny WebAudio chiptune beeps.
 * Disable this module (MODULES panel or a trigger) for a silent engine.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var ctx = null; // captured in init, used by the module api below

  FourD.registerModule({
    name: 'sfx',
    title: 'Sound FX',
    category: 'system',
    description: 'Chiptune beeps for coins, win/lose, CPU contact and the playSfx trigger.',
    defaultEnabled: true,

    init: function (c) {
      ctx = c;
      var ac = null;
      function audio() {
        if (!ctx.registry.isEnabled('sfx')) return null;
        try {
          if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
          if (ac.state === 'suspended') ac.resume();
          return ac;
        } catch (e) { return null; }
      }

      var sfx = {
        beep: function (freq, dur, type, vol) {
          var a = audio();
          if (!a) return;
          freq = ctx.num(freq, 440);
          dur = ctx.num(dur, 0.08);
          vol = ctx.clamp(ctx.num(vol, 0.08), 0, 0.5);
          var osc = a.createOscillator();
          var gain = a.createGain();
          osc.type = type || 'square';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(vol, a.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
          osc.connect(gain).connect(a.destination);
          osc.start();
          osc.stop(a.currentTime + dur);
        },
        coin: function () { sfx.beep(880, 0.06); setTimeout(function () { sfx.beep(1320, 0.09); }, 60); },
        jump: function () { sfx.beep(330, 0.08, 'square', 0.05); },
        win: function () {
          [523, 659, 784, 1047].forEach(function (f, i) {
            setTimeout(function () { sfx.beep(f, 0.12); }, i * 110);
          });
        },
        lose: function () {
          [400, 300, 200, 120].forEach(function (f, i) {
            setTimeout(function () { sfx.beep(f, 0.12, 'sawtooth', 0.06); }, i * 90);
          });
        },
        hit: function () { sfx.beep(150, 0.15, 'sawtooth', 0.1); },
        ui: function () { sfx.beep(660, 0.04, 'square', 0.04); }
      };

      ctx.sfx = sfx;

      // Game-event sounds are owned by the AUDIO module (SFX library + builtin
      // fallback). These builtin subscriptions only fire if that module is
      // disabled, so the engine never goes fully silent-by-accident.
      FourD.events.on('coin', function () { if (!ctx.state.playtesting && !ctx.registry.isEnabled('audio')) sfx.coin(); });
      FourD.events.on('win', function () { if (!ctx.state.playtesting && !ctx.registry.isEnabled('audio')) sfx.win(); });
      FourD.events.on('death', function () { if (!ctx.state.playtesting && !ctx.registry.isEnabled('audio')) sfx.lose(); });
      FourD.events.on('cpu:contact', function () { if (!ctx.state.playtesting && !ctx.registry.isEnabled('audio')) sfx.hit(); });
    },

    api: {
      sfx: function () { return ctx.sfx; }
    }
  });
})(window);
