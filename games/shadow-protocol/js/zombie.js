'use strict';
/* ===== SHADOW PROTOCOL :: ZOMBIE OUTBREAK expansion =====
   Five horde levels in the same engine. Infected are articulated stickmen with their own AI:
   walker (slow, bashes doors), runner (fast, lunges), spitter (lobs acid that leaves burning pools),
   bloater (bursts into acid that also melts other infected), brute (charges in a straight line),
   and Patient Zero (boss: slams, acid barrages, screams up more infected, enrages at half health).
   Hordes navigate by a flow field rebuilt around the player, are drawn by gunfire, and escalate
   in spawn rate, cap, mix and toughness as each level progresses and from level to level. */
const ZEYE = '#d9ff6a', ACID = '182,255,0';
const ZC = (limb, head, eye) => ({ limb, head, gun: '#000', accent: eye || ZEYE });
Object.assign(ENEMY, {
  walker:  { name: 'Walker', zombie: true, kind: 'walker', hp: 70, speed: 64, vis: 420, reach: 24, windup: .42, atk: 12, atkCd: 1.0, bash: 24, pts: 60, gun: { len: 0 }, col: ZC('#5f7a3a', '#7d9a4a') },
  runner:  { name: 'Runner', zombie: true, kind: 'runner', hp: 45, speed: 205, vis: 520, reach: 22, windup: .24, atk: 8, atkCd: .75, bash: 18, pts: 80, gun: { len: 0 }, col: ZC('#8a9a4e', '#b7c46a', '#ff5a3a') },
  spitter: { name: 'Spitter', zombie: true, kind: 'spitter', hp: 65, speed: 82, vis: 560, reach: 22, windup: .4, atk: 8, atkCd: 1.1, bash: 14, pts: 110, spit: 14, spitCd: 2.8, range: 420, arrow: true, acidImmune: true, gun: { len: 0 }, col: ZC('#7f8a20', '#c8d42a', '#b6ff00') },
  bloater: { name: 'Bloater', zombie: true, kind: 'bloater', hp: 120, speed: 52, vis: 400, reach: 50, windup: .6, atk: 30, atkCd: 9, bash: 20, pts: 90, scale: 1.3, r: 14, acidImmune: true, gun: { len: 0 }, col: ZC('#6c7a2c', '#8f9e3a', '#ffe14a') },
  brute:   { name: 'Brute', zombie: true, kind: 'brute', hp: 650, speed: 70, vis: 520, reach: 30, windup: .55, atk: 28, atkCd: 1.4, bash: 140, pts: 320, scale: 1.6, r: 16, heavy: true, arrow: true, gun: { len: 0 }, col: ZC('#4a5a2c', '#5d7034', '#ff3b2e') },
  patient: { name: 'Patient Zero', title: 'PATIENT ZERO', zombie: true, kind: 'boss', hp: 3400, speed: 92, vis: 900, reach: 40, windup: .5, atk: 30, atkCd: 1.3, bash: 300, pts: 4000, scale: 2.1, r: 17, heavy: true, boss: true, spit: 16, arrow: true, acidImmune: true, gun: { len: 0 }, col: ZC('#c9d0b8', '#e8f0d0', '#b6ff00') }
});
const ZROSTER = [['WALKER', 'Slow and relentless. Packs bash through doors and glass.'], ['RUNNER', 'Sprints and lunges. Fast, fragile, comes in numbers.'], ['SPITTER', 'Lobs acid from range. The green pools keep burning.'], ['BLOATER', 'Bursts into an acid cloud — that melts other infected too.'], ['BRUTE', 'Telegraphs, then charges in a line. Sidestep and it hits the wall.'], ['PATIENT ZERO', 'The source. Slams, acid barrages, screams up the horde.']];

const ZMISSIONS = [
  { name: 'OUTBREAK', sub: 'The first floor is already lost. Clear a path through the infected.', threat: 'WALKERS · RUNNERS', theme: 'office', w: 36, h: 24, seed: 211, zombie: true, zl: 1, lurk: 2, ambient: .93, enemies: { walker: 10 },
    horde: { goal: 'kills', n: 35, rate: [.45, .9], cap: [8, 14], surge: 32, surgeN: [5, 8], mix: { walker: [1, .65], runner: [0, .35] } } },
  { name: 'QUARANTINE', sub: 'Sealed in the research lab. Survive until the locks cycle.', threat: '+ SPITTERS · ACID', theme: 'lab', w: 38, h: 26, seed: 223, zombie: true, zl: 2, lurk: 3, ambient: .95, enemies: { walker: 8, spitter: 2 },
    horde: { goal: 'survive', n: 100, par: 55, rate: [.6, 1.2], cap: [10, 18], surge: 26, surgeN: [6, 10], mix: { walker: [1, .5], runner: [.2, .4], spitter: [.12, .25] } } },
  { name: 'THE NEST', sub: 'Below the tower, they are nesting. Bring fire.', threat: '+ BLOATERS · DARK', theme: 'bunker', w: 42, h: 28, seed: 239, zombie: true, zl: 3, lurk: 4, ambient: .975, enemies: { walker: 10, bloater: 3, spitter: 2 },
    horde: { goal: 'kills', n: 65, rate: [.8, 1.5], cap: [12, 22], surge: 24, surgeN: [8, 12], mix: { walker: [1, .45], runner: [.3, .45], spitter: [.15, .3], bloater: [.1, .22] } } },
  { name: 'LAST LIGHT', sub: 'The garage roof is the only way out. They are coming up every ramp.', threat: '+ BRUTES · BIG HORDES', theme: 'parking', w: 44, h: 28, seed: 251, zombie: true, zl: 4, lurk: 3, ambient: .93, enemies: { walker: 8, runner: 4, brute: 1 },
    horde: { goal: 'survive', n: 140, par: 95, rate: [1, 1.9], cap: [14, 26], surge: 22, surgeN: [9, 14], mix: { walker: [1, .4], runner: [.35, .5], spitter: [.2, .3], bloater: [.15, .22], brute: [.04, .1] } } },
  { name: 'PATIENT ZERO', sub: 'Kill the source and the rest go quiet.', threat: 'EVERYTHING · BOSS', theme: 'warehouse', w: 42, h: 28, seed: 263, zombie: true, zl: 5, lurk: 5, ambient: .95, enemies: { walker: 8, spitter: 2, bloater: 2 },
    horde: { goal: 'boss', n: 40, par: 70, rate: [1, 1.6], cap: [14, 22], surge: 26, surgeN: [8, 12], mix: { walker: [1, .45], runner: [.35, .45], spitter: [.2, .3], bloater: [.15, .2], brute: [.05, .08] } } }
];
MISSIONS.push(...ZMISSIONS);
const ZD = () => ({ easy: .7, normal: 1, hard: 1.25 }[Save.data.settings.diff] || 1);

/* ---------- sounds: shared RETRO WORLD library where present, synth otherwise ---------- */
const ZSFX = ['swipe', 'impact_wet', 'squelch1', 'squelch2', 'squelch3', 'squelch4', 'slurp', 'splat_quick', 'crunch_splat', 'gurgling', 'mus_horror_sting', 'door_break'];
Object.assign(SFX, {
  zgroan() { Snd.tone(.9, { f: rand(80, 120), f2: rand(48, 66), type: 'sawtooth', g: .06 }); Snd.noise(.8, { f: 380, f2: 210, type: 'bandpass', q: 4, g: .09 }); },
  zscreech() { Snd.tone(.45, { f: rand(820, 1000), f2: 380, type: 'sawtooth', g: .06 }); Snd.noise(.4, { f: 2400, type: 'bandpass', q: 3, g: .1 }); },
  zroar() { Snd.tone(1.1, { f: 70, f2: 38, type: 'sawtooth', g: .3 }); Snd.noise(1, { f: 520, f2: 140, g: .4 }); },
  zswipe() { if (!Snd.sample('swipe', .45, .8 + Math.random() * .2)) Snd.noise(.16, { f: 900, f2: 2600, type: 'bandpass', g: .2 }); },
  zhit() { if (!Snd.sample('impact_wet', .7, .9 + Math.random() * .2)) { Snd.noise(.12, { f: 600, g: .4 }); Snd.tone(.1, { f: 180, f2: 60, g: .2 }); } },
  zdie() { if (!Snd.sample('squelch' + (1 + Math.floor(Math.random() * 4)), .5, .85 + Math.random() * .3)) Snd.noise(.2, { f: 500, f2: 150, g: .3 }); },
  zspit() { if (!Snd.sample('slurp', .5, 1.2 + Math.random() * .2)) Snd.noise(.25, { f: 400, f2: 1500, type: 'bandpass', g: .25 }); },
  zsplash() { if (!Snd.sample('splat_quick', .55, .9 + Math.random() * .2)) Snd.noise(.2, { f: 1500, f2: 300, g: .3 }); Snd.noise(.5, { f: 5000, type: 'highpass', g: .05, delay: .05 }); },
  zburst() { if (!Snd.sample('crunch_splat', .9, .8)) Snd.noise(.5, { f: 800, f2: 120, g: .8 }); Snd.tone(.4, { f: 90, f2: 30, g: .5 }); },
  zgurgle() { if (!Snd.sample('gurgling', .35, 1.5)) Snd.tone(.5, { f: 140, f2: 260, type: 'triangle', g: .1 }); },
  zbloat() { Snd.tone(.55, { f: 120, f2: 420, type: 'sine', g: .2 }); },
  zbash() { if (!Snd.sample('door_break', .35, 1.1 + Math.random() * .2)) Snd.play('wood'); },
  sting() { if (!Snd.sample('mus_horror_sting', .55, 1)) Snd.tone(1.2, { f: 220, f2: 110, type: 'sawtooth', g: .12, dest: Snd.master }); },
  sizzle() { Snd.noise(.25, { f: 5000, type: 'highpass', g: .12 }); }
});

/* ---------- flow field: every walkable tile knows its step distance to the player ---------- */
const Flow = {
  D: null, q: null, t: 0, ptx: -1, pty: -1,
  update(dt) {
    this.t -= dt; const tx = tileOf(P.x), ty = tileOf(P.y);
    if (this.D && this.t > 0 && tx === this.ptx && ty === this.pty) return;
    this.t = .3; this.ptx = tx; this.pty = ty;
    const W = World.W, N = W * World.H; if (!this.D || this.D.length !== N) { this.D = new Int32Array(N); this.q = new Int32Array(N); }
    const D = this.D, q = this.q; D.fill(-1); if (!inMap(tx, ty)) return;
    let h = 0, n = 0; const s = tIdx(tx, ty); D[s] = 0; q[n++] = s;
    while (h < n) {
      const c = q[h++], cx = c % W, dc = D[c] + 1;
      if (cx > 0 && D[c - 1] < 0 && walkT(c - 1)) { D[c - 1] = dc; q[n++] = c - 1; }
      if (cx < W - 1 && D[c + 1] < 0 && walkT(c + 1)) { D[c + 1] = dc; q[n++] = c + 1; }
      if (c >= W && D[c - W] < 0 && walkT(c - W)) { D[c - W] = dc; q[n++] = c - W; }
      if (c + W < N && D[c + W] < 0 && walkT(c + W)) { D[c + W] = dc; q[n++] = c + W; }
    }
  },
  next(e, dp) {
    if (dp < 420 && walkClear(e.x, e.y, P.x, P.y)) return P;
    const D = this.D, tx = tileOf(e.x), ty = tileOf(e.y); if (!D || !inMap(tx, ty)) return P;
    let bd = D[tIdx(tx, ty)], bx = -1, by = -1; if (bd < 0) bd = 1e9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue; const nx = tx + ox, ny = ty + oy; if (!inMap(nx, ny)) continue;
      const v = D[tIdx(nx, ny)]; if (v < 0) continue;
      if (ox && oy && (!walkT(tIdx(tx + ox, ty)) || !walkT(tIdx(tx, ty + oy)))) continue; // no corner cutting
      const vv = v + (ox && oy ? .4 : 0); if (vv < bd) { bd = vv; bx = nx; by = ny; }
    }
    return bx < 0 ? P : { x: bx * TS + 20, y: by * TS + 20 };
  }
};

/* ---------- the infected ---------- */
class Zombie extends Enemy {
  constructor(type, x, y, o = {}) {
    super(type, x, y, o);
    const d = this.def, lv = (MISSIONS[G.mi] || {}).zl || 1, sp = { easy: .9, normal: 1, hard: 1.1 }[Save.data.settings.diff] || 1;
    this.zombie = true; this.gun = null; this.lowered = false;
    this.hp = this.maxHp = Math.round(this.maxHp * (1 + .12 * (lv - 1)));
    this.spd = d.speed * (1 + .05 * (lv - 1)) * sp * (d.heavy ? 1 : rand(.88, 1.12));
    this.dmgK = (DIFF().dmg + .2) * (1 + .1 * (lv - 1)); this.lv = lv;
    this.mode = o.hunt ? 'hunt' : 'idle'; this.alert = this.wasAlert = !!o.hunt;
    Object.assign(this, { atkT: 0, atkCd: rand(.2, .8), spitCd: rand(1, 2.5), spitW: 0, chargeCd: rand(2, 4), chT: 0, cwT: 0, chA: 0, chHit: false, lungeT: 0, lungeCd: rand(1, 3),
      wander: Math.random() * TAU, wanderT: 0, groanT: rand(1, 6), emerge: o.emerge ? (d.boss ? 1.6 : .7) : 0, baseScale: this.scale, acidAcc: 0, bashT: 0, side: Math.random() < .5 ? 1 : -1,
      blood: '#6f9a1c', decal: 'rgba(70,95,20,.55)', corpse: { limb: '#1f2a12', head: '#2c3a18', gun: '#000', accent: '#1f2a12' }, dropA: d.kind === 'bloater' ? .25 : .12, dropH: .05 });
    if (d.boss) Object.assign(this, { phase2: false, barrageCd: 4, summonCd: 9 });
    if (d.kind === 'walker' || d.kind === 'runner') this.skin = Object.assign({ gun: '#000', accent: d.col.accent }, pick(ZSKIN)); // they were people once
    if (d.kind !== 'spitter' && d.kind !== 'bloater') { this.blood = '#7a0c12'; this.decal = 'rgba(80,5,10,.6)'; this.corpse = { limb: '#2a1614', head: '#3a2220', gun: '#000', accent: '#2a1614' }; }
    if (o.lurk) { this.mode = 'lurk'; this.lurk = true; Object.assign(this.rig, { lean: 1, dead: 1, bd: rand(TAU), flip: 1 }); this.rig.J = computeJoints(this); } // playing dead among the victims
  }
  wake() {
    if (!this.alive) return;
    if (this.mode === 'lurk') { this.lurk = false; this.mode = 'hunt'; this.alert = this.wasAlert = true; this.reactT = .5; if (this.skin) this.skin.accent = this.def.col.accent; Snd.play('sting'); Snd.play('zscreech'); Cam.addShake(.25); this.say('!!'); return; }
    if (this.mode === 'hunt') return; this.mode = 'hunt'; this.alert = this.wasAlert = true; this.reactT = rand(.15, .5); this.groanT = 0; this.say(this.def.boss ? '!!' : '!'); }
  alertTo() { this.wake(); }
  hear(x, y) { if (this.mode === 'lurk' && dist(x, y, this.x, this.y) > 170) return; this.wake(); }
  suppressed() { this.wake(); }
  onBulletTime() { }
  tryEvade() { return false; }
  onExplosion(x, y) { this.wake(); if (!this.def.heavy) this.stagger(.5, (this.x - x) * 1.5, (this.y - y) * 1.5); }
  ignite(t) { super.ignite(t); this.panicT = 0; } // the dead do not panic: they keep coming, on fire
  die(info, dir) {
    super.die(info, dir); Snd.play('zdie'); if (info.head) FX.debris(this.x, this.y, 10, '#5a0a0e', Math.cos(dir), Math.sin(dir));
    if (this.def.kind === 'bloater' && !this.popped) { this.popped = true; const x = this.x, y = this.y; G.after(.06, () => acidBurst(x, y, 95, 34 * this.dmgK, this)); }
    if (this.def.boss) Zombies.onBossDead(this);
  }
  update(dt) {
    if (!this.alive) return super.update(dt);
    if (this.mode === 'lurk') { this.dP = dist(this.x, this.y, P.x, P.y); if (P.alive && this.dP < 105) this.wake(); return; }
    const d = this.def;
    this.barkT -= dt; this.hitT -= dt; this.confT -= dt; this.reactT -= dt; this.atkCd -= dt; this.spitCd -= dt; this.chargeCd -= dt; this.groanT -= dt; this.lungeCd -= dt; this.lungeT -= dt;
    this.strikeT = Math.max(0, this.strikeT - dt);
    const dp = this.dP = dist(this.x, this.y, P.x, P.y), toP = Math.atan2(P.y - this.y, P.x - this.x);
    if (this.emerge > 0) { // clawing up out of the floor
      this.emerge -= dt; this.scale = this.baseScale * (1 - Math.max(0, this.emerge) / (d.boss ? 1.6 : .7) * .65); this.vx = this.vy = 0;
      if (Math.random() < .35) FX.dust(this.x + rand(-8, 8), this.y + rand(-8, 8), 1, 'rgba(90,110,60,'); this.finish(dt); return;
    }
    this.scale = this.baseScale;
    if (this.burnT > 0) {
      this.burnT -= dt; this.burnAcc += 17 * dt; this.burnFx -= dt; this.spreadT -= dt;
      if (this.burnFx <= 0) { this.burnFx = .05; FX.add({ type: 'fire', x: this.x + rand(-7, 7), y: this.y + rand(-7, 7), vx: this.vx * .4 + rand(-25, 25), vy: this.vy * .4 + rand(-25, 25), t: 0, max: rand(.2, .45), size: rand(5, 10) * this.scale, drag: 2 }); if (Math.random() < .2) G.glows.push({ x: this.x, y: this.y, r: 150, t: .14, max: .14, col: '255,140,50' }); }
      if (this.spreadT <= 0) { this.spreadT = .25; for (const o of Enemies) if (o !== this && o.alive && o.burnT <= 0 && dist(this.x, this.y, o.x, o.y) < 30) o.ignite(2.2); } // fire races through a packed horde
      if (this.burnAcc >= 6) { const a = this.burnAcc; this.burnAcc = 0; this.hurt(a, { burn: true, quiet: true }); if (!this.alive) return; }
    }
    if (this.state === 'stagger') { this.staggerT -= dt; const f = Math.exp(-6 * dt); this.vx *= f; this.vy *= f; this.atkT = this.chT = this.cwT = this.spitW = 0; if (this.staggerT <= 0) this.state = 'run'; this.finish(dt); return; }
    if (this.mode === 'idle') {
      this.wanderT -= dt; if (this.wanderT <= 0) { this.wanderT = rand(2, 5); this.wander = Math.random() < .4 ? null : Math.random() * TAU; }
      const k = damp(4, dt), s = this.wander === null ? 0 : this.spd * .3;
      this.vx = lerp(this.vx, s ? Math.cos(this.wander) * s : 0, k); this.vy = lerp(this.vy, s ? Math.sin(this.wander) * s : 0, k);
      if (s) this.aim = angLerp(this.aim, this.wander, damp(3, dt));
      this.seeT -= dt;
      if (this.seeT <= 0) { this.seeT = .2; const vis = d.vis * lerp(.45, 1, G.plight); if (P.alive && (dp < 70 || (dp < vis && Math.abs(angDiff(this.aim, toP)) < 1.4 && losClear(this.x, this.y, P.x, P.y)))) this.wake(); }
      this.groan(dp);
      if (this.finish(dt)) this.wander = (this.wander || 0) + Math.PI * .7;
      return;
    }
    this.groan(dp);
    if (!P.alive || this.confT > 0 || this.reactT > 0) { this.vx *= .85; this.vy *= .85; this.aim = angLerp(this.aim, toP, damp(6, dt)); this.finish(dt); return; }
    this.seeT -= dt; if (this.seeT <= 0) { this.seeT = .2; this.canSee = dp < 900 && losClear(this.x, this.y, P.x, P.y); }
    // ---- brute charge: wind-up (telegraphed), then a straight-line run that stops at walls ----
    if (this.chT > 0) {
      this.chT -= dt; this.vx = Math.cos(this.chA) * 540; this.vy = Math.sin(this.chA) * 540; this.aim = this.chA;
      if (Math.random() < .5) FX.dust(this.x, this.y, 1);
      if (!this.chHit && dp < this.r + P.r + 6 && P.z < 8) { this.chHit = true; if (hurtPlayer(d.atk * 1.3 * this.dmgK, this.x, this.y)) { P.vx += Math.cos(this.chA) * 520; P.vy += Math.sin(this.chA) * 520; Cam.addShake(.6); Snd.play('zhit'); } }
      const ox = this.x, oy = this.y, hit = this.finish(dt), moved = dist(ox, oy, this.x, this.y);
      if (hit && this.chT > 0) {
        if (hit.prop && hit.prop.mat !== 'metal') { damageProp(hit.prop, 999, 'z', this.vx, this.vy); Cam.addShake(.3); }
        else if (hit.door) destroyDoor(hit.door, this.vx, this.vy);
        else if (hit.tile === 2) shatterGlass(hit.tx, hit.ty, this.vx, this.vy, 'z');
        else if (moved < 540 * dt * .35) { this.chT = 0; this.chargeCd = rand(4, 6); this.state = 'stagger'; this.staggerT = 1.5; Cam.addShake(.45); Snd.play('crash'); FX.dust(this.x, this.y, 10); this.say('@'); } // stunned against a wall
      }
      if (this.chT <= 0 && this.state !== 'stagger') this.chargeCd = rand(4, 6);
      return;
    }
    if (this.cwT > 0) { this.cwT -= dt; this.vx *= .8; this.vy *= .8; this.aim = angLerp(this.aim, toP, damp(7, dt)); this.chA = this.aim; if (this.cwT <= 0) { this.chT = .95; this.chHit = false; Snd.play('zroar'); } this.finish(dt); return; }
    // ---- melee: wind-up (arms rise) then a claw that only lands if you are still in reach ----
    if (this.atkT > 0) {
      this.atkT -= dt; this.vx *= .82; this.vy *= .82; this.aim = angLerp(this.aim, toP, damp(5, dt));
      if (this.atkT <= 0) {
        this.atkCd = d.atkCd * rand(.85, 1.15);
        if (d.kind === 'bloater') { this.popped = true; this.alive = false; this.state = 'dead'; this.remove = true; acidBurst(this.x, this.y, 95, d.atk * this.dmgK, this); return; } // self-detonation: no kill credit
        Snd.play('zswipe');
        if (d.boss) { // ground slam
          G.shock = { x: this.x, y: this.y, t: 0 }; Cam.addShake(.5); FX.dust(this.x, this.y, 14);
          if (dp < 95 && P.z < 8 && hurtPlayer(d.atk * this.dmgK, this.x, this.y)) { P.vx += Math.cos(toP) * 420; P.vy += Math.sin(toP) * 420; Snd.play('zhit'); }
        } else if (dp < d.reach + P.r + 10 && P.z < 8 && hurtPlayer(d.atk * this.dmgK, this.x, this.y)) {
          P.vx += Math.cos(toP) * (d.heavy ? 380 : 140); P.vy += Math.sin(toP) * (d.heavy ? 380 : 140); Snd.play('zhit'); FX.blood(P.x, P.y, toP, 4, '#e9edf2');
        }
      }
      this.finish(dt); return;
    }
    if (P.alive && dp < d.reach + P.r && this.atkCd <= 0 && P.z < 8) { this.atkT = d.windup; this.strikeT = this.strikeDur = d.windup + .14; if (d.kind === 'bloater') { Snd.play('zbloat'); this.say('!!'); } this.finish(dt); return; }
    // ---- ranged acid ----
    if (this.spitW > 0) {
      this.spitW -= dt; this.vx *= .8; this.vy *= .8; this.aim = angLerp(this.aim, toP, damp(8, dt));
      if (this.spitW <= 0) {
        if (d.boss) { const n = this.phase2 ? 8 : 5; for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(-.3, .3), r = i === 0 ? 0 : rand(50, 140); lob(this, P.x + P.vx * .5 + Math.cos(a) * r, P.y + P.vy * .5 + Math.sin(a) * r, { big: i === 0 }); } this.barrageCd = this.phase2 ? 4.5 : 6.5; }
        else { const ft = clamp(dp / 330, .45, 1.15); lob(this, P.x + P.vx * ft * .6, P.y + P.vy * ft * .6); this.spitCd = d.spitCd * rand(.8, 1.2) / (1 + .08 * (this.lv - 1)); }
      }
      this.finish(dt); return;
    }
    if (d.boss) {
      if (!this.phase2 && this.hp < this.maxHp * .5) { this.phase2 = true; this.spd *= 1.3; Style.note('PATIENT ZERO IS ENRAGED', null, 2); Snd.play('zroar'); Snd.play('sting'); Cam.addShake(.7); G.flash = Math.max(G.flash, .3); }
      this.barrageCd -= dt; this.summonCd -= dt;
      if (this.summonCd <= 0) { this.summonCd = this.phase2 ? 10 : 14; Zombies.summon(this); Snd.play('zscreech'); this.say('!!'); G.shock = { x: this.x, y: this.y, t: 0 }; }
      if (this.barrageCd <= 0 && this.canSee && dp < 650) { this.spitW = .8; Snd.play('zgurgle'); this.finish(dt); return; }
    } else if (d.spit && this.canSee && dp < d.range && this.spitCd <= 0) { this.spitW = .6; Snd.play('zgurgle'); this.finish(dt); return; }
    if (d.kind === 'brute' && this.chargeCd <= 0 && this.canSee && dp > 130 && dp < 360) { this.cwT = .75; this.say('!!'); Snd.play('zroar'); this.finish(dt); return; }
    if (d.kind === 'runner' && this.lungeCd <= 0 && this.canSee && dp < 130 && dp > 40) { this.lungeT = .32; this.lungeCd = rand(1.8, 2.8); Snd.play('zscreech'); }
    // ---- movement ----
    let speed = this.spd * (this.hp < this.maxHp * .3 && !d.heavy ? .8 : 1) * (this.lungeT > 0 ? 2 : 1), k = damp(8, dt);
    if (d.kind === 'spitter' && this.canSee && dp < d.range * .85) { // keep their distance and circle
      const away = dp < 180 ? -1 : 0, a = toP + (away ? Math.PI : Math.PI / 2 * this.side);
      this.vx = lerp(this.vx, Math.cos(a) * speed * .7, k); this.vy = lerp(this.vy, Math.sin(a) * speed * .7, k); this.aim = angLerp(this.aim, toP, damp(6, dt));
      if (Math.random() < dt * .3) this.side = -this.side;
    } else {
      const t = Flow.next(this, dp), a = Math.atan2(t.y - this.y, t.x - this.x);
      this.vx = lerp(this.vx, Math.cos(a) * speed, k); this.vy = lerp(this.vy, Math.sin(a) * speed, k);
      this.aim = angLerp(this.aim, dp < 140 ? toP : a, damp(6, dt));
    }
    this.finish(dt);
  }
  groan(dp) { if (this.groanT > 0) return; this.groanT = rand(3, 9); if (dp < 600 && G.rt - Zombies.lastGroan > .45) { Zombies.lastGroan = G.rt; Snd.play(this.def.kind === 'runner' ? 'zscreech' : 'zgroan'); } }
  finish(dt) {
    for (const o of Enemies) { if (o === this || !o.alive) continue; const dx = this.x - o.x, dy = this.y - o.y, dd = dx * dx + dy * dy, rr = this.r + o.r + 2; if (dd < rr * rr && dd > .01) { const l = Math.sqrt(dd); this.vx += dx / l * 700 * dt; this.vy += dy / l * 700 * dt; } }
    const hit = moveCircle(this, this.vx * dt, this.vy * dt, false);
    if (hit && this.mode === 'hunt' && this.emerge <= 0) {
      if (hit.door) { const dr = hit.door; dr.hp -= this.def.bash * dt; this.bashT -= dt; if (this.bashT <= 0) { this.bashT = .5; Snd.play('zbash'); FX.debris(dr.tx * TS + 20, dr.ty * TS + 20, 2, '#5a4632'); this.strikeT = this.strikeDur = .3; } if (dr.hp <= 0) destroyDoor(dr, this.vx, this.vy); }
      else if (hit.tile === 2 && Math.random() < dt * 1.5) shatterGlass(hit.tx, hit.ty, this.vx, this.vy, 'z');
    }
    if (P.alive && P.z < 8) { const dx = this.x - P.x, dy = this.y - P.y, dd = Math.hypot(dx, dy), rr = this.r + P.r - 2; if (dd < rr && dd > .01) { const ox = this.x, oy = this.y; this.x = P.x + dx / dd * rr; this.y = P.y + dy / dd * rr; if (circleHits(this, false)) { this.x = ox; this.y = oy; } } }
    updateRig(this, dt);
    return hit;
  }
}

/* ---------- acid ---------- */
function lob(src, tx, ty, o = {}) {
  const d = dist(src.x, src.y, tx, ty), T = clamp(d / 330, .45, 1.15);
  Zombies.globs.push({ x0: src.x, y0: src.y, x1: tx, y1: ty, x: src.x, y: src.y, z: 0, t: 0, T, H: 40 + d * .2, dmg: (src.def.spit || 14) * src.dmgK, big: !!o.big, near: false });
  Snd.play('zspit');
}
function acidBurst(x, y, R, dmg, src) {
  Snd.play('zburst'); Cam.addShake(.4); G.glows.push({ x, y, r: R * 2.2, t: .45, max: .45, col: ACID });
  for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, s = rand(60, 360); FX.add({ type: 'blood', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, max: rand(.2, .5), size: rand(2, 4.5), col: '#9be22a', drag: 4, bake: true }); }
  FX.dust(x, y, 10, 'rgba(150,220,60,');
  Zombies.pools.push({ x, y, r: R * .75, t: 0, life: 6, dps: 16, seed: Math.random() * 1e6 | 0 });
  if (P.alive) { const dd = dist(x, y, P.x, P.y); if (dd < R && P.z < 8) hurtPlayer(dmg * (1 - dd / R * .5), x, y); }
  for (const e of Enemies) if (e.alive && e !== src && !e.def.acidImmune) { const dd = dist(x, y, e.x, e.y); if (dd < R) { const a = Math.atan2(e.y - y, e.x - x); e.hurt(140 * (1 - dd / R * .5), { env: true, acid: true, dir: a, kx: Math.cos(a) * 220, ky: Math.sin(a) * 220 }); } }
}

/* ---------- director: spawning, objectives, hazards, drawing ---------- */
const Zombies = {
  pools: [], globs: [], boss: null, t: 0, spawnT: 0, surgeT: 0, supplyT: 0, pAcc: 0, pTick: 0, quiet: false, surgeMark: null, lastGroan: 0, sfx: false,
  clear() { this.pools.length = 0; this.globs.length = 0; this.boss = null; this.t = 0; this.quiet = false; this.surgeMark = null; this.pAcc = 0; Flow.D = null; },
  start(m) {
    this.clear(); if (!m.zombie) return;
    const h = m.horde; this.spawnT = 2.5; this.surgeT = h.surge * .6; this.supplyT = 40;
    if (!this.sfx && Snd.ctx) { this.sfx = true; for (const k of ZSFX) Snd.loadSmp(k); }
    // OUTBREAK ARMORY: your loadout, topped up to three guns, with deeper reserves for horde fighting
    const kit = Save.data.loadout.slice(); for (const id of ['shotgun', 'smg', 'flame']) if (kit.length < 3 && !kit.includes(id)) kit.push(id);
    this.dress(m); this.beatT = 0; this.scareT = rand(8, 14); this.flkT = 0;
    P.slots = kit.map(id => ({ id, mag: WEAPONS[id].mag, reserve: Math.round(WEAPONS[id].reserve * (1 + .35 * upg('ammo')) * 1.6) })); P.cur = 0; P.weapon = kit[0];
  },
  count() { let n = 0; for (const e of Enemies) if (e.alive && e.zombie) n++; return n; },
  pickType(mix, prog) { let tot = 0; const w = []; for (const k in mix) { const v = Math.max(0, lerp(mix[k][0], mix[k][1], prog)); w.push([k, v]); tot += v; } let r = Math.random() * tot; for (const [k, v] of w) { if ((r -= v) <= 0) return k; } return 'walker'; },
  spawnTile(min, max, near) {
    let c = World.spawnTiles.filter(t => { if (!walkT(tIdx(t.tx, t.ty))) return false; const x = t.tx * TS + 20, y = t.ty * TS + 20, d = dist(x, y, near ? near.x : P.x, near ? near.y : P.y); return d > min && d < max && (near || !losClear(x, y, P.x, P.y)); });
    if (!c.length && !near) c = World.spawnTiles.filter(t => dist(t.tx * TS + 20, t.ty * TS + 20, P.x, P.y) > 360);
    if (!c.length) c = World.spawnTiles; return c.length ? pick(c) : null;
  },
  spawnAt(type, t, j = 8) {
    if (type === 'brute' && Enemies.filter(e => e.alive && e.type === 'brute').length >= 1 + Math.floor(this.prog * 2)) type = 'walker';
    const e = spawnEnemy(type, t.tx * TS + 20 + rand(-j, j), t.ty * TS + 20 + rand(-j, j), { hunt: true, emerge: true }); e.aim = Math.atan2(P.y - e.y, P.x - e.x); return e;
  },
  surge(n, mix, prog) {
    const t0 = this.spawnTile(480, 1200); if (!t0) return;
    const cx = t0.tx * TS + 20, cy = t0.ty * TS + 20, near = World.spawnTiles.filter(t => dist(t.tx * TS + 20, t.ty * TS + 20, cx, cy) < 150 && walkT(tIdx(t.tx, t.ty)));
    for (let i = 0; i < n; i++) G.after(i * .14, () => { if (!this.quiet && G.state === 'play') this.spawnAt(this.pickType(mix, prog), pick(near.length ? near : [t0]), 14); });
    this.surgeMark = { x: cx, y: cy, t: 3.5 }; Style.note('HORDE INCOMING', null, 2); Snd.play('sting'); Cam.addShake(.2);
  },
  summon(boss) { if (this.count() > 34) return; const types = ['runner', 'runner', 'runner', 'spitter'].concat(boss.phase2 ? ['bloater', 'runner'] : []); for (const ty of types) { const t = this.spawnTile(40, 260, boss); if (t) this.spawnAt(ty, t, 10); } },
  spawnBoss() { const t = this.spawnTile(420, 900); if (!t) return; this.boss = spawnEnemy('patient', t.tx * TS + 20, t.ty * TS + 20, { hunt: true, emerge: true }); Style.note('PATIENT ZERO HAS AWOKEN', null, 2); Snd.play('sting'); Snd.play('zroar'); Cam.addShake(.6); this.surgeMark = { x: this.boss.x, y: this.boss.y, t: 4 }; },
  onBossDead(b) {
    this.quiet = true; Style.note('THE HORDE GOES QUIET', null, 2); Snd.play('sting'); G.flash = Math.max(G.flash, .4); Cam.addShake(.8); acidBurst(b.x, b.y, 150, 0, b);
    for (const e of Enemies) if (e.alive && e.zombie && e !== b) { const z = e; G.after(.15 + dist(b.x, b.y, z.x, z.y) / 900, () => { if (!z.alive) return; z.alive = false; z.state = 'dead'; z.deathDir = Math.random() * TAU; FX.blood(z.x, z.y, z.deathDir, 6, z.blood); Snd.play('zdie'); }); }
  },
  objective(dt) {
    const m = MISSIONS[G.mi], h = m.horde, kills = G.stats.kills; this.t += dt;
    const prog = this.prog = clamp(h.goal === 'survive' ? this.t / h.n : kills / h.n, 0, 1);
    if (!this.quiet && P.alive) { // spawn pressure climbs with progress (and keeps coming while you run for the exit)
      const cap = Math.min(30, Math.round(lerp(h.cap[0], h.cap[1], prog) * ZD())), rate = lerp(h.rate[0], h.rate[1], prog) * ZD() * (G.phase === 'exit' ? 1.2 : 1) * (this.boss ? .55 : 1);
      let alive = this.count(); this.spawnT -= dt * rate;
      while (this.spawnT <= 0) { this.spawnT += 1; if (alive < cap) { const t = this.spawnTile(440, 1150); if (t) { this.spawnAt(this.pickType(h.mix, prog), t); alive++; } } }
      this.surgeT -= dt; if (this.surgeT <= 0) { this.surgeT = h.surge * rand(.85, 1.15); const room = Math.min(40, Math.round(cap * 1.7)) - alive, n = Math.min(room, Math.round(lerp(h.surgeN[0], h.surgeN[1], prog) * ZD())); if (n >= 3) this.surge(n, h.mix, prog); else this.surgeT = 4; } // a surge only breaks the cap so far: hordes stay readable
      this.supplyT -= dt; if (this.supplyT <= 0) { this.supplyT = 40; const t = this.spawnTile(140, 480, P); if (t) { World.pickups.push({ x: t.tx * TS + 20, y: t.ty * TS + 20, type: Math.random() < .3 ? 'health' : 'ammo', t: 0 }); Style.note('SUPPLY CACHE NEARBY', null, 0); } }
    }
    if (G.phase === 'fight') {
      let done = false;
      if (h.goal === 'survive') { const r = Math.max(0, h.n - this.t); G.objective = `SURVIVE THE HORDE — ${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`; done = r <= 0; }
      else if (h.goal === 'kills') { G.objective = `KILL THE INFECTED — ${Math.min(kills, h.n)} / ${h.n}`; done = kills >= h.n; }
      else if (!this.boss) { G.objective = `BREAK THROUGH THE HORDE — ${Math.min(kills, h.n)} / ${h.n}`; if (kills >= h.n) this.spawnBoss(); }
      else { G.objective = 'KILL PATIENT ZERO'; done = !this.boss.alive; }
      if (done) { G.phase = 'exit'; World.exitOpen = true; Style.note(h.goal === 'survive' ? 'EXTRACTION READY' : this.quiet ? 'OUTBREAK CONTAINED' : 'AREA SECURED — GET OUT', null, 2); }
    } else { G.objective = this.quiet ? 'REACH THE EXTRACTION POINT' : 'REACH THE EXTRACTION POINT — THEY ARE STILL COMING'; if (P.alive && dist(P.x, P.y, World.exit.x, World.exit.y) < World.exit.r) finishMission(); }
    G.hint = '';
  },
  update(dt) {
    if (!(MISSIONS[G.mi] || {}).zombie) return;
    Flow.update(dt); this.atmosphere(dt);
    if (this.surgeMark && (this.surgeMark.t -= dt) <= 0) this.surgeMark = null;
    for (const g of this.globs) {
      g.t += dt; const u = Math.min(1, g.t / g.T); g.x = lerp(g.x0, g.x1, u); g.y = lerp(g.y0, g.y1, u); g.z = Math.sin(Math.PI * u) * g.H;
      if (Math.random() < .4) FX.add({ type: 'blood', x: g.x, y: g.y - g.z, vx: rand(-20, 20), vy: rand(-20, 20), t: 0, max: .25, size: 1.6, col: '#b6ff3a', drag: 2 });
      if (P.alive && dist(g.x1, g.y1, P.x, P.y) < 70) g.near = true;
      if (u >= 1) {
        g.dead = true; Snd.play('zsplash'); const R = g.big ? 46 : 34;
        for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, s = rand(40, 200); FX.add({ type: 'blood', x: g.x1, y: g.y1, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, max: rand(.15, .35), size: rand(1.5, 3.5), col: '#9be22a', drag: 4, bake: true }); }
        G.glows.push({ x: g.x1, y: g.y1, r: 140, t: .25, max: .25, col: ACID });
        if (!solidCode(tileOf(g.x1), tileOf(g.y1), true)) this.pools.push({ x: g.x1, y: g.y1, r: g.big ? 52 : 40, t: 0, life: 4.5, dps: 12, seed: Math.random() * 1e6 | 0 });
        const dd = dist(g.x1, g.y1, P.x, P.y);
        if (P.alive && dd < R && P.z < 8 && P.iframes <= 0) hurtPlayer(g.dmg, g.x1, g.y1);
        else if (P.alive && g.near && dd < 90) { Style.bonus(40, 'ACID DODGE'); G.stats.dodges++; }
      }
    }
    this.globs = this.globs.filter(g => !g.dead);
    let inAcid = 0;
    for (const p of this.pools) {
      p.t += dt;
      if (P.alive && P.z < 8 && dist(P.x, P.y, p.x, p.y) < p.r) inAcid = Math.max(inAcid, p.dps);
      for (const e of Enemies) if (e.alive && e.zombie && !e.def.acidImmune && dist(e.x, e.y, p.x, p.y) < p.r) { e.acidAcc += 9 * dt; if (e.acidAcc >= 6) { const a = e.acidAcc; e.acidAcc = 0; e.hurt(a, { acid: true, env: true, quiet: true }); } }
      if (p.t >= p.life) { const d = World.dx; d.fillStyle = 'rgba(90,120,20,.18)'; d.beginPath(); d.arc(p.x, p.y, p.r * .8, 0, TAU); d.fill(); }
    }
    this.pools = this.pools.filter(p => p.t < p.life);
    if (inAcid) { this.pAcc += inAcid * (DIFF().dmg + .2) * dt; this.pTick -= dt; if (this.pTick <= 0 && this.pAcc >= 1) { this.pTick = .45; const a = this.pAcc; this.pAcc = 0; if (hurtPlayer(a, P.x, P.y + 1)) { Snd.play('sizzle'); FX.dust(P.x, P.y, 3, 'rgba(160,230,60,'); } } }
    else this.pAcc = 0;
  },
  drawGround(x, on) {
    for (const p of this.pools) {
      if (!on(p.x, p.y, p.r)) continue; const a = clamp(Math.min(p.t * 4, p.life - p.t), 0, 1);
      const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(165,240,40,${.6 * a})`); g.addColorStop(.7, `rgba(110,190,20,${.4 * a})`); g.addColorStop(1, 'rgba(80,140,10,0)');
      x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, TAU); x.fill();
      const r = RNG(p.seed); x.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) { const bx = p.x + (r() - .5) * p.r * 1.1, by = p.y + (r() - .5) * p.r * 1.1, ph = (G.time * 1.4 + r()) % 1; x.strokeStyle = `rgba(220,255,140,${a * (1 - ph) * .8})`; x.beginPath(); x.arc(bx, by, 1 + ph * 4, 0, TAU); x.stroke(); }
    }
    for (const g of this.globs) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(g.x, g.y, 6, 4, 0, 0, TAU); x.fill(); }
  },
  drawExtra(x, e) {
    const J = e.rig.J; if (!J || !e.alive) return; const k = J.k, d = e.def;
    { const r = RNG(e.id * 97 + 3); x.fillStyle = 'rgba(105,6,10,.85)'; for (let i = 0; i < 3; i++) { const t = r(); x.beginPath(); x.arc(lerp(J.hip.x, J.chest.x, t) + (r() - .5) * 4 * k, lerp(J.hip.y, J.chest.y, t) + (r() - .5) * 4 * k, (1.2 + r() * 1.6) * k, 0, TAU); x.fill(); } } // bite wounds
    if (e.emerge > 0) { x.fillStyle = 'rgba(30,40,20,.7)'; x.beginPath(); x.ellipse(e.x, e.y + 2, 18 * e.baseScale, 12 * e.baseScale, 0, 0, TAU); x.fill(); }
    if (d.kind === 'bloater') {
      const sw = 1 + Math.sin(G.time * 6 + e.id) * .06 + (e.atkT > 0 ? (1 - e.atkT / d.windup) * .7 : 0), bx = lerp(J.hip.x, J.chest.x, .55), by = lerp(J.hip.y, J.chest.y, .55);
      x.fillStyle = e.atkT > 0 && Math.sin(G.rt * 40) > 0 ? '#f4ffd0' : '#8d9c3c'; x.beginPath(); x.ellipse(bx, by, 9 * k * sw, 8 * k * sw, 0, 0, TAU); x.fill();
      x.strokeStyle = '#c6d65a'; x.lineWidth = 1.2; x.stroke(); x.fillStyle = '#e8f070'; x.beginPath(); x.arc(bx + 3 * k, by - 2 * k, 1.8 * k, 0, TAU); x.arc(bx - 3 * k, by + 3 * k, 1.4 * k, 0, TAU); x.fill();
    }
    if (d.kind === 'brute') { x.fillStyle = d.col.limb; x.beginPath(); x.arc(J.shR.x, J.shR.y, 4.5 * k, 0, TAU); x.arc(J.shL.x, J.shL.y, 4.5 * k, 0, TAU); x.fill(); }
    if (d.boss) { x.strokeStyle = `rgba(${ACID},${.35 + .2 * Math.sin(G.time * 4)})`; x.lineWidth = 2; x.beginPath(); x.arc(e.x, e.y, 26 * k, 0, TAU); x.stroke(); }
  },
  drawAir(x, on) {
    if (this.dark()) this.drawBeam(x);
    for (const p of this.pools) if (on(p.x, p.y, p.r)) { const a = clamp(Math.min(p.t * 4, p.life - p.t), 0, 1); const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.3); g.addColorStop(0, `rgba(${ACID},${.16 * a})`); g.addColorStop(1, `rgba(${ACID},0)`); x.fillStyle = g; x.fillRect(p.x - p.r * 1.3, p.y - p.r * 1.3, p.r * 2.6, p.r * 2.6); }
    for (const g of this.globs) {
      const u = Math.min(1, g.t / g.T), R = g.big ? 46 : 34; // landing telegraph
      x.strokeStyle = `rgba(${ACID},${.2 + .55 * u})`; x.lineWidth = 1.5 + u * 1.5; x.setLineDash([6, 6]); x.beginPath(); x.arc(g.x1, g.y1, R * (1.25 - .25 * u), 0, TAU); x.stroke(); x.setLineDash([]);
      const gy = g.y - g.z, rr = g.big ? 9 : 6, gr = x.createRadialGradient(g.x, gy, 0, g.x, gy, rr * 3); gr.addColorStop(0, 'rgba(235,255,170,1)'); gr.addColorStop(.35, `rgba(${ACID},.8)`); gr.addColorStop(1, `rgba(${ACID},0)`);
      x.fillStyle = gr; x.beginPath(); x.arc(g.x, gy, rr * 3, 0, TAU); x.fill();
    }
    for (const e of Enemies) {
      if (!e.alive || !e.zombie || !on(e.x, e.y, 400)) continue; const J = e.rig.J;
      if (e.cwT > 0) { x.strokeStyle = `rgba(255,60,40,${.35 + .35 * Math.sin(G.rt * 25)})`; x.lineWidth = 14; x.setLineDash([16, 10]); x.beginPath(); x.moveTo(e.x, e.y); x.lineTo(e.x + Math.cos(e.aim) * 340, e.y + Math.sin(e.aim) * 340); x.stroke(); x.setLineDash([]); }
      if (e.def.boss && e.atkT > 0) { x.strokeStyle = `rgba(255,70,50,${.3 + .5 * (1 - e.atkT / e.def.windup)})`; x.lineWidth = 3; x.beginPath(); x.arc(e.x, e.y, 95, 0, TAU); x.stroke(); }
      if (e.def.kind === 'bloater' && e.atkT > 0) { x.strokeStyle = `rgba(${ACID},${.3 + .4 * Math.sin(G.rt * 30)})`; x.lineWidth = 2; x.beginPath(); x.arc(e.x, e.y, 95, 0, TAU); x.stroke(); }
      if (e.spitW > 0 && J) { const s = 3 + (1 - e.spitW / (e.def.boss ? .8 : .6)) * (e.def.boss ? 10 : 5); const gr = x.createRadialGradient(J.head.x, J.head.y, 0, J.head.x, J.head.y, s * 3); gr.addColorStop(0, 'rgba(235,255,170,1)'); gr.addColorStop(1, `rgba(${ACID},0)`); x.fillStyle = gr; x.beginPath(); x.arc(J.head.x, J.head.y, s * 3, 0, TAU); x.fill(); }
      if (J && e.mode === 'hunt') { x.fillStyle = e.def.col.accent; x.globalAlpha = .7; x.beginPath(); x.arc(J.head.x + Math.cos(e.aim) * 2.5 * J.k, J.head.y + Math.sin(e.aim) * 2.5 * J.k, 1.4 * J.k, 0, TAU); x.fill(); x.globalAlpha = 1; } // eyes glow in the dark
    }
  },
  drawHUD(x, w, h, S, camx, camy) {
    if (!(MISSIONS[G.mi] || {}).zombie) return;
    const b = this.boss;
    if (b && b.alive && b.emerge <= 0) {
      const bw = Math.min(460, w * .5), bx = w / 2 - bw / 2, by = Input.touch ? 58 : 20;
      x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(bx - 3, by - 3, bw + 6, 16); x.fillStyle = b.phase2 ? '#ff3b2e' : '#b6ff00'; x.fillRect(bx, by, bw * clamp(b.hp / b.maxHp, 0, 1), 10);
      x.font = '900 12px Segoe UI, Arial'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('PATIENT ZERO' + (b.phase2 ? ' — ENRAGED' : ''), w / 2, by + 30); x.textAlign = 'left';
    }
    const sm = this.surgeMark;
    if (sm) {
      const sx = w / 2 + (sm.x - camx) * S, sy = h / 2 + (sm.y - camy) * S;
      if (sx < 0 || sy < 0 || sx > w || sy > h) { const a = Math.atan2(sy - h / 2, sx - w / 2), r = Math.min(w, h) / 2 - 46; x.save(); x.translate(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); x.rotate(a); x.globalAlpha = .55 + .45 * Math.sin(G.rt * 10); x.fillStyle = '#b6ff00'; x.beginPath(); x.moveTo(18, 0); x.lineTo(-10, -13); x.lineTo(-4, 0); x.lineTo(-10, 13); x.fill(); x.restore(); x.globalAlpha = 1; }
    }
    const n = this.count(); x.font = '800 11px Segoe UI, Arial'; x.textAlign = 'left'; x.fillStyle = '#b6ff00'; x.fillText(`INFECTED NEARBY: ${n}`, 26, 96);
  }
};

/* ---------- comic: expansion prologue, briefings, epilogue ---------- */
const ZMB = { col: '#7d9a4a', visor: ZEYE }, ZARMS = [1.45, 1.7, 1.3, 1.8];
Object.assign(Scene, {
  zlab(c, W, H) {
    Art.sky(c, W, H, '#020805', '#0b2415'); Art.floor(c, W, H, H * .84, '#030a06');
    for (let i = 0; i < 4; i++) {
      const x = W * (.08 + i * .23), y = H * .16, w = Math.min(64, W * .12), h = H * .6, broken = i === 2;
      c.fillStyle = '#06140c'; c.fillRect(x - 4, y - 8, w + 8, h + 16);
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(120,255,90,.15)'); g.addColorStop(1, 'rgba(120,255,90,.5)'); c.fillStyle = g; c.fillRect(x, y + (broken ? h * .62 : 8), w, broken ? h * .38 : h - 8);
      Art.glow(c, x + w / 2, y + h * .6, 90, 'rgba(110,255,80,.16)');
      if (!broken) Art.fig(c, x + w / 2, y + h - 6, H / 190, { arms: [.15, .1, -.15, -.1], legs: [.1, 0, -.1, 0], noVisor: true, col: 'rgba(8,26,12,.9)' });
      c.strokeStyle = 'rgba(170,255,150,.35)'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    }
    Art.shards(c, W * .62, H * .74, 26, 70, 21);
    Art.fig(c, W * .62, H * .86, H / 150, { arms: ZARMS, lean: .25, legs: [.6, .2, -.4, .3] }, ZMB);
    Art.vignette(c, W, H);
  },
  zstreet(c, W, H) {
    Art.sky(c, W, H, '#050b07', '#183020'); Art.skyline(c, W, H * .66, 61, '#08120c', 'rgba(170,255,120,1)', 30, 110);
    c.fillStyle = 'rgba(120,200,90,.08)'; c.fillRect(0, H * .5, W, H * .35); Art.floor(c, W, H, H * .9, '#040806');
    const r = RNG(77); for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) { const s = H / 260 * (.6 + row * .3); Art.fig(c, W * (.42 + r() * .56), H * (.7 + row * .1), s, { arms: ZARMS, lean: .15 + r() * .25, f: -1, legs: [.5 * (r() - .5), .2, -.4 * r(), .3], col: row < 2 ? '#24331c' : '#6f8a44', noVisor: row < 2 }, ZMB); }
    const tip = Art.fig(c, W * .14, H * .9, H / 150, { arms: AIM, gun: 13 }); Art.flash(c, tip.x, tip.y, 13); Art.tracer(c, tip.x, tip.y, W * .62, H * .78);
    Art.sfx(c, 'BRAAP!', W * .25, H * .3, Math.min(36, W * .05), '#b6ff00'); Art.vignette(c, W, H);
  },
  zspit(c, W, H) {
    c.fillStyle = '#030504'; c.fillRect(0, 0, W, H); Art.floor(c, W, H, H * .84, '#050806');
    for (const [px, pr] of [[.32, W * .07], [.55, W * .045]]) { const g = c.createRadialGradient(W * px, H * .86, 0, W * px, H * .86, pr); g.addColorStop(0, 'rgba(170,255,60,.7)'); g.addColorStop(1, 'rgba(90,160,20,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(W * px, H * .86, pr, pr * .3, 0, 0, TAU); c.fill(); }
    const sx = W * .82, sy = H * .84; Art.fig(c, sx, sy, H / 160, { f: -1, arms: [.9, 1.4, .6, 1.2], lean: -.3 }, { col: '#8f9a28', visor: '#b6ff00' });
    Art.fig(c, W * .66, H * .84, H / 140, { f: -1, arms: ZARMS, lean: .15 }, { col: '#6c7a2c', visor: '#ffe14a' }); c.fillStyle = '#8d9c3c'; c.beginPath(); c.arc(W * .66 - 3, H * .84 - H / 140 * 30, H / 140 * 10, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(182,255,0,.8)'; c.setLineDash([6, 7]); c.lineWidth = 3; c.beginPath(); c.moveTo(sx - 16, sy - H * .3); c.quadraticCurveTo(W * .55, H * .02, W * .32, H * .8); c.stroke(); c.setLineDash([]);
    Art.glow(c, W * .44, H * .26, 40, 'rgba(182,255,0,.6)'); c.fillStyle = '#d8ff70'; c.beginPath(); c.arc(W * .44, H * .26, 7, 0, TAU); c.fill();
    Art.speed(c, W * .2, H * .8, 0, 12, 80, 5); Art.fig(c, W * .2, H * .84 + 4, H / 160, { rot: -1.25, arms: [2.9, 3.0, 2.5, 3.2], legs: [.1, .1, .7, -1.2], gun: 13, gunA: 1.25 });
    Art.sfx(c, 'SPLTCH!', W * .36, H * .56, Math.min(30, W * .045), '#b6ff00'); Art.vignette(c, W, H);
  },
  zroof(c, W, H) {
    Art.sky(c, W, H, '#060a10', '#20301c'); Art.skyline(c, W, H * .6, 83, '#0a100c', 'rgba(255,220,150,1)', 20, 70);
    c.fillStyle = '#0b0d0f'; c.fillRect(0, H * .62, W, H); c.strokeStyle = 'rgba(255,210,60,.45)'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(W * (.1 + i * .2), H * .68); c.lineTo(W * (.06 + i * .2), H); c.stroke(); }
    const r = RNG(5); for (let i = 0; i < 12; i++) Art.fig(c, W * (.5 + r() * .46), H * (.72 + r() * .2), H / 300 * (.8 + r() * .5), { f: -1, arms: ZARMS, lean: .25 }, { col: i % 3 ? '#4f6a33' : '#7d9a4a', visor: ZEYE });
    Art.fig(c, W * .82, H * .97, H / 110, { f: -1, arms: [1.2, 1.3, .9, 1.5], lean: .15, legs: [.3, .1, -.3, .1] }, { col: '#3f4f28', visor: '#ff3b2e' });
    const tip = Art.fig(c, W * .18, H * .94, H / 150, { arms: AIM, gun: 15 }); Art.flash(c, tip.x, tip.y, 14); Art.tracer(c, tip.x, tip.y, W * .6, H * .8);
    Art.sfx(c, 'GRAAAH!', W * .72, H * .32, Math.min(32, W * .045), '#ff3b2e', .08); Art.vignette(c, W, H);
  },
  zboss(c, W, H) {
    Art.sky(c, W, H, '#050805', '#132a12'); Art.floor(c, W, H, H * .9, '#040604'); Art.glow(c, W * .8, H * .45, H * .7, 'rgba(160,255,60,.2)');
    Art.fig(c, W * .8, H * .9, H * .0105, { f: -1, arms: [1.2, 1.9, .8, 2.3], lean: .12, legs: [.35, .1, -.35, .1] }, { col: '#c9d0b8', visor: '#b6ff00' });
    c.fillStyle = 'rgba(182,255,0,.8)'; const r = RNG(9); for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(W * (.7 + r() * .2), H * (.4 + r() * .45), 2 + r() * 3, 0, TAU); c.fill(); }
    const tip = Art.fig(c, W * .15, H * .9, H / 170, { arms: AIM, gun: 13 }); Art.flash(c, tip.x, tip.y, 12); Art.tracer(c, tip.x, tip.y, W * .74, H * .5);
    Art.vignette(c, W, H);
  },
  zend(c, W, H) {
    Scene.dawn(c, W, H); for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(40,40,46,${.5 - i * .03})`; c.beginPath(); c.arc(W * .44 + 23 + Math.sin(i) * 12 + i * 6, H * .1 - i * 10, 14 + i * 3, 0, TAU); c.fill(); }
    Art.floor(c, W, H, H * .9, '#0c0c12'); Art.fig(c, W * .3, H * .9, H / 160, { arms: [.5, .2, -.5, -.2], legs: [.5, .1, -.5, .3], gun: 11, gunA: -1.4 });
    Art.vignette(c, W, H);
  }
});
const ZPROLOGUE = [[
  { s: 'zlab', span: 6, h: 250, cap: [['tl', 'Project Lazarus: the Syndicate\'s last secret. Bring dead operatives back — obedient.'], ['br', 'Three weeks after the Director fell, the vats cracked.']] },
  { s: 'zstreet', span: 3, h: 240, cap: [['tl', 'By midnight the lower floors belonged to the infected.'], ['br', 'Gunfire draws them. Fire stops them.']] },
  { s: 'zboss', span: 3, h: 240, cap: [['tl', 'Somewhere below, Patient Zero is still growing.']], say: ['Protocol\'s not finished.', 'l'] }
]];
const ZBRIEF = [
  ['zstreet', 'Walkers shamble, runners sprint, and every gunshot rings the dinner bell. Do not get surrounded.', 'Here we go again.'],
  ['zlab', 'Quarantine lockdown. Spitters lob acid — keep moving, never stand in the green.', null],
  ['zspit', 'The nest. Bloaters burst into acid that melts their own kind. Pop them inside the crowd.', 'Bring fire.'],
  ['zroof', 'Brutes charge in a straight line. Sidestep and let the wall stop them.', 'Ramps. Great.'],
  ['zboss', 'Patient Zero. Kill the source and the rest go quiet.', 'You missed one.']
];
function zBriefing(i) { const j = i - CAMPAIGN, m = MISSIONS[i], b = ZBRIEF[j]; return [[{ s: b[0], span: 6, h: 380, cap: [['tl', `Outbreak ${j + 1} — ${m.name}`], ['br', b[1]]], say: b[2] ? [b[2], 'l'] : null }]]; }
const ZENDING = [[
  { s: 'zboss', span: 3, h: 250, cap: [['tl', 'Patient Zero went down screaming.'], ['br', 'Across the tower, the infected dropped where they stood.']] },
  { s: 'zend', span: 3, h: 250, cap: [['tl', 'By sunrise the vats were ash.'], ['br', 'Protocol complete. Again.']] }
]];

/* ---------- survival horror layer: flashlight darkness, victims, lurking corpses, gore, grain, heartbeat, ambient scares ---------- */
const VICTIM = [{ limb: '#5c5f66', head: '#b9ada0' }, { limb: '#9a9a96', head: '#c4b6a6' }, { limb: '#2f3e5c', head: '#b9ada0' }, { limb: '#d8d8d4', head: '#c4b6a6' }, { limb: '#5a3a30', head: '#b0a090' }];
const ZSKIN = [{ limb: '#6d6a62', head: '#9a9488' }, { limb: '#4c5566', head: '#948c80' }, { limb: '#8a8a86', head: '#a8a294' }, { limb: '#5a3a32', head: '#8e8578' }, { limb: '#6f7a5a', head: '#8f9a78' }];
const SCRAWL = ['HELP', 'THEY GET UP', 'DONT LET THEM BITE', 'RUN', 'NOT DEAD', 'GOD HELP US'];
ZSFX.push('heart', 'metal_clang');
Object.assign(SFX, {
  heart() { if (!Snd.sample('heart', .8, 1)) { Snd.tone(.12, { f: 62, f2: 40, g: .5, dest: Snd.master }); Snd.tone(.12, { f: 58, f2: 38, g: .38, delay: .16, dest: Snd.master }); } },
  scream() { Snd.tone(1.3, { f: rand(700, 900), f2: rand(300, 420), type: 'sawtooth', g: .025 }); Snd.noise(1.2, { f: 1500, type: 'bandpass', q: 6, g: .05 }); },
  bang() { if (!Snd.sample('door_break', .22, .6 + Math.random() * .2)) Snd.noise(.3, { f: 300, g: .3 }); },
  clang() { if (!Snd.sample('metal_clang', .2, .7 + Math.random() * .2)) Snd.tone(.8, { f: 420, f2: 380, type: 'triangle', g: .05 }); }
});
// a dead body pressed into the floor decal: blood pool, drag trail, handprints, articulated corpse
function bakeCorpse(x, y, pal, o = {}) {
  const d = World.dx, dir = o.dir ?? rand(TAU), r = rand(20, 32);
  let g = d.createRadialGradient(x, y, 2, x, y, r * 1.3); g.addColorStop(0, 'rgba(95,4,8,.88)'); g.addColorStop(.65, 'rgba(70,3,6,.6)'); g.addColorStop(1, 'rgba(45,2,4,0)');
  d.fillStyle = g; d.beginPath(); d.ellipse(x, y, r * 1.3, r, dir, 0, TAU); d.fill();
  if (o.trail !== false && Math.random() < .65) { // dragged here
    const a = rand(TAU), len = rand(70, 170); d.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      d.strokeStyle = `rgba(80,4,8,${rand(.18, .35)})`; d.lineWidth = rand(3, 10); d.beginPath(); d.moveTo(x, y); let px = x, py = y;
      for (let s = 0; s < 8; s++) { const nx = px + Math.cos(a) * len / 8 + rand(-3, 3), ny = py + Math.sin(a) * len / 8 + rand(-3, 3); if (solidCode(tileOf(nx), tileOf(ny), true)) break; px = nx; py = ny; d.lineTo(px, py); }
      d.stroke();
    }
    d.fillStyle = 'rgba(90,5,9,.6)';
    for (let s = 1; s < 4; s++) { const hx = x + Math.cos(a) * len * s / 4 + rand(-8, 8), hy = y + Math.sin(a) * len * s / 4 + rand(-8, 8); if (solidCode(tileOf(hx), tileOf(hy), true)) break; d.beginPath(); d.ellipse(hx, hy, 3.2, 4, a, 0, TAU); d.fill(); for (let f = 0; f < 4; f++) { const fa = a - .6 + f * .4; d.beginPath(); d.arc(hx + Math.cos(fa) * 6, hy + Math.sin(fa) * 6, 1.3, 0, TAU); d.fill(); } }
  }
  for (let i = 0; i < 8; i++) { d.fillStyle = `rgba(${90 + Math.random() * 40 | 0},4,8,${rand(.4, .8)})`; d.beginPath(); d.arc(x + rand(-r * 1.6, r * 1.6), y + rand(-r * 1.6, r * 1.6), rand(1, 3.5), 0, TAU); d.fill(); }
  if (o.body !== false) {
    const c = { x, y, vx: 0, vy: 0, z: 0, scale: 1, zombie: true, aim: rand(TAU), state: 'dead', rig: makeRig(), deathDir: dir };
    Object.assign(c.rig, { lean: 1, dead: 1, bd: dir, flip: 1, tuck: 0, spd: 0 });
    const J = computeJoints(c); d.globalAlpha = .92; drawRig(d, c, { limb: pal.limb, head: pal.head, gun: '#000', accent: pal.limb }, J); d.globalAlpha = 1;
    d.fillStyle = 'rgba(110,6,10,.8)'; d.beginPath(); d.arc(J.chest.x + rand(-2, 2), J.chest.y + rand(-2, 2), rand(2.5, 4), 0, TAU); d.arc(J.head.x, J.head.y, 2.2, 0, TAU); d.fill();
  }
}
Object.assign(Zombies, {
  cone: null, beatT: 0, scareT: 12, flkT: 0, grain: null,
  dark() { const m = MISSIONS[G.mi]; return !!(m && m.zombie) && (G.state === 'play' || G.state === 'pause' || G.state === 'dead' || G.state === 'results'); },
  dress(m) {
    const W = World, R = RNG(m.seed * 31 + 7), free = r => { const out = []; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { const i = tIdx(x, y); if (walkT(i) && !W.doorAt[i] && W.reach[i] >= 0) out.push([x, y]); } return out; };
    for (const l of W.lights) { const inStart = W.startRoom && tileOf(l.x) >= W.startRoom.x0 && tileOf(l.x) <= W.startRoom.x1 && tileOf(l.y) >= W.startRoom.y0 && tileOf(l.y) <= W.startRoom.y1; const q = R(); if (!inStart && q < .4) l.on = false; else if (q < .8) l.flick = true; }
    const spots = [];
    for (const r of W.rooms) {
      if (r.corr || r === W.startRoom) continue; const cells = free(r); if (!cells.length) continue;
      const n = R() < .75 ? 1 + (R() < .4 ? 1 : 0) : 0;
      for (let k = 0; k < n; k++) { const c = cells[Math.floor(R() * cells.length)]; spots.push({ x: c[0] * TS + 20 + rand(-8, 8), y: c[1] * TS + 20 + rand(-8, 8) }); }
      if (R() < .45) for (let k = 0; k < 6; k++) { const c = cells[Math.floor(R() * cells.length)]; bakeCorpse(c[0] * TS + 20, c[1] * TS + 20, VICTIM[0], { body: false, trail: false }); } // gore without a body
    }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    let lurk = m.lurk || 0;
    for (const s of spots) {
      const pal = m.theme === 'lab' && R() < .5 ? VICTIM[3] : VICTIM[Math.floor(R() * VICTIM.length)];
      if (lurk > 0 && dist(s.x, s.y, W.start.x, W.start.y) > 320) { lurk--; bakeCorpse(s.x, s.y, pal, { body: false }); const z = spawnEnemy('walker', s.x, s.y, { lurk: true }); z.skin = { limb: pal.limb, head: pal.head, gun: '#000', accent: pal.limb }; }
      else bakeCorpse(s.x, s.y, pal);
    }
    // blood smeared on walls, scrawled warnings on the floor
    const d = World.dx;
    for (let n = 0; n < W.W * W.H / 45; n++) {
      const tx = 1 + Math.floor(R() * (W.W - 2)), ty = 1 + Math.floor(R() * (W.H - 2)), t = W.T[tIdx(tx, ty)]; if (t !== 1 && t !== 3) continue;
      const opens = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ox, oy]) => W.T[tIdx(tx + ox, ty + oy)] === 0); if (!opens.length) continue;
      const [ox, oy] = opens[0], ex = tx * TS + 20 + ox * 19, ey = ty * TS + 20 + oy * 19;
      d.fillStyle = `rgba(${80 + R() * 40 | 0},4,8,${.35 + R() * .4})`;
      for (let k = 0; k < 5; k++) { const s = (R() - .5) * 30; d.beginPath(); d.ellipse(ex + (oy ? s : 0), ey + (ox ? s : 0), ox ? 2.5 : 4 + R() * 4, oy ? 2.5 : 4 + R() * 4, 0, 0, TAU); d.fill(); }
      if (R() < .5) { d.fillRect(ex - (oy ? 1 : 0) + (ox ? ox * 2 : rand(-10, 10)), ey + (oy ? oy * 2 : rand(-10, 10)), ox ? rand(10, 26) * ox : 2, oy ? rand(10, 26) * oy : 2); }
    }
    const rooms = W.rooms.filter(r => !r.corr && r !== W.startRoom);
    for (let n = 0; n < 2 && rooms.length; n++) {
      const r = rooms[Math.floor(R() * rooms.length)], cells = free(r); if (!cells.length) continue; const c = cells[Math.floor(R() * cells.length)];
      d.save(); d.translate(c[0] * TS + 20, c[1] * TS + 20); d.rotate(rand(-.5, .5)); d.font = 'italic 900 22px Impact, Arial Black, sans-serif'; d.textAlign = 'center'; d.fillStyle = 'rgba(110,6,10,.75)'; d.fillText(SCRAWL[Math.floor(R() * SCRAWL.length)], 0, 0);
      d.fillStyle = 'rgba(110,6,10,.5)'; for (let k = 0; k < 6; k++) d.fillRect(rand(-40, 40), rand(2, 6), 1.5, rand(4, 12)); d.restore();
    }
  },
  // the player's flashlight cuts a wall-occluded cone out of the darkness
  flashHole(lx) {
    const a = P.aim, Rr = 440, half = .48, N = 28, pts = [];
    for (let i = 0; i <= N; i++) {
      const t = a - half + 2 * half * i / N, cx = Math.cos(t), cy = Math.sin(t); let d = 18;
      for (; d < Rr; d += 8) { const c = solidCode(tileOf(P.x + cx * d), tileOf(P.y + cy * d), true); if (c === 1 || c === 3 || c === 9) { d += 6; break; } }
      pts.push(P.x + cx * d, P.y + cy * d);
    }
    this.cone = pts; this.flkT -= .016;
    const flick = this.flkT > 0 ? (Math.random() < .5 ? .15 : .7) : P.alive ? 1 : .4;
    lx.save(); lx.globalAlpha = flick; lx.beginPath(); lx.moveTo(P.x, P.y); for (let i = 0; i < pts.length; i += 2) lx.lineTo(pts[i], pts[i + 1]); lx.closePath();
    const g = lx.createRadialGradient(P.x, P.y, 8, P.x, P.y, Rr); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); lx.fillStyle = g; lx.fill();
    lx.globalAlpha = 1; const h = lx.createRadialGradient(P.x, P.y, 0, P.x, P.y, 95); h.addColorStop(0, 'rgba(255,255,255,.55)'); h.addColorStop(1, 'rgba(255,255,255,0)'); lx.fillStyle = h; lx.fillRect(P.x - 95, P.y - 95, 190, 190); lx.restore();
  },
  drawBeam(x) {
    const p = this.cone; if (!p || this.flkT > 0) return;
    x.beginPath(); x.moveTo(P.x, P.y); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath();
    const g = x.createRadialGradient(P.x, P.y, 10, P.x, P.y, 440); g.addColorStop(0, 'rgba(255,240,205,.09)'); g.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = g; x.fill();
  },
  post(x, w, h) { // film grain, a sick tint and a heavier vignette
    if (!this.dark()) return;
    if (!this.grain) { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), im = g.createImageData(160, 160); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = Math.random() * 40 | 0; } g.putImageData(im, 0, 0); this.grain = x.createPattern(c, 'repeat'); }
    x.save(); x.fillStyle = 'rgba(40,10,6,.08)'; x.fillRect(0, 0, w, h);
    x.translate(Math.random() * 160 | 0, Math.random() * 160 | 0); x.fillStyle = this.grain; x.globalAlpha = .55; x.fillRect(-160, -160, w + 320, h + 320); x.restore();
    const v = x.createRadialGradient(w / 2, h / 2, h * .32, w / 2, h / 2, h * .85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  },
  atmosphere(dt) {
    if (!P.alive) return;
    let near = 0; for (const e of Enemies) if (e.alive && e.zombie && e.mode === 'hunt' && e.dP < 230) near++;
    this.beatT -= dt; if ((P.hp < P.maxHp * .35 || near >= 4) && this.beatT <= 0) { Snd.play('heart'); this.beatT = P.hp < P.maxHp * .2 ? .55 : .85; }
    this.scareT -= dt;
    if (this.scareT <= 0) {
      this.scareT = rand(10, 22); const q = Math.random();
      if (q < .25) Snd.play('scream'); else if (q < .45) Snd.play('bang'); else if (q < .6) Snd.play('clang');
      else if (q < .8) { this.flkT = rand(.6, 1.3); Snd.play('light'); } // the flashlight stutters
      else for (const l of World.lights) if (l.on && dist(l.x, l.y, P.x, P.y) < 450) { l.flick = true; break; }
    }
  }
});
