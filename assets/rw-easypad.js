/* RETRO WORLD — Easy Controls: one big, adjustable on-screen gamepad for every game on phones and tablets.
   It works as a virtual gamepad: rw-padbridge.js turns it into key presses for keyboard games, and games with
   built-in controller support read it straight from navigator.getGamepads() inside their frame.
   Options (saved per device): on per game or for all games, D-pad or joystick, 2 / 4 / 6 buttons, size,
   see-through level, left-handed swap, vibration, and drag-to-move layout.
   Inside the Retro World Android app (window.RWNative) it also offers rotation, keep screen on, full screen,
   text size and clear cache. */
(function () {
  'use strict';
  if (window.RWEasyPad || window.RETROWORLD_TV_DEVICE) return;
  var ua = navigator.userAgent || '';
  var isApp = /RetroWorldApp/.test(ua);
  var touchDev = isApp || (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window;
  var N = window.RWNative || null;
  var KEY = 'rw_easypad_v1';
  var D = { all: false, games: {}, style: 'dpad', btns: 4, size: 100, alpha: 55, left: false, haptic: 1, posL: null, posR: null, tip: 0 };
  var S = (function () { try { return Object.assign({}, D, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, D); } })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- virtual gamepad ---------- */
  var vbtn = []; for (var i = 0; i < 17; i++) vbtn.push({ pressed: false, touched: false, value: 0 });
  var vpad = { id: 'Retro World Easy Controls (STANDARD GAMEPAD)', index: 3, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: vbtn, timestamp: 0, vibrationActuator: null };
  var live = false;   // overlay showing for the current game
  function setBtn(i, on) { var b = vbtn[i]; if (b.pressed === on) return; b.pressed = b.touched = on; b.value = on ? 1 : 0; vpad.timestamp = performance.now(); if (on) buzz(); }
  function clearPad() { vbtn.forEach(function (b) { b.pressed = b.touched = false; b.value = 0; }); vpad.axes[0] = vpad.axes[1] = 0; vpad.timestamp = performance.now(); }
  function patchNav(nav) {
    try {
      if (!nav || nav.__rwEasy) return; var real = nav.getGamepads ? nav.getGamepads.bind(nav) : function () { return []; };
      Object.defineProperty(nav, 'getGamepads', { configurable: true, value: function () {
        var r = []; try { r = Array.prototype.slice.call(real() || []); } catch (e) {}
        if (!live) return r; var hasReal = r.some(Boolean); return hasReal ? r : [vpad, null, null, null];
      } });
      nav.__rwEasy = 1;
    } catch (e) {}
  }
  patchNav(navigator);
  function buzz(ms) {
    if (!S.haptic) return; var t = ms || (S.haptic === 2 ? 28 : 12);
    try { if (N && N.vibrate) N.vibrate(t); else if (navigator.vibrate) navigator.vibrate(t); } catch (e) {}
  }

  /* ---------- helpers for the current game ---------- */
  function frame() { var f = document.getElementById('gameframe'); return f && document.body.classList.contains('game-active') ? f : null; }
  function gameName() { var f = frame(); try { if (!f) return ''; var u = (f.src || '').split('?')[0].split('#')[0], m = u.match(/\/games\/([^\/]+)\/[^\/]*$/); if (m && m[1] !== 'cartridges') return m[1] + '.html'; return u.split('/').pop(); } catch (e) { return ''; } }
  var AUTO_ON = { 'stick-ops.html': 1 }; // games with no touch controls of their own
  /* In the Android app: landscape games turn the phone sideways while they're open (only when rotation is on Auto). */
  var LAND = {};
  ['gun-fu','stick-fury','last-stand','ghostblade','neon-runner','stick-ops','hellbyte-93','sandblade-1990','ring-king',
   'jungle-gunship','lonely-universe','rock-blaster','neon-rift','neon-rift-2','dead-ground','shadow-protocol','silent-wire','breakout-45','zerotorque',
   'iron-veil','block-rig','block-rig-3d'].forEach(function (n) { LAND[n + '.html'] = 1; });
  var turned = false;
  function orientTick() {
    if (!N || !N.setGameOrientation) return;
    var n = gameName(), pref = 'auto';
    try { pref = N.getOrientation ? N.getOrientation() : 'auto'; } catch (e) {}
    var want = !!(n && LAND[n] && pref === 'auto');
    if (want && !turned) { turned = true; try { N.setGameOrientation('landscape'); } catch (e) {} }
    else if (!want && turned) { turned = false; try { N.setGameOrientation(''); } catch (e) {} }
  }
  if (N) setInterval(orientTick, 600);
  function isPointerGame(n) { var P = window.RWPadBridge && RWPadBridge.pointer; if (!P) return false; return P.has(n) || P.has(n.replace(/\.html$/, '')); }
  function wantedFor(n) { if (!n) return false; if (S.games[n] === 1) return true; if (S.games[n] === 0) return false; if (AUTO_ON[n]) return true; return S.all && !isPointerGame(n); }
  function patchFrame() {
    var f = frame(); if (!f) return;
    try { var w = f.contentWindow; if (!w) return; patchNav(w.navigator);
      if (live && !w.__rwEasyAnnounced) { w.__rwEasyAnnounced = 1; var ev = new w.Event('gamepadconnected'); Object.defineProperty(ev, 'gamepad', { value: vpad }); w.dispatchEvent(ev); }
    } catch (e) {}
  }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '#rwEP{position:fixed;inset:0;z-index:2147482000;pointer-events:none;display:none;touch-action:none;-webkit-user-select:none;user-select:none}',
    '#rwEP.on{display:block}',
    '#rwEP .ep{position:absolute;pointer-events:auto;touch-action:none}',
    '#rwEP .dp{width:150px;height:150px;border-radius:50%;background:rgba(10,12,24,.55);border:2px solid rgba(255,255,255,.28)}',
    '#rwEP .dp i{position:absolute;width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:900 20px system-ui;font-style:normal;transition:background .05s}',
    '#rwEP .dp i.on{background:rgba(0,229,255,.75);border-color:#fff}',
    '#rwEP .dp .u{left:50px;top:6px}#rwEP .dp .d{left:50px;bottom:6px}#rwEP .dp .l{left:6px;top:50px}#rwEP .dp .r{right:6px;top:50px}',
    '#rwEP .st{width:150px;height:150px;border-radius:50%;background:rgba(10,12,24,.5);border:2px solid rgba(255,255,255,.3)}',
    '#rwEP .st b{position:absolute;left:45px;top:45px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid #fff;box-shadow:0 0 14px rgba(0,229,255,.6)}',
    '#rwEP .bt{width:170px;height:170px}',
    '#rwEP .bt i{position:absolute;width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:900 22px system-ui;font-style:normal;color:#fff;border:3px solid rgba(255,255,255,.5);text-shadow:0 2px 0 rgba(0,0,0,.4);transition:transform .05s}',
    '#rwEP .bt i.on{transform:scale(.88);filter:brightness(1.5)}',
    '#rwEP .bt .A{background:rgba(46,204,113,.78)}#rwEP .bt .B{background:rgba(231,76,60,.78)}#rwEP .bt .X{background:rgba(52,152,219,.78)}#rwEP .bt .Y{background:rgba(241,196,15,.82);color:#222}',
    '#rwEP .bt .L,#rwEP .bt .R{width:58px;height:34px;border-radius:12px;font-size:15px;background:rgba(120,120,150,.75)}',
    '#rwEP .mid{position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:10px;pointer-events:auto}',
    '#rwEP .mid button,#rwEPbtn{border:2px solid rgba(255,255,255,.45);background:rgba(10,12,24,.72);color:#fff;font:800 12px system-ui;border-radius:16px;padding:7px 12px;letter-spacing:.5px}',
    '#rwEP.edit .ep{outline:3px dashed #ffe85c;outline-offset:6px;cursor:move}',
    '#rwEP.edit .mid{display:none}',
    '#rwEPedit{position:fixed;left:50%;top:calc(60px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482100;background:#ffe85c;color:#111;font:800 13px system-ui;border-radius:14px;padding:10px 14px;display:none;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.5)}',
    '#rwEPedit button{border:0;border-radius:10px;padding:7px 12px;font:900 12px system-ui;background:#111;color:#fff}',
    '#rwEPbtn{position:fixed;z-index:2147482050;left:calc(10px + env(safe-area-inset-left));top:calc(54px + env(safe-area-inset-top));display:none;font-size:13px;padding:8px 12px;box-shadow:0 4px 18px rgba(0,0,0,.45)}',
    '#rwEPbtn.on{border-color:#00e5ff;color:#00e5ff}',
    '#rwEPtip{position:fixed;z-index:2147482060;left:calc(10px + env(safe-area-inset-left));top:calc(96px + env(safe-area-inset-top));max-width:240px;background:#00e5ff;color:#00222a;font:700 12.5px system-ui;padding:9px 12px;border-radius:12px;display:none;box-shadow:0 6px 24px rgba(0,0,0,.4)}',
    '#rwEPs{position:fixed;inset:0;z-index:2147482200;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center}',
    '#rwEPs.on{display:flex}',
    '#rwEPs .sh{background:#14161d;color:#eceef5;width:min(560px,100%);max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));font:14px system-ui;box-shadow:0 -10px 40px rgba(0,0,0,.5)}',
    '@media (orientation:landscape) and (min-width:640px){#rwEPs{align-items:center}#rwEPs .sh{border-radius:22px;max-height:92vh}}',
    '#rwEPs h3{margin:0 0 2px;font-size:19px}#rwEPs h4{margin:18px 0 8px;font-size:12px;letter-spacing:1.5px;color:#7fe7ff;text-transform:uppercase}',
    '#rwEPs .sub{color:#9aa0b6;font-size:12.5px;margin-bottom:6px}',
    '#rwEPs .rw{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #232633}',
    '#rwEPs .rw b{display:block;font-size:14px}#rwEPs .rw small{display:block;color:#9aa0b6;font-size:12px;margin-top:2px}',
    '#rwEPs .seg{display:flex;background:#20232e;border-radius:12px;padding:3px;gap:3px;flex:none}',
    '#rwEPs .seg button{border:0;background:none;color:#cfd3e2;font:700 12.5px system-ui;padding:7px 10px;border-radius:9px;white-space:nowrap}',
    '#rwEPs .seg button.on{background:#00e5ff;color:#00222a}',
    '#rwEPs .tg{width:50px;height:30px;border-radius:15px;background:#3a3e4e;position:relative;flex:none;border:0}',
    '#rwEPs .tg::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s}',
    '#rwEPs .tg.on{background:#00c2db}#rwEPs .tg.on::after{left:23px}',
    '#rwEPs input[type=range]{width:150px;accent-color:#00e5ff;flex:none}',
    '#rwEPs .val{min-width:44px;text-align:right;color:#7fe7ff;font-weight:800;font-size:12.5px}',
    '#rwEPs .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
    '#rwEPs .acts button{flex:1 1 140px;border:0;border-radius:14px;padding:12px;font:800 13px system-ui;background:#252938;color:#fff}',
    '#rwEPs .acts .pri{background:#00e5ff;color:#00222a}',
    '#rwEPs .x{float:right;border:0;background:#252938;color:#fff;width:34px;height:34px;border-radius:50%;font:900 16px system-ui}',
    '#rwEPs .ver{color:#6d7390;font-size:11.5px;margin-top:14px;text-align:center}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- overlay ---------- */
  var ov = document.createElement('div'); ov.id = 'rwEP'; ov.setAttribute('aria-hidden', 'true');
  var gBtn = document.createElement('button'); gBtn.id = 'rwEPbtn'; gBtn.type = 'button'; gBtn.textContent = '🎮 Easy controls';
  var tip = document.createElement('div'); tip.id = 'rwEPtip';
  var editBar = document.createElement('div'); editBar.id = 'rwEPedit'; editBar.innerHTML = '<span>Drag the controls where you like</span><button type="button" data-e="reset">Reset</button><button type="button" data-e="done">Done</button>';
  var sheet = document.createElement('div'); sheet.id = 'rwEPs'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Controls and app settings');
  function mount() { if (ov.parentNode) return; document.body.appendChild(ov); document.body.appendChild(gBtn); document.body.appendChild(tip); document.body.appendChild(editBar); document.body.appendChild(sheet); }

  var L, R, MID;
  function build() {
    ov.innerHTML = '';
    var k = S.size / 100;
    L = document.createElement('div'); L.className = 'ep ' + (S.style === 'stick' ? 'st' : 'dp');
    if (S.style === 'stick') L.innerHTML = '<b></b>'; else L.innerHTML = '<i class="u">▲</i><i class="d">▼</i><i class="l">◀</i><i class="r">▶</i>';
    R = document.createElement('div'); R.className = 'ep bt';
    var h = '';
    if (S.btns === 2) h = '<i class="A" data-b="0" style="left:96px;top:70px">A</i><i class="B" data-b="1" style="left:22px;top:94px">B</i>';
    else h = '<i class="Y" data-b="3" style="left:54px;top:0">Y</i><i class="X" data-b="2" style="left:0;top:54px">X</i><i class="B" data-b="1" style="left:108px;top:54px">B</i><i class="A" data-b="0" style="left:54px;top:108px">A</i>';
    if (S.btns === 6) h += '<i class="L" data-b="4" style="left:-70px;top:-40px">L</i><i class="R" data-b="5" style="left:118px;top:-48px">R</i>';
    R.innerHTML = h;
    [L, R].forEach(function (el) { el.style.transform = 'scale(' + k + ')'; el.style.opacity = Math.max(.15, S.alpha / 100); });
    MID = document.createElement('div'); MID.className = 'mid';
    MID.innerHTML = '<button type="button" data-m="start">⏸ Pause</button><button type="button" data-m="set">⚙ Settings</button>';
    ov.appendChild(L); ov.appendChild(R); ov.appendChild(MID);
    place(); wire();
  }
  function place() {
    var k = S.size / 100, vw = innerWidth, vh = innerHeight, m = 18;
    var lw = 150 * k, bw = 170 * k;
    var dl = S.posL || null, dr = S.posR || null;
    var left = { x: m + 8, y: vh - lw - m - 46 }, right = { x: vw - bw - m - 8, y: vh - bw - m - 40 };
    if (S.left) { var t = left; left = { x: vw - lw - m - 8, y: t.y }; right = { x: m + 8, y: right.y }; }
    if (dl) left = { x: dl[0] * vw, y: dl[1] * vh }; if (dr) right = { x: dr[0] * vw, y: dr[1] * vh };
    left.x = Math.max(0, Math.min(vw - lw, left.x)); left.y = Math.max(40, Math.min(vh - lw, left.y));
    right.x = Math.max(0, Math.min(vw - bw, right.x)); right.y = Math.max(40, Math.min(vh - bw, right.y));
    L.style.transformOrigin = R.style.transformOrigin = '0 0';
    L.style.left = left.x + 'px'; L.style.top = left.y + 'px'; R.style.left = right.x + 'px'; R.style.top = right.y + 'px';
  }

  /* ---------- touch handling ---------- */
  var editing = false;
  function wire() {
    // directions: D-pad (8-way, slide between arrows) or analog stick
    var dirPtr = null;
    function dirFrom(e) {
      var r = L.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = e.clientX - cx, dy = e.clientY - cy, rad = r.width / 2;
      if (S.style === 'stick') {
        var m = Math.hypot(dx, dy), lim = rad * .62; if (m > lim) { dx *= lim / m; dy *= lim / m; }
        vpad.axes[0] = +(dx / lim).toFixed(3); vpad.axes[1] = +(dy / lim).toFixed(3); vpad.timestamp = performance.now();
        var kn = L.firstChild; kn.style.transform = 'translate(' + dx / (S.size / 100) + 'px,' + dy / (S.size / 100) + 'px)';
        var on = { 12: vpad.axes[1] < -.5, 13: vpad.axes[1] > .5, 14: vpad.axes[0] < -.5, 15: vpad.axes[0] > .5 };
        for (var b in on) vbtn[b].pressed = vbtn[b].touched = on[b], vbtn[b].value = on[b] ? 1 : 0;
        return;
      }
      var dead = rad * .18, up = dy < -dead && Math.abs(dy) > Math.abs(dx) * .45, dn = dy > dead && Math.abs(dy) > Math.abs(dx) * .45, lf = dx < -dead && Math.abs(dx) > Math.abs(dy) * .45, rt = dx > dead && Math.abs(dx) > Math.abs(dy) * .45;
      setBtn(12, up); setBtn(13, dn); setBtn(14, lf); setBtn(15, rt);
      L.querySelector('.u').classList.toggle('on', up); L.querySelector('.d').classList.toggle('on', dn); L.querySelector('.l').classList.toggle('on', lf); L.querySelector('.r').classList.toggle('on', rt);
    }
    function dirEnd() {
      dirPtr = null; [12, 13, 14, 15].forEach(function (b) { setBtn(b, false); }); vpad.axes[0] = vpad.axes[1] = 0;
      if (S.style === 'stick') L.firstChild.style.transform = ''; else L.querySelectorAll('i').forEach(function (i) { i.classList.remove('on'); });
    }
    L.addEventListener('pointerdown', function (e) { if (editing) return dragStart(e, L, 'posL'); e.preventDefault(); dirPtr = e.pointerId; try { L.setPointerCapture(e.pointerId); } catch (x) {} if (S.style === 'stick') buzz(); dirFrom(e); });
    L.addEventListener('pointermove', function (e) { if (editing || e.pointerId !== dirPtr) return; dirFrom(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { L.addEventListener(t, function (e) { if (e.pointerId === dirPtr) dirEnd(); }); });
    // face buttons: every finger presses the nearest button, and can roll onto another
    var fingers = {};
    var bEls = Array.prototype.slice.call(R.querySelectorAll('i'));
    function nearest(e) { var best = null, bd = 1e9; bEls.forEach(function (el) { var r = el.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)); if (d < bd && d < r.width * .95) { bd = d; best = el; } }); return best; }
    function refresh() { var down = {}; for (var p in fingers) if (fingers[p]) down[fingers[p].dataset.b] = 1; bEls.forEach(function (el) { var on = !!down[el.dataset.b]; el.classList.toggle('on', on); setBtn(+el.dataset.b, on); }); }
    R.addEventListener('pointerdown', function (e) { if (editing) return dragStart(e, R, 'posR'); e.preventDefault(); try { R.setPointerCapture(e.pointerId); } catch (x) {} fingers[e.pointerId] = nearest(e); refresh(); });
    R.addEventListener('pointermove', function (e) { if (editing || !(e.pointerId in fingers)) return; var n = nearest(e); if (n !== fingers[e.pointerId]) { fingers[e.pointerId] = n; refresh(); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { R.addEventListener(t, function (e) { if (e.pointerId in fingers) { delete fingers[e.pointerId]; refresh(); } }); });
    MID.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m === 'start') { setBtn(9, true); setTimeout(function () { setBtn(9, false); }, 140); }
      if (b.dataset.m === 'set') openSettings();
    });
  }
  // edit mode: drag clusters, saved as screen fractions
  var drag = null;
  function dragStart(e, el, key) { e.preventDefault(); var r = el.getBoundingClientRect(); drag = { el: el, key: key, dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
  document.addEventListener('pointermove', function (e) { if (!drag || e.pointerId !== drag.id) return; var x = e.clientX - drag.dx, y = e.clientY - drag.dy; drag.el.style.left = x + 'px'; drag.el.style.top = y + 'px'; });
  document.addEventListener('pointerup', function (e) { if (!drag || e.pointerId !== drag.id) return; var r = drag.el.getBoundingClientRect(); S[drag.key] = [r.left / innerWidth, r.top / innerHeight]; save(); drag = null; buzz(10); });
  function startEdit() { editing = true; closeSettings(); show(true); ov.classList.add('edit'); editBar.style.display = 'flex'; }
  editBar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.e === 'reset') { S.posL = S.posR = null; save(); place(); } else { editing = false; ov.classList.remove('edit'); editBar.style.display = 'none'; place(); sync(); } });

  /* ---------- show / hide per game ---------- */
  var lastGame = '';
  function show(on) {
    live = on; ov.classList.toggle('on', on); if (!on) clearPad(); else { if (!L) build(); patchFrame(); }
    gBtn.classList.toggle('on', on); gBtn.textContent = on ? '🎮 Easy controls: ON' : '🎮 Easy controls';
  }
  function sync() {
    mount();
    var inGame = !!frame(), n = gameName();
    // Games with their own complete touch controls don't need (and would be covered by) the Easy controls button
    var ownTouch = false; try { ownTouch = /\/games\/(plus|pocket-five|golden-five|mono-five|solitaire-five|iron-veil|neon-runner|zerotorque)\//.test(frame().src || ''); } catch (e) {}
    gBtn.style.display = inGame && touchDev && !editing && !ownTouch ? 'block' : 'none';
    if (inGame) { try { var fr = frame().getBoundingClientRect(); gBtn.style.top = Math.max(8, fr.top + 8) + 'px'; gBtn.style.left = Math.max(8, fr.left + 8) + 'px'; tip.style.top = Math.max(50, fr.top + 50) + 'px'; } catch (e) {} }
    if (!inGame) { if (live) show(false); tip.style.display = 'none'; lastGame = ''; return; }
    if (n !== lastGame) { lastGame = n; if (L) build(); show(wantedFor(n)); if (!S.tip && touchDev && !ownTouch) { S.tip = 1; save(); tip.textContent = 'New: tap 🎮 for big, easy controls you can resize and move. Turn it on for any game.'; tip.style.display = 'block'; setTimeout(function () { tip.style.display = 'none'; }, 6500); } }
    if (live) patchFrame();
  }
  gBtn.addEventListener('click', function () { var n = gameName(); if (!n) return; var on = !live; S.games[n] = on ? 1 : 0; save(); show(on); tip.style.display = 'none'; buzz(15); if (on && !S.seenSet) { S.seenSet = 1; save(); openSettings(); } });
  function watch() {
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    var f = document.getElementById('gameframe'); if (f) f.addEventListener('load', function () { var w; try { w = f.contentWindow; if (w) w.__rwEasyAnnounced = 0; } catch (e) {} setTimeout(sync, 60); });
    addEventListener('resize', function () { if (L) place(); });
    setInterval(sync, 1500);
    sync();
  }

  /* ---------- settings sheet ---------- */
  function nget(fn, d) { try { return N && N[fn] ? N[fn]() : d; } catch (e) { return d; } }
  function seg(id, opts, cur) { return '<div class="seg" data-seg="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function row(t, sub, ctl) { return '<div class="rw"><div><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + ctl + '</div>'; }
  function tg(id, on) { return '<button type="button" class="tg' + (on ? ' on' : '') + '" data-tg="' + id + '" role="switch" aria-checked="' + !!on + '"></button>'; }
  function rng(id, min, max, step, v, unit) { return '<div style="display:flex;align-items:center;gap:8px"><input type="range" data-rg="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '"><span class="val" data-val="' + id + '">' + v + unit + '</span></div>'; }
  function openSettings() {
    mount();
    var n = gameName(), inGame = !!n, cur = inGame ? wantedFor(n) : false;
    var h = '<button class="x" type="button" data-x aria-label="Close">✕</button><h3>🎮 Controls &amp; app settings</h3><div class="sub">Big on-screen gamepad that works in every game. Changes save on this device.</div>';
    h += '<h4>Easy controls</h4>';
    if (inGame) h += row('Use in this game', 'Turn off if the game\'s own touch buttons suit you better', tg('this', cur));
    h += row('Use in every game', 'Switch on automatically when a game starts', tg('all', S.all));
    h += row('Movement', 'Arrows, or a thumb stick for smooth steering', seg('style', [['dpad', '✚ D-pad'], ['stick', '◎ Stick']], S.style));
    h += row('Buttons', 'Fewer buttons are easier to hit', seg('btns', [[2, '2'], [4, '4'], [6, '4 + L/R']], S.btns));
    h += row('Size', '', rng('size', 60, 160, 5, S.size, '%'));
    h += row('See-through', 'Lower shows more of the game', rng('alpha', 20, 100, 5, S.alpha, '%'));
    h += row('Left-handed', 'Buttons on the left, movement on the right', tg('left', S.left));
    h += row('Vibration', 'A small buzz when you press', seg('haptic', [[0, 'Off'], [1, 'Light'], [2, 'Strong']], S.haptic));
    h += '<div class="acts"><button type="button" data-a="edit" class="pri">✥ Move controls</button><button type="button" data-a="reset">↺ Reset controls</button></div>';
    if (N) {
      h += '<h4>App</h4>';
      h += row('Screen rotation', '', seg('orient', [['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], nget('getOrientation', 'auto')));
      h += row('Full screen', 'Hide the phone\'s status and navigation bars', tg('immersive', nget('getImmersive', true)));
      h += row('Keep screen on', 'Stop the screen dimming while you play', tg('keepOn', nget('getKeepScreenOn', true)));
      h += row('Text size', 'Menus and game descriptions', rng('zoom', 80, 140, 5, nget('getTextZoom', 100), '%'));
      h += '<div class="acts"><button type="button" data-a="cache">🧹 Clear cache &amp; reload</button>'
        + (nget('isPrivacyOptionsRequired', false) ? '<button type="button" data-a="privacy">🛡 Privacy &amp; ad choices</button>' : '')
        + (N.openStore && nget('isFromPlay', false) ? '<button type="button" data-a="rate">⭐ Rate the app</button>' : '') + '</div>';
      h += '<div class="ver">Retro World app ' + nget('getVersion', '') + '</div>';
    } else if (isApp) h += '<div class="ver">Update the Retro World app for rotation, full screen and text size options.</div>';
    sheet.innerHTML = '<div class="sh">' + h + '</div>'; sheet.classList.add('on');
  }
  function closeSettings() { sheet.classList.remove('on'); }
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet || e.target.closest('[data-x]')) { closeSettings(); return; }
    var t = e.target.closest('[data-tg],[data-seg] button,[data-a]'); if (!t) return;
    buzz(10);
    if (t.dataset.tg) {
      var on = !t.classList.contains('on'); t.classList.toggle('on', on); t.setAttribute('aria-checked', on);
      var id = t.dataset.tg;
      if (id === 'this') { S.games[gameName()] = on ? 1 : 0; show(on); }
      else if (id === 'all') { S.all = on; if (frame()) show(wantedFor(gameName())); }
      else if (id === 'left') { S.left = on; S.posL = S.posR = null; if (L) place(); }
      else if (id === 'immersive') { try { N.setImmersive(on); } catch (x) {} }
      else if (id === 'keepOn') { try { N.setKeepScreenOn(on); } catch (x) {} }
      save(); return;
    }
    if (t.parentNode.dataset && t.parentNode.dataset.seg) {
      var sg = t.parentNode.dataset.seg, v = t.dataset.v;
      t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); });
      if (sg === 'orient') { try { N.setOrientation(v); } catch (x) {} return; }
      S[sg] = sg === 'style' ? v : +v; save(); if (L) build(); if (live) show(true); return;
    }
    var a = t.dataset.a;
    if (a === 'edit') { if (!frame()) { closeSettings(); alert('Start a game first, then tap ⚙ Settings → Move controls.'); return; } startEdit(); }
    if (a === 'reset') { var keep = { games: S.games, all: S.all, tip: S.tip, seenSet: S.seenSet }; S = Object.assign({}, D, keep); save(); if (L) build(); openSettings(); }
    if (a === 'cache') { try { N.clearCache(); } catch (x) { location.reload(); } }
    if (a === 'privacy') { try { N.showPrivacyOptions(); } catch (x) {} }
    if (a === 'rate') { try { N.openStore(); } catch (x) {} }
  });
  sheet.addEventListener('input', function (e) {
    var r = e.target.closest('[data-rg]'); if (!r) return; var id = r.dataset.rg, v = +r.value;
    var lab = sheet.querySelector('[data-val="' + id + '"]'); if (lab) lab.textContent = v + '%';
    if (id === 'zoom') { try { N.setTextZoom(v); } catch (x) {} return; }
    S[id] = v; save(); if (L) build();
  });

  window.RWEasyPad = { settings: openSettings, pad: vpad, get on() { return live; }, toggle: function () { gBtn.click(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
