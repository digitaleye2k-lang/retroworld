/* RETRO WORLD — recorded-sound upgrade for the classic cartridges.
   54 classic games share one synth sound engine: a global `SFX` object with named sounds
   (pickup, success, fail, jump, boom, mismatch, ...). This script wraps those methods so each
   one plays a real recording from the shared library (assets/sfx, 400 Sounds Pack) and falls back
   to the original synth sound while the sample is loading or if audio is unavailable.
   It respects each game's SFX on/off button (localStorage 'retroWorldSFX').
   Load after the game's own script:
     <script src="../../assets/rw-sfx.js"></script><script src="../../assets/rw-sfx-classic.js"></script> */
(function () {
  'use strict';
  if (window.__rwSfxClassic) return; window.__rwSfxClassic = 1;
  let S; try { S = SFX; } catch (e) { return; }           // the game's global const SFX
  if (!S || typeof S !== 'object' || !window.RWSFX) return;
  const game = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  const on = () => { try { return localStorage.getItem('retroWorldSFX') !== 'off'; } catch (e) { return true; } };

  // [sample name(s), volume, options]
  const BASE = {
    pickup: [['retro_coin', 'retro_coin2'], .32, { vary: .04, gap: .04 }],
    score: [['retro_coin3'], .26, { vary: .05, gap: .06 }],
    success: [['mus_8bit_chime_quick'], .42],
    line: [['mus_8bit_chime'], .38],
    fail: [['retro_hurt'], .42, { gap: .15 }],
    mismatch: [['ui_error'], .35, { gap: .1 }],
    jump: [['retro_jump_short'], .28, { vary: .05, gap: .05 }],
    boom: [b => b ? ['retro_explosion_large'] : ['retro_explosion_small', 'retro_explosion_quick'], .42, { vary: .06, gap: .05 }],
    cannon: [['retro_explosion_quick'], .38, { vary: .06, gap: .05 }],
    flip: [['ui_select1', 'ui_select2'], .3, { gap: .03 }]
  };
  // per-game flavour on top of the base set
  const FIGHT = { hit: [['punch1', 'punch2', 'punch3'], .45, { vary: .06, gap: .04 }] };
  const WATER = { pickup: [['water_drop', 'retro_coin'], .4, { vary: .06, gap: .05 }], fail: [['water_splashing'], .45, { gap: .3 }] };
  const BOARD = { flip: [['card1', 'card2', 'card3'], .45, { gap: .03 }], success: [['mus_vibraphone_chime'], .45], line: [['mus_vibraphone_chime_quick'], .42] };
  const ARMY = { cannon: [['retro_explosion_medium'], .42, { vary: .06, gap: .06 }], boom: [b => b ? ['retro_explosion_large'] : ['retro_explosion_medium', 'retro_explosion_small'], .45, { vary: .06, gap: .05 }] };
  const THEME = {
    'metro-brawler': FIGHT, 'shadow-duel': FIGHT, 'ninja-tower': { hit: FIGHT.hit },
    'fishing-quest': WATER, 'pearl-diver': WATER, 'river-escape': WATER, 'sub-hunter': { fail: WATER.fail },
    'memory-matrix': BOARD, 'word-tiles-mini': { flip: [['wood_drop_s', 'wood_pickup'], .45, { gap: .03 }], success: [['mus_xylophone_chime'], .45] },
    'key-quest': { pickup: [['keys', 'retro_coin'], .4, { gap: .05 }] },
    'tank-duel': ARMY, 'mech-titan': ARMY, 'castle-cannon': ARMY, 'catapult-crash': ARMY, 'missile-guard': ARMY, 'minefield-86': ARMY,
    'pixel-golf': { hit: [['ball_bounce1'], .45, { gap: .05 }], success: [['mus_steeldrums_chime'], .45] },
    'galactic-golf': { hit: [['ball_bounce2'], .45, { gap: .05 }], success: [['mus_synthbass_chime'], .45] },
    'neon-pinball': { hit: [['metal_blunt', 'glass_ping_small'], .32, { vary: .1, gap: .05 }] },
    'block-drop': { line: [['mus_8bit_chime_quick'], .4] },
    'frog-hop': { jump: [['boing'], .25, { vary: .1, gap: .05 }] },
    'sky-flapper': { jump: [['whoosh_soft1', 'whoosh_soft2'], .3, { vary: .08, gap: .05 }] }
  };
  const MAP = Object.assign({}, BASE, THEME[game] || {});
  const names = [];
  Object.values(MAP).forEach(m => { if (Array.isArray(m[0])) names.push(...m[0]); else { names.push(...m[0](true), ...m[0](false)); } });
  let warm = false;
  function warmUp() { if (warm) return; warm = true; try { RWSFX.preload([...new Set(names)]); } catch (e) {} }
  addEventListener('pointerdown', warmUp, { once: true, passive: true }); addEventListener('keydown', warmUp, { once: true }); addEventListener('touchstart', warmUp, { once: true, passive: true });
  setTimeout(warmUp, 1500);

  Object.keys(MAP).forEach(k => {
    const orig = S[k]; if (typeof orig !== 'function') return;
    const [src, vol, opt] = MAP[k];
    S[k] = function () {
      if (on()) {
        const list = typeof src === 'function' ? src.apply(null, arguments) : src;
        const n = list[(Math.random() * list.length) | 0];
        if (RWSFX.play(n, Object.assign({ vol }, opt || {}))) return;
      }
      return orig.apply(this, arguments);
    };
  });
})();
