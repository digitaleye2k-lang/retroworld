/* RETRO WORLD shared sprite-effects player (explosions, fire, splashes).
   Sheets live in assets/fx/<name>.png as horizontal strips (see assets/fx/index.json):
     boom-small 32px×8 · boom-pop 48×8 · boom-spark 48×7 · boom-fire 64×8 · boom-cloud 80×48×12
     boom-burst 128×80×10 · boom-big 128×12 · boom-huge 192×22 · fireball 64×13 · flash-burst 48×17 · splash-water 64×7
   Usage in a canvas game:
     <script src="../../assets/rw-fx.js"></script>
     RWFX.preload(['boom-big','boom-small'])
     RWFX.spawn('boom-big', x, y, {size:140, fps:20, rot:0, alpha:1, below:false})  // world coords
     RWFX.update(dt)                       // seconds, once per frame (or pass nothing to use real time)
     RWFX.draw(ctx)                        // inside your world transform; RWFX.draw(ctx,{below:true}) for ground layer
     RWFX.ready('boom-big') -> true when the sheet has loaded (fall back to your own effect until then)
   New (pack 3): pixel-blast hit-big hit-white blood-hit star-burst ring-fire ring-electric vortex (Brackeys, CC0),
   real-explosion real-smoke-blast smoke-wisp real-fire (Brackeys flipbooks, webp, smooth),
   px-weaponhit px-magichit px-brightfire px-firespin px-freeze px-shield px-flamelash px-sunburn px-felspell px-magicspell (Free Pixel Effects, CC0).
   Pixel sheets are drawn crisp; webp flipbooks smooth. */
(function () {
  'use strict';
  if (window.RWFX) return;
  var cs = document.currentScript;
  var base = (cs && cs.src) ? cs.src.replace(/[^\/]*$/, '') + 'fx/' : 'assets/fx/';
  var META = {
    'boom-small': [32, 32, 8], 'boom-pop': [48, 48, 8], 'boom-spark': [48, 48, 7], 'boom-fire': [64, 64, 8],
    'boom-cloud': [80, 48, 12], 'boom-burst': [128, 80, 10], 'boom-big': [128, 128, 12], 'boom-huge': [192, 192, 22],
    'fireball': [64, 64, 13], 'flash-burst': [48, 48, 17], 'splash-water': [64, 64, 7],
    /* grid sheets: [frameW, frameH, frames, columns, ext, blend] */
    'pixel-blast': [128, 128, 27, 8, 'png', ''],
    'hit-big': [112, 111, 12, 8, 'png', ''],
    'hit-white': [72, 93, 14, 8, 'png', ''],
    'blood-hit': [69, 60, 25, 8, 'png', ''],
    'star-burst': [112, 104, 26, 8, 'png', ''],
    'ring-fire': [128, 129, 30, 8, 'png', ''],
    'ring-electric': [112, 112, 30, 8, 'png', ''],
    'vortex': [112, 113, 25, 8, 'png', ''],
    'real-explosion': [128, 128, 64, 8, 'webp', ''],
    'real-smoke-blast': [128, 128, 64, 8, 'webp', ''],
    'smoke-wisp': [96, 96, 64, 8, 'webp', ''],
    'real-fire': [96, 96, 64, 8, 'webp', 'lighter'],
    'px-weaponhit': [100, 100, 31, 10, 'png', ''],
    'px-magichit': [100, 100, 41, 10, 'png', ''],
    'px-brightfire': [100, 100, 61, 10, 'png', ''],
    'px-firespin': [100, 100, 61, 10, 'png', ''],
    'px-freeze': [100, 100, 86, 10, 'png', ''],
    'px-shield': [100, 100, 61, 10, 'png', ''],
    'px-flamelash': [100, 100, 46, 10, 'png', ''],
    'px-sunburn': [100, 100, 61, 10, 'png', ''],
    'px-felspell': [100, 100, 91, 10, 'png', ''],
    'px-magicspell': [100, 100, 75, 10, 'png', '']
  };
  /* retired sheets -> replacement [name, size scale]. boom-huge's middle frames are a solid square block. */
  /* retired sheets -> RETRO WORLD's own drawn explosion ('rw-blast', no image).
     [name, size scale]. boom-huge had solid-block frames; flash-burst and real-explosion read as muddy smudges. */
  var ALIAS = { 'boom-huge': ['rw-blast', 0.8], 'flash-burst': ['rw-blast', 0.9], 'real-explosion': ['rw-blast', 0.95] };
  META['rw-blast'] = [128, 128, 36, 0, 'proc', ''];   // 36 frames at 30fps = 1.2s, drawn in code
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function makeBlast(e) {
    var r = rnd(1 + Math.floor(Math.random() * 1e6)), P = [], S = [], i, a;
    for (i = 0; i < 9; i++) { a = r() * 6.283; P.push({ a: a, d: 0.05 + r() * 0.2, s: 0.45 + r() * 0.5, w: r() }); }
    for (i = 0; i < 26; i++) { a = r() * 6.283; S.push({ a: a, v: 0.55 + r() * 0.75, l: 0.06 + r() * 0.1, k: r() }); }
    e.bp = P; e.bs = S; e.fps = 30;
  }
  function drawBlast(ctx, e) {
    var T = Math.min(1, e.t / 1.2), R = e.size / 2, i, p, q, k, g, x, y, rr;
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    ctx.globalCompositeOperation = 'source-over';
    // smoke (late, drifts up, soft grey) — drawn first so fire glows over it
    if (T > 0.18) {
      k = (T - 0.18) / 0.82;
      for (i = 0; i < e.bp.length; i++) {
        p = e.bp[i]; x = Math.cos(p.a) * R * (p.d + 0.25) * ease(k); y = Math.sin(p.a) * R * (p.d + 0.2) * ease(k) - R * 0.35 * k;
        rr = R * p.s * (0.45 + 0.35 * k); g = ctx.createRadialGradient(x, y, 0, x, y, rr);
        var al = 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.15));
        g.addColorStop(0, 'rgba(70,66,80,' + al + ')'); g.addColorStop(1, 'rgba(50,48,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    // shockwave ring
    if (T < 0.45) {
      k = T / 0.45; ctx.strokeStyle = 'rgba(255,230,180,' + (0.7 * (1 - k)) + ')'; ctx.lineWidth = Math.max(1, R * 0.06 * (1 - k));
      ctx.beginPath(); ctx.arc(0, 0, R * (0.2 + 0.85 * ease(k)), 0, 6.283); ctx.stroke();
    }
    // fire puffs: white-hot -> yellow -> orange -> deep red, then cool off
    if (T < 0.75) {
      k = T / 0.75; var heat = 1 - k;
      for (i = 0; i < e.bp.length; i++) {
        p = e.bp[i]; var gk = ease(Math.min(1, k * 2.2));
        x = Math.cos(p.a) * R * p.d * 2.2 * gk; y = Math.sin(p.a) * R * p.d * 2.2 * gk - R * 0.12 * k;
        rr = R * p.s * (0.25 + 0.5 * gk) * (1 - 0.35 * k * k);
        g = ctx.createRadialGradient(x, y, 0, x, y, rr);
        var A = heat * heat;
        g.addColorStop(0, 'rgba(255,' + Math.round(200 + 55 * heat) + ',' + Math.round(120 + 135 * heat * heat) + ',' + A + ')');
        g.addColorStop(0.35, 'rgba(255,' + Math.round(120 + 90 * heat) + ',40,' + (0.8 * A) + ')');
        g.addColorStop(0.75, 'rgba(220,60,20,' + (0.45 * A) + ')');
        g.addColorStop(1, 'rgba(120,20,10,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill();
      }
    }
    // opening flash
    if (T < 0.14) {
      k = T / 0.14; rr = R * (0.3 + 0.5 * k); g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
      g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.283); ctx.fill();
    }
    // sparks: streaks that slow, fall a little and fade
    if (T < 0.8) {
      k = T / 0.8; ctx.lineCap = 'round';
      for (i = 0; i < e.bs.length; i++) {
        q = e.bs[i]; var dist = R * q.v * ease(k), grav = R * 0.25 * k * k;
        x = Math.cos(q.a) * dist; y = Math.sin(q.a) * dist + grav;
        var tl = R * q.l * (1 - k), tx = x - Math.cos(q.a) * tl, ty = y - Math.sin(q.a) * tl - grav * 0.15;
        ctx.strokeStyle = q.k > 0.5 ? 'rgba(255,240,170,' + (1 - k) + ')' : 'rgba(255,150,60,' + (1 - k) + ')';
        ctx.lineWidth = Math.max(1, R * 0.022 * (1 - k * 0.6));
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      }
    }
  }

  var img = {}, list = [], last = 0, MAX = 160;
  function load(n) {
    if (ALIAS[n]) n = ALIAS[n][0];
    if (META[n] && META[n][4] === 'proc') return null;
    if (img[n] || !META[n]) return img[n];
    var im = new Image(); im.decoding = 'async'; var m = META[n]; im.src = base + n + '.' + (m[4] || 'png'); img[n] = im; return im;
  }
  function ready(n) { if (ALIAS[n]) n = ALIAS[n][0]; if (META[n] && META[n][4] === 'proc') return true; var i = load(n); return !!(i && i.complete && i.naturalWidth); }
  function spawn(n, x, y, o) {
    o = o || {}; if (ALIAS[n]) { var a = ALIAS[n]; n = a[0]; if (o.size) { o = Object.assign({}, o, { size: o.size * a[1] }); } }
    var m = META[n]; if (!m) return null; load(n);
    if (list.length >= MAX) list.shift();
    var e = { n: n, x: x, y: y, t: -(o.delay || 0), fps: o.fps || 18, size: o.size || m[0], rot: o.rot || 0,
      alpha: o.alpha == null ? 1 : o.alpha, below: !!o.below, flip: !!o.flip, vx: o.vx || 0, vy: o.vy || 0, blend: o.blend || META[n][5] || '' };
    if (m[4] === 'proc') makeBlast(e);
    list.push(e); return e;
  }
  function update(dt) {
    if (dt == null) { var now = performance.now() / 1000; dt = last ? Math.min(0.1, now - last) : 0; last = now; }
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i]; e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.t * e.fps >= META[e.n][2]) list.splice(i, 1);
    }
  }
  function draw(ctx, o) {
    var below = !!(o && o.below);
    if (!list.length) return;
    var sm = ctx.imageSmoothingEnabled;
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (e.below !== below || e.t < 0) continue;
      var m = META[e.n];
      if (m[4] === 'proc') { ctx.save(); ctx.globalAlpha *= e.alpha; ctx.translate(e.x, e.y); if (e.rot) ctx.rotate(e.rot); drawBlast(ctx, e); ctx.restore(); continue; }
      var im = img[e.n]; if (!im || !im.complete || !im.naturalWidth) continue;
      var f = Math.min(m[2] - 1, Math.floor(e.t * e.fps)), w = e.size, h = e.size * m[1] / m[0];
      ctx.save(); ctx.imageSmoothingEnabled = m[4] === 'webp'; ctx.globalAlpha *= e.alpha; if (e.blend) ctx.globalCompositeOperation = e.blend;
      ctx.translate(e.x, e.y); if (e.rot) ctx.rotate(e.rot); if (e.flip) ctx.scale(-1, 1);
      var c = m[3] || m[2]; ctx.drawImage(im, (f % c) * m[0], Math.floor(f / c) * m[1], m[0], m[1], -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = sm;
  }
  function clear() { list.length = 0; }
  window.RWFX = { base: base, meta: META, preload: function (a) { (a || Object.keys(META)).forEach(load); return this; },
    ready: ready, spawn: spawn, update: update, draw: draw, clear: clear, get count() { return list.length; } };
})();
