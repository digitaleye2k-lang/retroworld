/* RETRO WORLD — trophy backgrounds.
   Extra animated backgrounds themed on the games. Each one is locked until the active profile has
   earned a trophy from that game. Hooks into the background engine in index.html:
     RWBG.has(mode) · RWBG.init(mode,w,h,mobile) -> data · RWBG.draw(mode,ctx,dt,data,w,h)
   The engine calls these; this file also adds the options to #bgSelect and keeps the locks in sync. */
(function () {
  'use strict';
  if (window.RWBG) return;
  const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), W = () => innerWidth, H = () => innerHeight;
  const cssVar = (n, f) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f);
  function fade(c, a, col) { c.fillStyle = col || 'rgba(2,2,10,' + a + ')'; c.fillRect(0, 0, W(), H()); }
  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s, y - s * .4, x - s * .45, y - s * 1.05, x, y - s * .45); c.bezierCurveTo(x + s * .45, y - s * 1.05, x + s, y - s * .4, x, y + s * .35); c.fill(); }
  function star(c, x, y, r) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function fish(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 11, 7, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(8, 0); c.lineTo(17, -7); c.lineTo(17, 7); c.closePath(); c.fill(); c.fillStyle = 'rgba(10,10,30,.8)'; c.beginPath(); c.arc(-6, -1.5, 1.8, 0, TAU); c.fill(); c.restore(); }
  function paw(c, x, y, s) { c.beginPath(); c.ellipse(x, y, 7 * s, 6 * s, 0, 0, TAU); c.fill(); for (const [ox, oy] of [[-7, -7], [-2.5, -11], [2.5, -11], [7, -7]]) { c.beginPath(); c.arc(x + ox * s, y + oy * s, 2.6 * s, 0, TAU); c.fill(); } }

  /* ---------------- the backgrounds ---------------- */
  const FX = [
    { id: 'kitty', name: 'KITTY SKY', game: 'Kitty Climb', trophy: 'kc_roof',
      init(w, h, m) { return { cl: Array.from({ length: m ? 5 : 9 }, () => ({ x: R(-100, w), y: R(0, h), s: R(.6, 1.6), v: R(8, 20) })),
        it: Array.from({ length: m ? 14 : 26 }, () => ({ x: R(0, w), y: R(0, h), v: R(14, 34), r: R(0, TAU), k: Math.random() < .55 ? 'f' : Math.random() < .5 ? 'p' : 'h', s: R(.7, 1.4) })) }; },
      draw(c, dt, d, w, h) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(60,40,110,.9)'); g.addColorStop(1, 'rgba(150,70,120,.9)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const q of d.cl) { q.x += q.v * dt; if (q.x > w + 120) { q.x = -160; q.y = R(0, h); } c.fillStyle = 'rgba(255,220,240,.16)'; c.beginPath(); c.arc(q.x, q.y, 30 * q.s, 0, TAU); c.arc(q.x + 32 * q.s, q.y - 12 * q.s, 38 * q.s, 0, TAU); c.arc(q.x + 70 * q.s, q.y, 28 * q.s, 0, TAU); c.fill(); }
        for (const q of d.it) { q.y -= q.v * dt; q.r += dt; if (q.y < -30) { q.y = h + 30; q.x = R(0, w); } const x = q.x + Math.sin(q.r) * 14;
          if (q.k === 'f') fish(c, x, q.y, q.s, 'rgba(130,215,255,.85)'); else if (q.k === 'p') { c.fillStyle = 'rgba(255,200,225,.55)'; paw(c, x, q.y, q.s); } else { c.fillStyle = 'rgba(255,140,180,.7)'; heart(c, x, q.y, 8 * q.s); } }
      } },
    { id: 'rift', name: 'NEON RIFT PULSE', game: 'Neon Rift', trophy: 'nr_w4',
      init() { return { t: 0, rings: [] }; },
      draw(c, dt, d, w, h) {
        d.t += dt; const beat = 60 / 128, ph = (d.t % beat) / beat, cx = w / 2, cy = h / 2, cyan = cssVar('--cyan', '#00ffff'), mag = cssVar('--mag', '#ff2bd6');
        fade(c, .2); if (ph < dt / beat * 1.01 || !d.rings.length) d.rings.push({ r: 20, n: 3 + ((d.t / beat) | 0) % 4, rot: d.t });
        for (const g of d.rings) { g.r += dt * Math.max(w, h) * .45; g.rot += dt * .6; const a = Math.max(0, 1 - g.r / Math.max(w, h) * 1.2);
          c.strokeStyle = (g.n % 2 ? cyan : mag); c.globalAlpha = a * .7; c.lineWidth = 2 + (1 - ph) * 3; c.beginPath();
          for (let k = 0; k <= g.n; k++) { const an = g.rot + k / g.n * TAU; k ? c.lineTo(cx + Math.cos(an) * g.r, cy + Math.sin(an) * g.r) : c.moveTo(cx + Math.cos(an) * g.r, cy + Math.sin(an) * g.r); } c.stroke(); }
        c.globalAlpha = 1; d.rings = d.rings.filter(g => g.r < Math.max(w, h) * .9);
        c.fillStyle = cyan; c.globalAlpha = .25 * (1 - ph); c.beginPath(); c.arc(cx, cy, 30 + 30 * (1 - ph), 0, TAU); c.fill(); c.globalAlpha = 1;
      } },
    { id: 'blackhole', name: 'BLACK HOLE', game: 'Lonely Universe', trophy: 'lu_score',
      init(w, h, m) { return { s: Array.from({ length: m ? 160 : 320 }, () => ({ a: R(0, TAU), r: R(40, Math.max(w, h) * .75), v: R(.2, 1) })) }; },
      draw(c, dt, d, w, h) {
        fade(c, .25); const cx = w * .5, cy = h * .45;
        for (const p of d.s) { p.a += dt * p.v * 60 / Math.max(30, p.r); p.r -= dt * (12 + 900 / p.r); if (p.r < 26) { p.r = R(Math.max(w, h) * .4, Math.max(w, h) * .75); p.a = R(0, TAU); }
          const x = cx + Math.cos(p.a) * p.r, y = cy + Math.sin(p.a) * p.r * .55, hot = Math.min(1, 140 / p.r);
          c.fillStyle = 'rgba(' + (180 + hot * 75 | 0) + ',' + (160 + hot * 40 | 0) + ',' + (255 - hot * 120 | 0) + ',' + (.35 + hot * .5) + ')'; c.fillRect(x, y, 1.6 + hot * 2, 1.6 + hot * 2); }
        const g = c.createRadialGradient(cx, cy, 10, cx, cy, 70); g.addColorStop(0, '#000'); g.addColorStop(.55, '#000'); g.addColorStop(.75, 'rgba(255,170,90,.45)'); g.addColorStop(1, 'rgba(255,170,90,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, 70, 70 * .9, 0, 0, TAU); c.fill();
      } },
    { id: 'maze', name: 'MAZE CHASE', game: 'Pellet Chase', trophy: 'score_pellet',
      init(w, h) { return { t: 0, rows: Math.ceil(h / 90) }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(2,2,18,.85)'; c.fillRect(0, 0, w, h); const sp = 90;
        for (let r = 0; r < d.rows; r++) { const y = 45 + r * sp, dir = r % 2 ? -1 : 1, off = (d.t * 70 * dir) % 30;
          c.strokeStyle = 'rgba(40,70,255,.35)'; c.lineWidth = 3; c.strokeRect(-10, y - 26, w + 20, 52);
          c.fillStyle = 'rgba(255,220,180,.6)'; const px = ((d.t * 120 * dir + r * 300) % (w + 300) + w + 300) % (w + 300) - 150;
          for (let x = (off + 30) % 30; x < w; x += 30) { if (dir > 0 ? x < px : x > px) continue; c.fillRect(x - 2, y - 2, 4, 4); }
          c.fillStyle = 'rgba(255,230,0,.85)'; const mo = Math.abs(Math.sin(d.t * 10)) * .7; c.beginPath(); c.moveTo(px, y);
          c.arc(px, y, 16, dir > 0 ? mo / 2 : Math.PI + mo / 2, dir > 0 ? TAU - mo / 2 : Math.PI - mo / 2); c.fill();
          const gx = px - dir * 70, cols = ['#ff4b64', '#ff9de0', '#53e8ff', '#ffb347']; c.fillStyle = cols[r % 4]; c.globalAlpha = .75;
          c.beginPath(); c.arc(gx, y - 2, 14, Math.PI, 0); c.lineTo(gx + 14, y + 14); for (let k = 0; k < 4; k++) c.lineTo(gx + 14 - (k + .5) * 7, y + (k % 2 ? 14 : 8)); c.lineTo(gx - 14, y + 14); c.fill();
          c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(gx - 5 + dir * 2, y - 3, 3.5, 0, TAU); c.arc(gx + 5 + dir * 2, y - 3, 3.5, 0, TAU); c.fill(); }
      } },
    { id: 'asteroids', name: 'ASTEROID FIELD', game: 'Rock Blaster', trophy: 'score_rock',
      init(w, h, m) { return { a: Array.from({ length: m ? 9 : 16 }, () => { const n = 9 + (Math.random() * 4 | 0); return { x: R(0, w), y: R(0, h), vx: R(-30, 30), vy: R(-30, 30), r: R(18, 60), rot: R(0, TAU), vr: R(-.6, .6), pts: Array.from({ length: n }, () => R(.7, 1.1)) }; }) }; },
      draw(c, dt, d, w, h) {
        fade(c, .35); c.lineWidth = 1.6; c.strokeStyle = cssVar('--cyan', '#00ffff');
        for (const a of d.a) { a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt; if (a.x < -80) a.x = w + 80; if (a.x > w + 80) a.x = -80; if (a.y < -80) a.y = h + 80; if (a.y > h + 80) a.y = -80;
          c.globalAlpha = .45; c.beginPath(); a.pts.forEach((k, i) => { const an = a.rot + i / a.pts.length * TAU, x = a.x + Math.cos(an) * a.r * k, y = a.y + Math.sin(an) * a.r * k; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); }
        c.globalAlpha = 1;
      } },
    { id: 'primal', name: 'PRIMAL DUSK', game: 'Raptor Run', trophy: 'score_raptor',
      init(w) { return { t: 0, dinos: Array.from({ length: 4 }, (_, i) => ({ x: R(0, w), v: R(60, 120), s: R(.7, 1.2), ph: R(0, TAU) })) }; },
      draw(c, dt, d, w, h) {
        d.t += dt; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(40,10,40,.95)'); g.addColorStop(.6, 'rgba(160,60,40,.9)'); g.addColorStop(1, 'rgba(255,150,60,.9)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,200,120,.35)'; c.beginPath(); c.arc(w * .7, h * .62, Math.min(w, h) * .14, 0, TAU); c.fill();
        const gy = h * .82; c.fillStyle = 'rgba(30,8,20,.95)'; c.beginPath(); c.moveTo(w * .15, gy); c.lineTo(w * .28, h * .45); c.lineTo(w * .32, h * .46); c.lineTo(w * .45, gy); c.fill();
        c.fillStyle = 'rgba(255,90,40,' + (.4 + Math.sin(d.t * 3) * .2) + ')'; c.beginPath(); c.arc(w * .3, h * .45, 10, 0, TAU); c.fill();
        c.fillStyle = 'rgba(20,6,16,.95)'; c.fillRect(0, gy, w, h - gy);
        for (const q of d.dinos) { q.x += q.v * dt; if (q.x > w + 80) { q.x = -80; q.v = R(60, 120); } const s = q.s * 1.4, y = gy, b = Math.abs(Math.sin(d.t * 9 + q.ph)) * 4;
          c.save(); c.translate(q.x, y - b); c.scale(s, s); c.beginPath(); c.moveTo(-34, -22); c.quadraticCurveTo(-10, -30, 6, -26); c.lineTo(20, -38); c.lineTo(30, -36); c.lineTo(30, -30); c.lineTo(18, -26); c.lineTo(10, -16);
          c.lineTo(6, 0); c.lineTo(2, 0); c.lineTo(0, -12); c.lineTo(-8, -12); c.lineTo(-12, 0); c.lineTo(-16, 0); c.lineTo(-16, -14); c.quadraticCurveTo(-26, -16, -34, -22); c.fill(); c.restore(); }
      } },
    { id: 'bubbles', name: 'BUBBLE STREAM', game: 'Bubble Pop', trophy: 'bubble_score',
      init(w, h, m) { return { b: Array.from({ length: m ? 22 : 40 }, () => ({ x: R(0, w), y: R(0, h), r: R(6, 30), v: R(20, 60), ph: R(0, TAU), hue: R(0, 360) })) }; },
      draw(c, dt, d, w, h) {
        fade(c, .5);
        for (const b of d.b) { b.y -= b.v * dt; b.ph += dt * 2; if (b.y < -40) { b.y = h + 40; b.x = R(0, w); } const x = b.x + Math.sin(b.ph) * 10;
          const g = c.createRadialGradient(x - b.r * .35, b.y - b.r * .35, 1, x, b.y, b.r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'hsla(' + b.hue + ',90%,65%,.12)'); g.addColorStop(1, 'hsla(' + b.hue + ',90%,70%,.45)');
          c.fillStyle = g; c.beginPath(); c.arc(x, b.y, b.r, 0, TAU); c.fill(); }
      } },
    { id: 'embers', name: 'BATTLEFIELD EMBERS', game: 'Stickman: Last Stand', trophy: 'ls_m1', violent: 1,
      init(w, h, m) { return { e: Array.from({ length: m ? 50 : 110 }, () => ({ x: R(0, w), y: R(0, h), v: R(20, 70), s: R(1, 3.2), ph: R(0, TAU) })), sm: Array.from({ length: 6 }, () => ({ x: R(0, w), y: R(h * .4, h), r: R(80, 200), v: R(6, 16) })) }; },
      draw(c, dt, d, w, h) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(10,4,6,.9)'); g.addColorStop(1, 'rgba(70,16,6,.9)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const s of d.sm) { s.y -= s.v * dt; s.x += s.v * .4 * dt; if (s.y < -s.r) { s.y = h + s.r; s.x = R(0, w); } c.fillStyle = 'rgba(60,40,40,.12)'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
        for (const e of d.e) { e.y -= e.v * dt; e.ph += dt * 3; if (e.y < -10) { e.y = h + 10; e.x = R(0, w); } const fl = .5 + Math.sin(e.ph * 2) * .3;
          c.fillStyle = 'rgba(255,' + (120 + fl * 80 | 0) + ',40,' + fl + ')'; c.fillRect(e.x + Math.sin(e.ph) * 8, e.y, e.s, e.s); }
      } },
    { id: 'blueprint', name: 'BLUEPRINT', game: 'Block Rig', trophy: 'block_five',
      init(w, h, m) { return { t: 0, gears: Array.from({ length: m ? 4 : 7 }, () => ({ x: R(0, w), y: R(0, h), r: R(30, 90), v: R(-.5, .5), n: 8 + (Math.random() * 8 | 0) })) }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(8,30,70,.92)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(140,200,255,.12)'; c.lineWidth = 1;
        for (let x = (d.t * 6) % 24; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (let y = (d.t * 6) % 24; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.strokeStyle = 'rgba(190,225,255,.4)'; c.lineWidth = 1.6;
        for (const g of d.gears) { const rot = d.t * g.v; c.beginPath(); for (let k = 0; k < g.n * 2; k++) { const an = rot + k / (g.n * 2) * TAU, rr = k % 2 ? g.r : g.r * .82; c.lineTo(g.x + Math.cos(an) * rr, g.y + Math.sin(an) * rr); } c.closePath(); c.stroke();
          c.beginPath(); c.arc(g.x, g.y, g.r * .3, 0, TAU); c.stroke(); c.setLineDash([4, 6]); c.beginPath(); c.moveTo(g.x - g.r * 1.3, g.y); c.lineTo(g.x + g.r * 1.3, g.y); c.stroke(); c.setLineDash([]); }
      } },
    { id: 'jungle', name: 'JUNGLE RAIN', game: 'Jungle Gunship', trophy: 'jg_play', violent: 1,
      init(w, h, m) { return { r: Array.from({ length: m ? 80 : 160 }, () => ({ x: R(0, w), y: R(0, h), v: R(500, 800), l: R(8, 18) })), f: Array.from({ length: m ? 14 : 26 }, () => ({ x: R(0, w), y: R(0, h), ph: R(0, TAU) })), t: 0, flash: 0 }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(4,22,14,.6)'; c.fillRect(0, 0, w, h);
        if (Math.random() < dt * .08) d.flash = 1; if (d.flash > 0) { c.fillStyle = 'rgba(200,255,220,' + d.flash * .18 + ')'; c.fillRect(0, 0, w, h); d.flash -= dt * 3; }
        c.strokeStyle = 'rgba(150,220,190,.28)'; c.lineWidth = 1; c.beginPath();
        for (const p of d.r) { p.y += p.v * dt; p.x -= p.v * .12 * dt; if (p.y > h) { p.y = -20; p.x = R(0, w + 100); } c.moveTo(p.x, p.y); c.lineTo(p.x + p.l * .12, p.y - p.l); } c.stroke();
        for (const f of d.f) { f.ph += dt; f.x += Math.cos(f.ph * .7) * 12 * dt; f.y += Math.sin(f.ph) * 10 * dt; const a = .3 + Math.sin(f.ph * 3) * .3; c.fillStyle = 'rgba(210,255,120,' + Math.max(0, a) + ')'; c.beginPath(); c.arc(f.x, f.y, 2.2, 0, TAU); c.fill(); }
        c.fillStyle = 'rgba(2,14,8,.9)'; for (let k = 0; k < 7; k++) { const x = k * w / 6; c.beginPath(); c.ellipse(x, -10, w / 7, 50 + (k % 3) * 18, 0, 0, Math.PI); c.fill(); }
      } },
    { id: 'pinball', name: 'PINBALL LIGHTS', game: 'Neon Pinball', trophy: 'pinball_1500',
      init(w, h) { const cols = Math.ceil(w / 60), rows = Math.ceil(h / 60); return { t: 0, cols, rows, ball: { x: w / 2, y: h / 3, vx: 260, vy: 180 } }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(8,2,16,.55)'; c.fillRect(0, 0, w, h); const b = d.ball; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 10 || b.x > w - 10) b.vx *= -1; if (b.y < 10 || b.y > h - 10) b.vy *= -1;
        const cols = ['#ff2bd6', '#ffe85c', '#00ffff', '#67ff67', '#ff8a3d'];
        for (let i = 0; i < d.cols; i++) for (let j = 0; j < d.rows; j++) { const x = 30 + i * 60, y = 30 + j * 60, dd = Math.hypot(x - b.x, y - b.y), wave = (Math.sin(d.t * 3 - (i + j) * .5) + 1) / 2;
          const lit = Math.max(wave * .35, dd < 120 ? 1 - dd / 120 : 0); c.fillStyle = cols[(i * 3 + j) % 5]; c.globalAlpha = .08 + lit * .6; c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); }
        c.globalAlpha = 1; c.fillStyle = '#dfe6ff'; c.beginPath(); c.arc(b.x, b.y, 7, 0, TAU); c.fill();
      } },
    { id: 'sakura', name: 'MOONLIT SAKURA', game: 'Ghostblade', trophy: 'gb_m1', violent: 1,
      init(w, h, m) { return { p: Array.from({ length: m ? 30 : 60 }, () => ({ x: R(0, w), y: R(0, h), v: R(25, 60), r: R(0, TAU), s: R(3, 6) })) }; },
      draw(c, dt, d, w, h) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(8,10,30,.92)'); g.addColorStop(1, 'rgba(30,14,40,.92)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        const mx = w * .78, my = h * .22, mr = Math.min(w, h) * .1; c.fillStyle = 'rgba(255,240,220,.18)'; c.beginPath(); c.arc(mx, my, mr * 1.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,245,230,.75)'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
        c.fillStyle = 'rgba(6,6,16,.95)'; const base = h * .86; c.fillRect(0, base, w, h - base);
        for (let k = 0; k < 6; k++) { const x = k * w / 5 + 20, bw = 70, bh = 60 + (k % 3) * 30; c.fillRect(x, base - bh, bw, bh); c.beginPath(); c.moveTo(x - 16, base - bh); c.lineTo(x + bw / 2, base - bh - 24); c.lineTo(x + bw + 16, base - bh); c.fill(); }
        for (const p of d.p) { p.y += p.v * dt; p.x += Math.sin(p.r) * 30 * dt + 12 * dt; p.r += dt * 2; if (p.y > h + 10) { p.y = -10; p.x = R(-50, w); }
          c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = 'rgba(255,170,200,.7)'; c.beginPath(); c.ellipse(0, 0, p.s, p.s * .55, 0, 0, TAU); c.fill(); c.restore(); }
      } },
    { id: 'nightvision', name: 'NIGHT VISION', game: 'Stick Ops: Blackout', trophy: 'so_m1', violent: 1,
      init() { return { t: 0 }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(2,18,6,.75)'; c.fillRect(0, 0, w, h);
        for (const [k, sp] of [[0, .5], [1, .37]]) { const a = Math.sin(d.t * sp + k * 2) * .6 - Math.PI / 2, ox = w * (.25 + k * .5), oy = h;
          const g = c.createLinearGradient(ox, oy, ox + Math.cos(a) * h, oy + Math.sin(a) * h); g.addColorStop(0, 'rgba(120,255,140,.18)'); g.addColorStop(1, 'rgba(120,255,140,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + Math.cos(a - .12) * h * 1.2, oy + Math.sin(a - .12) * h * 1.2); c.lineTo(ox + Math.cos(a + .12) * h * 1.2, oy + Math.sin(a + .12) * h * 1.2); c.fill(); }
        c.fillStyle = 'rgba(140,255,150,.05)'; for (let y = (d.t * 40) % 4; y < h; y += 4) c.fillRect(0, y, w, 1);
        for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(160,255,170,' + Math.random() * .12 + ')'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        c.strokeStyle = 'rgba(140,255,150,.2)'; c.lineWidth = 1; const cx = w / 2, cy = h / 2; c.beginPath(); c.arc(cx, cy, 60, 0, TAU); c.moveTo(cx - 90, cy); c.lineTo(cx - 20, cy); c.moveTo(cx + 20, cy); c.lineTo(cx + 90, cy); c.moveTo(cx, cy - 90); c.lineTo(cx, cy - 20); c.moveTo(cx, cy + 20); c.lineTo(cx, cy + 90); c.stroke();
      } },
    { id: 'equalizer', name: 'BEAT EQUALIZER', game: 'Beat Runner', trophy: 'win_beat',
      init(w) { return { t: 0, n: Math.ceil(w / 22), v: [] }; },
      draw(c, dt, d, w, h) {
        d.t += dt; c.fillStyle = 'rgba(4,2,14,.45)'; c.fillRect(0, 0, w, h); const beat = (d.t * 2.2) % 1, kick = Math.pow(1 - beat, 3);
        const cyan = cssVar('--cyan', '#00ffff'), mag = cssVar('--mag', '#ff2bd6');
        for (let i = 0; i < d.n; i++) { const tgt = (.15 + .55 * Math.abs(Math.sin(i * .37 + d.t * 1.7)) * (.6 + Math.sin(i * 1.3 + d.t * 3.1) * .4) + kick * .25 * (i % 4 === 0)) * h * .6;
          d.v[i] = (d.v[i] || 0) + (tgt - (d.v[i] || 0)) * Math.min(1, dt * 10); const x = i * 22 + 2, bh = d.v[i];
          const g = c.createLinearGradient(0, h - bh, 0, h); g.addColorStop(0, mag); g.addColorStop(1, cyan); c.fillStyle = g; c.globalAlpha = .35;
          for (let y = h - 6; y > h - bh; y -= 9) c.fillRect(x, y, 18, 6); }
        c.globalAlpha = 1;
      } }
  ];
  const BY = {}; FX.forEach(f => { BY[f.id] = f; });

  /* ---------------- trophy locks ---------------- */
  function profile() { try { return window.RWP && RWP.active && RWP.active(); } catch (e) { return null; } }
  function trophyName(id) { try { const t = (RWP.defs || []).find(x => x.id === id); return t ? t.name : id; } catch (e) { return id; } }
  function unlocked(f) { const p = profile(); return !!(p && p.trophies && p.trophies[f.trophy]); }
  const kids = () => document.documentElement.classList.contains('kids-mode');
  let known = null, group = null, described = false;

  function describeTrophies() {
    if (described || !window.RWP || !RWP.defs || !RWP.defs.length) return;
    let n = 0;
    FX.forEach(f => { const t = RWP.defs.find(x => x.id === f.trophy); if (t && !/background/.test(t.desc)) { t.desc += ' Unlocks the ' + f.name + ' background.'; n++; } });
    if (n) described = true;
  }
  function sync(announce) {
    const sel = document.getElementById('bgSelect'); if (!sel) return;
    describeTrophies();
    if (!group) { group = document.createElement('optgroup'); group.label = '🏆 TROPHY BACKGROUNDS'; sel.appendChild(group); }
    const now = {};
    FX.forEach(f => {
      let o = group.querySelector('option[value="' + f.id + '"]');
      if (!o) { o = document.createElement('option'); o.value = f.id; group.appendChild(o); }
      const ok = unlocked(f); now[f.id] = ok;
      o.disabled = !ok; o.hidden = !!(f.violent && kids());
      o.textContent = ok ? '🏆 ' + f.name : '🔒 ' + f.name + ' · ' + f.game.toUpperCase() + ': ' + trophyName(f.trophy);
      o.title = ok ? 'Unlocked in ' + f.game : 'Earn the "' + trophyName(f.trophy) + '" trophy in ' + f.game + ' to unlock';
    });
    // show a saved trophy background in the picker once its option exists
    let saved = null; try { saved = localStorage.getItem('retroWorldBackground'); } catch (e) {}
    if (BY[saved] && now[saved] && sel.value !== saved) sel.value = saved;
    // the background in use was locked again (another profile, or kids mode)
    const cur = BY[saved] ? saved : sel.value, f = BY[cur];
    if (f && (!now[cur] || (f.violent && kids())) && window.rwApplyBg) window.rwApplyBg('static');
    if (announce && known && window.RWP && RWP.toast) {
      const fresh = FX.filter(f => now[f.id] && !known[f.id]).map(f => f.name);
      if (fresh.length) RWP.toast('🎨 <b>NEW BACKGROUND' + (fresh.length > 1 ? 'S' : '') + ' UNLOCKED</b><br>' + fresh.join(' · ') + '<br><small>Pick it under BACKGROUND → STYLE</small>');
    }
    known = now;
  }

  window.RWBG = {
    list: FX,
    has: m => !!BY[m],
    init: (m, w, h, mobile) => (BY[m] && BY[m].init ? BY[m].init(w, h, mobile) : {}) || {},
    draw: (m, c, dt, d) => { const f = BY[m]; if (f) f.draw(c, dt, d, innerWidth, innerHeight); },
    sync
  };
  function boot() {
    sync(false);
    const sel = document.getElementById('bgSelect');
    if (sel) ['focus', 'pointerdown'].forEach(e => sel.addEventListener(e, () => sync(false)));
    addEventListener('rw-after-event', () => setTimeout(() => sync(true), 400));
    addEventListener('rw-kids-change', () => sync(false));
    addEventListener('storage', () => sync(false));
    setInterval(() => sync(true), 6000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 300)); else setTimeout(boot, 300);
})();
