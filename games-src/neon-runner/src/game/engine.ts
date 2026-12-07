import { neonAudio } from './audio';
import { createLevel1 } from './level1';
import { currentMods, recordProgress, type Mods } from './unlocks';
import {
  AttackType,
  BossState,
  ComicCallout,
  Enemy,
  GameSettings,
  HudSnapshot,
  LevelData,
  Particle,
  Platform,
  PlayerState,
  Projectile,
  Rect,
} from './types';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  lightAttackPressed: boolean;
  heavyAttackPressed: boolean;
  gravityFlipPressed: boolean;
  gravityBlastPressed: boolean;
  crescentSlashPressed: boolean;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class GameEngine {
  public level: LevelData;
  public player: PlayerState;
  public boss: BossState;
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public callouts: ComicCallout[] = [];

  public camera = {
    x: 0,
    y: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    tilt: 0,
    zoom: 1,
    kickX: 0,
    kickY: 0,
  };
  public hitstopTimer = 0;
  public impactFlashTimer = 0;
  public gravityFlashTimer = 0;
  public elapsedTime = 0;
  public score = 0;
  public shardsCollected = 0;
  public totalShards = 0;
  public enemiesDefeated = 0;
  public maxCombo = 0;
  public levelTime = 0;
  public portalOpen = false;
  public checkpointNotice: string | null = null;
  private checkpointNoticeTimer = 0;

  public status: 'playing' | 'dead' | 'victory' = 'playing';
  /** Core Resonance upgrades unlocked from Kai's origin (see unlocks.ts). */
  public mods: Mods = currentMods();
  /** Energy barriers: closed until every VANTEX enemy before them is destroyed. */
  public gates: { x: number; ids: string[]; open: boolean; bumpTimer: number }[] = [];
  private uppercutUsed = false;
  private bossRecorded = false;
  private clearRecorded = false;
  public deathDelayTimer = 0;
  private settings: GameSettings;
  private idCounter = 0;

  constructor(settings: GameSettings) {
    this.settings = settings;
    this.level = createLevel1();
    this.totalShards = this.level.pickups.filter((p) => p.kind === 'core_shard').length;
    this.player = this.createPlayer(140, 560 - 64);
    this.boss = this.createBoss();
    // Barriers sit just before checkpoints 2-4 (the last guards the boss arena)
    const cps = this.level.checkpoints.map((c) => c.x).sort((a, b) => a - b);
    let prev = -Infinity;
    for (const gx of cps.slice(1)) {
      const group = this.level.enemies.filter((e) => e.x >= prev && e.x < gx);
      const ids = group.map((e) => e.id);
      // stand the barrier past the furthest patrol point so no enemy can end up behind it
      const far = Math.max(gx - 70, ...group.map((e) => e.patrolMaxX + 110));
      if (ids.length) this.gates.push({ x: Math.min(far, this.boss.arenaMinX - 60), ids, open: false, bumpTimer: 0 });
      prev = gx;
    }
  }

  /** Living VANTEX enemies still blocking a barrier. */
  public gateRemaining(g: { ids: string[] }): number {
    return this.level.enemies.filter((e) => g.ids.includes(e.id) && e.state !== 'dead' && e.hp > 0).length;
  }

  private updateGates(dt: number) {
    const p = this.player;
    if (p.onGround) this.uppercutUsed = false;
    for (let i = this.unlockNotices.length - 1; i >= 0; i--) { this.unlockNotices[i].t -= dt; if (this.unlockNotices[i].t <= 0) this.unlockNotices.splice(i, 1); }
    for (const g of this.gates) {
      if (g.open) continue;
      if (g.bumpTimer > 0) g.bumpTimer -= dt;
      if (this.gateRemaining(g) === 0) {
        g.open = true;
        neonAudio.playCheckpoint();
        this.addShake(4, 0.2);
        this.spawnCallout(g.x, p.y - 40, 'AREA CLEAR!', '#4ade80', 1.2);
        continue;
      }
      if (p.x + p.w > g.x && p.x < g.x + 40) {
        p.x = g.x - p.w;
        if (p.vx > 0) p.vx = 0;
        if (p.dashTimer > 0) p.dashTimer = 0;
        if (g.bumpTimer <= 0) {
          g.bumpTimer = 1.4;
          const n = this.gateRemaining(g);
          this.spawnCallout(g.x - 40, p.y - 30, `DEFEAT ${n} VANTEX!`, '#f43f8e', 1.1);
          neonAudio.playHit(false);
        }
      }
    }
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
  }

  /** Show newly earned Core Resonance unlocks and apply them right away. */
  public unlockNotices: { name: string; effect: string; t: number }[] = [];
  private announceUnlocks(list: { name: string; effect: string }[]) {
    if (!list.length) return;
    this.mods = currentMods();
    const p = this.player;
    p.maxJumps = this.mods.maxJumps;
    const newMaxHp = 100 + this.mods.hpBonus;
    if (newMaxHp > p.maxHp) { p.hp += newMaxHp - p.maxHp; p.maxHp = newMaxHp; }
    p.maxGravityEnergy = Math.round(100 * this.mods.gravMax);
    for (const u of list) {
      this.unlockNotices.push({ name: u.name, effect: u.effect, t: 3.2 });
      this.spawnCallout(p.x + p.w / 2, p.y - 50, 'CORE RESONANCE!', '#facc15', 1.3);
    }
    neonAudio.playCheckpoint();
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}_${this.idCounter}`;
  }

  private createPlayer(x: number, y: number): PlayerState {
    return {
      x,
      y,
      w: 32,
      h: 60,
      vx: 0,
      vy: 0,
      facing: 1,
      gravityDir: 1,
      onGround: false,
      onWall: 0,
      wallRunTimer: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      maxJumps: currentMods().maxJumps,
      hp: 100 + currentMods().hpBonus,
      maxHp: 100 + currentMods().hpBonus,
      gravityEnergy: 100,
      maxGravityEnergy: Math.round(100 * currentMods().gravMax),
      gravityFlipCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      slideTimer: 0,
      invulnTimer: 0,
      landTimer: 0,
      flipAnimTimer: 0,
      attackType: null,
      attackTimer: 0,
      attackDuration: 0,
      attackHasHit: new Set(),
      comboStep: 0,
      comboWindowTimer: 0,
      hitComboCount: 0,
      hitComboResetTimer: 0,
      anim: 'idle',
      animTime: 0,
      afterimages: [],
      spawnX: x,
      spawnY: y,
      spawnGravity: 1,
    };
  }

  private createBoss(): BossState {
    const bs = this.level.bossSpawn;
    return {
      active: false,
      defeated: false,
      name: 'THE SENTINEL',
      x: bs.x,
      y: bs.y,
      w: 112,
      h: 156,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: 450,
      maxHp: 450,
      phase: 1,
      pattern: 'idle',
      patternTimer: 1.0,
      cooldownTimer: 1.1,
      hitFlashTimer: 0,
      animTime: 0,
      arenaMinX: bs.arenaMinX,
      arenaMaxX: bs.arenaMaxX,
      floorY: bs.floorY,
      ceilingY: bs.ceilingY,
      gravityFieldActive: false,
      gravityFieldTimer: 0,
      deathTimer: 0,
    };
  }

  public respawnAtCheckpoint() {
    const p = this.player;
    p.x = p.spawnX;
    p.y = p.spawnY;
    p.vx = 0;
    p.vy = 0;
    p.gravityDir = p.spawnGravity;
    p.hp = p.maxHp;
    p.gravityEnergy = p.maxGravityEnergy;
    p.invulnTimer = 1.2;
    p.attackType = null;
    p.attackTimer = 0;
    p.dashTimer = 0;
    p.slideTimer = 0;
    p.hitComboCount = 0;
    p.anim = 'idle';
    this.projectiles = [];
    this.status = 'playing';
    this.deathDelayTimer = 0;

    // Reset boss if player died inside boss arena
    if (this.boss.active && !this.boss.defeated) {
      this.boss = this.createBoss();
    }
  }

  public addShake(intensity: number, duration: number) {
    if (!this.settings.screenShake) return;
    this.camera.shakeIntensity = Math.max(this.camera.shakeIntensity, intensity);
    this.camera.shakeTimer = Math.max(this.camera.shakeTimer, duration);
  }

  public spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 220,
    shape: Particle['shape'] = 'spark',
    size = 5
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: size * (0.7 + Math.random() * 0.7),
        color,
        outline: true,
        alpha: 1,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
        shape,
        gravityFactor: shape === 'square' ? 0.35 : 0,
      });
    }
  }

  public spawnCallout(x: number, y: number, text: string, color: string, scale = 1) {
    this.callouts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      scale,
      life: 0.65,
      maxLife: 0.65,
      rotation: (Math.random() - 0.5) * 0.26,
    });
  }

  public step(rawDt: number, input: InputState, viewW: number, viewH: number) {
    const dt = Math.min(rawDt, 0.033);
    this.elapsedTime += dt;

    if (this.checkpointNoticeTimer > 0) {
      this.checkpointNoticeTimer -= dt;
      if (this.checkpointNoticeTimer <= 0) this.checkpointNotice = null;
    }

    if (this.gravityFlashTimer > 0) {
      this.gravityFlashTimer = Math.max(0, this.gravityFlashTimer - dt);
    }

    if (this.impactFlashTimer > 0) {
      this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
    }

    // Camera zoom & directional kick decay
    this.camera.zoom += (1 - this.camera.zoom) * Math.min(1, dt * 12);
    this.camera.kickX *= Math.pow(0.01, dt);
    this.camera.kickY *= Math.pow(0.01, dt);

    // Screen shake decay
    if (this.camera.shakeTimer > 0) {
      this.camera.shakeTimer = Math.max(0, this.camera.shakeTimer - dt);
      if (this.camera.shakeTimer <= 0) this.camera.shakeIntensity = 0;
    }

    // Hitstop pause for punchy comic impact frames
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      this.updateCallouts(dt * 0.5);
      return;
    }

    if (this.status === 'dead') {
      this.deathDelayTimer += dt;
      this.player.animTime += dt;
      this.updateParticles(dt);
      this.updateCallouts(dt);
      return;
    }

    if (this.status === 'victory') {
      this.updateParticles(dt);
      this.updateCallouts(dt);
      return;
    }

    this.levelTime += dt;

    // 1. Update platforms (moving & gravity-reactive blocks)
    this.updatePlatforms(dt);

    // 2. Update Player physics, gravity, wall-running, & combat
    this.updatePlayer(dt, input);
    this.updateGates(dt);

    // 3. Check checkpoints & pickups
    this.updateWorldInteractions(dt);

    // 4. Update Enemies
    this.updateEnemies(dt);

    // 5. Update Boss (THE SENTINEL)
    this.updateBoss(dt);

    // 6. Update Projectiles
    this.updateProjectiles(dt);

    // 7. Particles & Comic callouts
    this.updateParticles(dt);
    this.updateCallouts(dt);

    // 8. Update Camera
    this.updateCamera(dt, viewW, viewH);
  }

  private updatePlatforms(dt: number) {
    for (const p of this.level.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.moveAxis && p.moveRange && p.moveSpeed) {
        const offset = Math.sin(this.elapsedTime * p.moveSpeed + (p.phaseOffset || 0)) * p.moveRange;
        if (p.moveAxis === 'x') p.x = p.baseX + offset;
        else p.y = p.baseY + offset;
      }

      if (p.style === 'gravity_block' && p.gravityShiftY) {
        const targetShift = this.player.gravityDir === -1 ? p.gravityShiftY : 0;
        const curr = p.currentShift ?? 0;
        const next = curr + (targetShift - curr) * Math.min(1, dt * 6.5);
        p.currentShift = next;
        p.y = p.baseY + next;
      }
    }
  }

  private updatePlayer(dt: number, input: InputState) {
    const p = this.player;
    p.animTime += dt;

    // Decay timers
    if (p.coyoteTimer > 0) p.coyoteTimer -= dt;
    if (p.jumpBufferTimer > 0) p.jumpBufferTimer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.gravityFlipCooldown > 0) p.gravityFlipCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.landTimer > 0) p.landTimer -= dt;
    if (p.flipAnimTimer > 0) p.flipAnimTimer -= dt;
    if (p.comboWindowTimer > 0) {
      p.comboWindowTimer -= dt;
      if (p.comboWindowTimer <= 0) p.comboStep = 0;
    }
    if (p.hitComboResetTimer > 0) {
      p.hitComboResetTimer -= dt;
      if (p.hitComboResetTimer <= 0) p.hitComboCount = 0;
    }

    // Regenerate gravity energy smoothly
    p.gravityEnergy = Math.min(p.maxGravityEnergy, p.gravityEnergy + 17 * this.mods.gravRegen * dt);

    // Jump buffering
    if (input.jumpPressed) {
      p.jumpBufferTimer = 0.13;
    }

    // Update afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.6;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Gravity Reversal (E)
    if (input.gravityFlipPressed && p.gravityFlipCooldown <= 0 && p.gravityEnergy >= 22) {
      p.gravityDir = p.gravityDir === 1 ? -1 : 1;
      p.gravityEnergy -= 22;
      p.gravityFlipCooldown = 0.25;
      p.onGround = false;
      p.jumpsRemaining = 1;
      p.flipAnimTimer = 0.28;
      // Nudge velocity along new gravity direction so flip feels immediate
      p.vy = p.gravityDir * 190;
      this.gravityFlashTimer = 0.26;
      this.addShake(7, 0.18);
      neonAudio.playGravityFlip(p.gravityDir === -1);
      this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 18, '#22d3ee', 300, 'ring', 7);
      this.spawnCallout(p.x + p.w / 2, p.y, p.gravityDir === -1 ? 'FLIP UP!' : 'DROP!', '#22d3ee', 1.05);
    }

    // Gravity Blast (F)
    if (input.gravityBlastPressed && p.attackTimer <= 0 && p.gravityEnergy >= 32) {
      p.gravityEnergy -= 32;
      this.startAttack('gravity_blast', 0.34);
      neonAudio.playGravityBlast();
      this.addShake(9, 0.22);
      this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 24, '#22d3ee', 380, 'ring', 8);
      this.spawnCallout(p.x + p.w / 2, p.y - 14, 'GRAV BLAST!', '#22d3ee', 1.15);

      // Launch ranged gravity wave projectile + clear nearby enemy projectiles
      const cx = p.x + p.w / 2 + p.facing * 24;
      const cy = p.y + p.h / 2;
      this.projectiles.push({
        id: this.nextId('pblast'),
        fromPlayer: true,
        x: cx,
        y: cy,
        vx: p.facing * 640,
        vy: 0,
        radius: 22,
        damage: 38,
        color: '#22d3ee',
        life: 0.75,
      });

      // Deflect/destroy nearby enemy projectiles in blast radius
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        if (!pr.fromPlayer) {
          const dist = Math.hypot(pr.x - cx, pr.y - cy);
          if (dist < 170) {
            this.spawnParticles(pr.x, pr.y, 8, '#f43f8e', 180, 'spark', 4);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }

    // Dash (Shift)
    if (input.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = 0.17;
      p.dashCooldown = 0.45 * this.mods.dashCd;
      p.invulnTimer = Math.max(p.invulnTimer, 0.2);
      p.slideTimer = 0;
      const dir = input.left ? -1 : input.right ? 1 : p.facing;
      p.facing = dir;
      p.vx = dir * 790;
      p.vy = 0;
      neonAudio.playDash();
      this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 12, '#22d3ee', 200, 'spark', 4);
    }

    // Slide (Down while running on ground)
    if (input.down && p.onGround && Math.abs(p.vx) > 170 && p.slideTimer <= 0 && p.dashTimer <= 0) {
      p.slideTimer = 0.34;
      p.vx = p.facing * 520;
      this.spawnParticles(p.x + p.w / 2, p.gravityDir === 1 ? p.y + p.h : p.y, 8, '#f43f8e', 140, 'spark', 4);
    }

    // Crescent Rift Slash (L) - fast ranged neon wave
    if (input.crescentSlashPressed && p.attackTimer <= 0 && p.gravityEnergy >= 14) {
      p.gravityEnergy -= 14;
      this.startAttack('crescent_slash', 0.22);
      neonAudio.playCrescentSlash();
      this.addShake(4, 0.1);
      this.camera.kickX += -p.facing * 8;
      const cx = p.x + p.w / 2 + p.facing * 20;
      const cy = p.y + p.h / 2;
      this.projectiles.push({
        id: this.nextId('crslash'),
        fromPlayer: true,
        x: cx,
        y: cy,
        vx: p.facing * 720,
        vy: 0,
        radius: 15,
        damage: 28,
        color: '#f43f8e',
        life: 0.65,
      });
      this.spawnParticles(cx, cy, 8, '#f43f8e', 180, 'spark', 4);
    }

    // Combat Attacks (J / K + Up/Down directional specials)
    if (p.attackTimer <= 0) {
      if (input.lightAttackPressed) {
        if (input.up) {
          // Rising Uppercut!
          this.startAttack('uppercut', 0.28);
          if (!this.uppercutUsed) {
            // one launch per jump: no chaining uppercuts to fly over the level
            p.vy = -560 * p.gravityDir;
            p.onGround = false;
            this.uppercutUsed = !p.onGround;
          }
          p.vx = p.facing * 140;
          neonAudio.playUppercut();
          this.addShake(5, 0.12);
          this.camera.zoom = 1.035;
          this.spawnCallout(p.x + p.w / 2, p.y - 12, 'UPPERCUT!', '#22d3ee', 0.95);
        } else if (input.down && p.onGround) {
          // 360 Hurricane Spin Kick!
          this.startAttack('spin_sweep', 0.3);
          p.vx = p.facing * 260;
          neonAudio.playSpinKick();
          this.addShake(5, 0.12);
          // Deflect nearby enemy projectiles during spin!
          const cx = p.x + p.w / 2;
          const cy = p.y + p.h / 2;
          for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const pr = this.projectiles[i];
            if (!pr.fromPlayer && Math.hypot(pr.x - cx, pr.y - cy) < 88) {
              pr.fromPlayer = true;
              pr.vx = -pr.vx * 1.3;
              pr.vy = -pr.vy * 1.3;
              pr.color = '#22d3ee';
              this.spawnCallout(pr.x, pr.y, 'PARRY!', '#22d3ee', 0.9);
            }
          }
        } else if (p.dashTimer > 0) {
          this.startAttack('dash', 0.24);
          neonAudio.playHeavyAttack();
          this.camera.kickX += p.facing * 10;
        } else if (!p.onGround) {
          this.startAttack('aerial', 0.24);
          neonAudio.playLightAttack();
        } else {
          const step = (p.comboStep % 3) + 1;
          p.comboStep = step;
          p.comboWindowTimer = 0.55;
          const type: AttackType = step === 1 ? 'light1' : step === 2 ? 'light2' : 'light3';
          this.startAttack(type, step === 3 ? 0.28 : 0.2);
          p.vx += p.facing * (step === 3 ? 230 : 130);
          neonAudio.playLightAttack();
        }
      } else if (input.heavyAttackPressed) {
        if (input.down && !p.onGround) {
          // Meteor Dive Slam!
          this.startAttack('meteor_slam', 0.65);
          p.vy = 880 * p.gravityDir;
          p.vx = p.facing * 90;
          neonAudio.playHeavyAttack();
        } else if (input.up) {
          // Super Rising Uppercut!
          this.startAttack('uppercut', 0.32);
          if (!this.uppercutUsed) {
            p.vy = -640 * p.gravityDir;
            p.onGround = false;
            this.uppercutUsed = true;
          }
          p.vx = p.facing * 160;
          neonAudio.playUppercut();
          this.addShake(7, 0.16);
          this.camera.zoom = 1.045;
          this.spawnCallout(p.x + p.w / 2, p.y - 12, 'SKYBREAKER!', '#f43f8e', 1.05);
        } else {
          this.startAttack('heavy', 0.32);
          p.vx += p.facing * 185;
          neonAudio.playHeavyAttack();
          this.camera.kickX += p.facing * 12;
        }
      }
    }

    // Movement horizontal acceleration & deceleration
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.facing * 780;
      p.vy = 0;
      if (Math.random() < 0.75) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          gravityDir: p.gravityDir,
          anim: p.anim,
          alpha: 0.65,
          tint: '#22d3ee',
        });
      }
    } else if (p.slideTimer > 0) {
      p.slideTimer -= dt;
      p.vx *= Math.pow(0.25, dt);
    } else {
      const maxSpeed = 430 * this.mods.speed;
      const accel = p.onGround ? 3100 : 2100;
      const decel = p.onGround ? 2800 : 900;

      if (moveDir !== 0) {
        if (p.attackTimer <= 0) p.facing = moveDir as 1 | -1;
        const target = moveDir * maxSpeed;
        if (p.vx < target) p.vx = Math.min(target, p.vx + accel * dt);
        else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * dt);
      } else {
        if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * decel * dt;
      }

      // Apply gravity (respecting wall run!)
      const gravityAccel = 1950 * p.gravityDir;
      if (p.onWall !== 0 && !p.onGround && moveDir === p.onWall) {
        // Wall running! Clamped downward slip + upward wall-run momentum if moving fast
        p.wallRunTimer += dt;
        const maxSlip = 140;
        if (p.gravityDir === 1) {
          if (p.vy > maxSlip) p.vy = maxSlip;
          else p.vy += gravityAccel * 0.25 * dt;
        } else {
          if (p.vy < -maxSlip) p.vy = -maxSlip;
          else p.vy += gravityAccel * 0.25 * dt;
        }
        if (Math.random() < 0.45) {
          this.spawnParticles(
            p.onWall === 1 ? p.x + p.w : p.x,
            p.y + p.h * 0.65,
            1,
            '#22d3ee',
            90,
            'spark',
            3.5
          );
        }
      } else {
        p.wallRunTimer = 0;
        p.vy += gravityAccel * dt;
      }

      // Clamp terminal velocity
      p.vy = clamp(p.vy, -980, 980);
    }

    // Jump / Wall Jump / Double Jump execution
    if (p.jumpBufferTimer > 0) {
      if (p.onGround || p.coyoteTimer > 0) {
        // Primary jump
        p.vy = -730 * p.gravityDir;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsRemaining = p.maxJumps - 1;
        p.slideTimer = 0;
        neonAudio.playJump();
        this.spawnParticles(
          p.x + p.w / 2,
          p.gravityDir === 1 ? p.y + p.h : p.y,
          7,
          '#f8fafc',
          140,
          'spark',
          4
        );
      } else if (p.onWall !== 0) {
        // Wall Jump!
        p.vy = -700 * p.gravityDir;
        p.vx = -p.onWall * 450;
        p.facing = (-p.onWall) as 1 | -1;
        p.onWall = 0;
        p.jumpBufferTimer = 0;
        p.jumpsRemaining = 1;
        neonAudio.playJump();
        this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 10, '#22d3ee', 200, 'spark', 4);
        this.spawnCallout(p.x + p.w / 2, p.y, 'WALL LEAP!', '#22d3ee', 0.8);
      } else if (p.jumpsRemaining > 0) {
        // Double Jump!
        p.vy = -685 * p.gravityDir;
        p.jumpsRemaining -= 1;
        p.jumpBufferTimer = 0;
        p.slideTimer = 0;
        neonAudio.playDoubleJump();
        this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 12, '#f43f8e', 210, 'ring', 5);
      }
    }

    // Variable jump height when button released early
    if (!input.jumpHeld && p.vy * p.gravityDir < -240) {
      p.vy *= Math.pow(0.18, dt * 8);
    }

    // Axis-separated collision resolution
    const wasOnGround = p.onGround;
    p.onGround = false;
    p.onWall = 0;

    // Horizontal move + collision
    p.x += p.vx * dt;
    if (p.x < -30) {
      p.x = -30;
      p.vx = 0;
    }
    if (this.boss.active && !this.boss.defeated) {
      if (p.x < this.boss.arenaMinX) {
        p.x = this.boss.arenaMinX;
        p.vx = Math.max(0, p.vx);
      }
      if (p.x + p.w > this.boss.arenaMaxX) {
        p.x = this.boss.arenaMaxX - p.w;
        p.vx = Math.min(0, p.vx);
      }
    }

    for (const plat of this.level.platforms) {
      if (plat.style === 'hazard_laser') continue;
      if (rectsOverlap(p, plat)) {
        if (p.vx > 0) {
          p.x = plat.x - p.w;
          p.vx = 0;
          if (plat.wallRunnable || plat.h >= 120) p.onWall = 1;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w;
          p.vx = 0;
          if (plat.wallRunnable || plat.h >= 120) p.onWall = -1;
        }
      } else {
        // Check 2px adjacency for wall-run detection
        const touchRight = Math.abs(p.x + p.w - plat.x) <= 3 && p.y + p.h > plat.y + 6 && p.y < plat.y + plat.h - 6;
        const touchLeft = Math.abs(p.x - (plat.x + plat.w)) <= 3 && p.y + p.h > plat.y + 6 && p.y < plat.y + plat.h - 6;
        if ((plat.wallRunnable || plat.h >= 120) && touchRight) p.onWall = 1;
        if ((plat.wallRunnable || plat.h >= 120) && touchLeft) p.onWall = -1;
      }
    }

    // Vertical move + collision
    p.y += p.vy * dt;
    let standingPlat: Platform | null = null;
    for (const plat of this.level.platforms) {
      if (plat.style === 'hazard_laser') {
        if (rectsOverlap(p, plat)) {
          this.damagePlayer(22, p.x < plat.x + plat.w / 2 ? -1 : 1);
        }
        continue;
      }
      if (rectsOverlap(p, plat)) {
        if (p.vy > 0) {
          p.y = plat.y - p.h;
          p.vy = 0;
          if (p.gravityDir === 1) {
            p.onGround = true;
            standingPlat = plat;
          }
        } else if (p.vy < 0) {
          p.y = plat.y + plat.h;
          p.vy = 0;
          if (p.gravityDir === -1) {
            p.onGround = true;
            standingPlat = plat;
          }
        }
      }
    }

    // Moving platform carry
    if (standingPlat && standingPlat.prevX !== undefined && standingPlat.prevY !== undefined) {
      p.x += standingPlat.x - standingPlat.prevX;
      p.y += standingPlat.y - standingPlat.prevY;
    }

    if (p.onGround) {
      p.coyoteTimer = 0.11;
      p.jumpsRemaining = p.maxJumps;
      if (!wasOnGround) {
        p.landTimer = 0.11;
        if (p.attackType === 'meteor_slam') {
          // Seismic Meteor Slam Impact!
          neonAudio.playMeteorSlam();
          this.addShake(14, 0.32);
          this.camera.zoom = 1.06;
          this.camera.kickY = 14 * p.gravityDir;
          this.impactFlashTimer = 0.06;
          const impactY = p.gravityDir === 1 ? p.y + p.h : p.y;
          this.spawnParticles(p.x + p.w / 2, impactY, 26, '#f43f8e', 360, 'ring', 8);
          this.spawnParticles(p.x + p.w / 2, impactY, 18, '#facc15', 320, 'square', 5);
          this.spawnCallout(p.x + p.w / 2, p.y - 18, 'METEOR SLAM!', '#facc15', 1.3);
          p.attackTimer = 0.14;
          p.attackHasHit.clear();
          this.evaluatePlayerAttackHits();
        } else {
          neonAudio.playLand();
          this.spawnParticles(
            p.x + p.w / 2,
            p.gravityDir === 1 ? p.y + p.h : p.y,
            6,
            '#94a3b8',
            110,
            'spark',
            3
          );
        }
      }
    }

    // Active attack hitbox evaluation
    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      this.evaluatePlayerAttackHits();
      if (p.attackTimer <= 0) {
        p.attackType = null;
      }
    }

    // Abyss / Out-of-bounds fall check
    if (p.y > 880 || p.y < -180) {
      this.damagePlayer(35, -p.facing);
      if (this.status === 'playing') {
        // Recover to nearest safe spawn if still alive
        p.x = p.spawnX;
        p.y = p.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.gravityDir = p.spawnGravity;
      }
    }

    // Choose Kai's animation state cleanly
    this.updatePlayerAnimState();
  }

  private updatePlayerAnimState() {
    const p = this.player;
    if (this.status === 'dead') {
      p.anim = 'dead';
      return;
    }
    if (p.invulnTimer > 0.65) {
      p.anim = 'hurt';
      return;
    }
    if (p.flipAnimTimer > 0) {
      p.anim = 'gravity_flip';
      return;
    }
    if (p.attackType) {
      if (p.attackType === 'gravity_blast') p.anim = 'gravity_blast';
      else if (p.attackType === 'dash') p.anim = 'dash_attack';
      else if (p.attackType === 'uppercut') p.anim = 'uppercut';
      else if (p.attackType === 'spin_sweep') p.anim = 'spin_sweep';
      else if (p.attackType === 'meteor_slam') p.anim = 'meteor_slam';
      else if (p.attackType === 'crescent_slash') p.anim = 'crescent_slash';
      else if (p.attackType === 'aerial') p.anim = 'aerial_attack';
      else if (p.attackType === 'heavy' || p.attackType === 'light3') p.anim = 'kick';
      else p.anim = 'punch';
      return;
    }
    if (p.dashTimer > 0 || p.slideTimer > 0) {
      p.anim = 'slide';
      return;
    }
    if (p.onWall !== 0 && !p.onGround) {
      p.anim = 'wall_run';
      return;
    }
    if (!p.onGround) {
      if (p.vy * p.gravityDir < 0) {
        p.anim = p.jumpsRemaining === 0 ? 'double_jump' : 'jump';
      } else {
        p.anim = 'fall';
      }
      return;
    }
    if (p.landTimer > 0) {
      p.anim = 'land';
      return;
    }
    const speed = Math.abs(p.vx);
    if (speed > 260) p.anim = 'run';
    else if (speed > 28) p.anim = 'walk';
    else p.anim = 'idle';
  }

  private startAttack(type: AttackType, duration: number) {
    const p = this.player;
    p.attackType = type;
    p.attackTimer = duration;
    p.attackDuration = duration;
    p.attackHasHit.clear();
  }

  public getPlayerAttackRect(): Rect | null {
    const p = this.player;
    if (!p.attackType || p.attackTimer <= 0) return null;

    if (p.attackType === 'gravity_blast') {
      return { x: p.x - 45, y: p.y - 30, w: p.w + 90, h: p.h + 60 };
    }
    if (p.attackType === 'spin_sweep') {
      return { x: p.x - 44, y: p.y + 8, w: p.w + 88, h: p.h - 10 };
    }
    if (p.attackType === 'meteor_slam') {
      return { x: p.x - 56, y: p.y - 12, w: p.w + 112, h: p.h + 26 };
    }
    if (p.attackType === 'uppercut') {
      return {
        x: p.facing === 1 ? p.x + p.w * 0.2 : p.x + p.w * 0.8 - 64,
        y: p.y - 26,
        w: 64,
        h: p.h + 32,
      };
    }
    const reach = p.attackType === 'heavy' || p.attackType === 'light3' ? 72 : 58;
    const height = p.attackType === 'aerial' ? 68 : 56;
    return {
      x: p.facing === 1 ? p.x + p.w * 0.4 : p.x + p.w * 0.6 - reach,
      y: p.y + (p.h - height) / 2,
      w: reach,
      h: height,
    };
  }

  private evaluatePlayerAttackHits() {
    const p = this.player;
    const box = this.getPlayerAttackRect();
    if (!box || !p.attackType) return;

    const dmgMap: Record<AttackType, number> = {
      light1: 22,
      light2: 26,
      light3: 38,
      heavy: 48,
      aerial: 34,
      dash: 38,
      uppercut: 40,
      spin_sweep: 36,
      meteor_slam: 62,
      crescent_slash: 26,
      gravity_blast: 44,
    };
    const damage = Math.round(dmgMap[p.attackType] * this.mods.dmg);
    const isHeavy =
      p.attackType === 'heavy' ||
      p.attackType === 'light3' ||
      p.attackType === 'meteor_slam' ||
      p.attackType === 'uppercut' ||
      p.attackType === 'gravity_blast';

    // Hit enemies
    for (const e of this.level.enemies) {
      if (e.state === 'dead' || p.attackHasHit.has(e.id)) continue;
      if (rectsOverlap(box, e)) {
        p.attackHasHit.add(e.id);
        this.damageEnemy(e, damage, p.facing, isHeavy);
        if (p.attackType === 'uppercut' && e.kind !== 'enforcer') {
          e.vy = -440 * e.gravityDir;
        }
      }
    }

    // Hit boss
    if (this.boss.active && !this.boss.defeated && !p.attackHasHit.has('boss')) {
      if (rectsOverlap(box, this.boss)) {
        p.attackHasHit.add('boss');
        this.damageBoss(damage, isHeavy);
      }
    }
  }

  private registerComboHit() {
    const p = this.player;
    p.hitComboCount += 1;
    p.hitComboResetTimer = 2.6;
    if (p.hitComboCount > this.maxCombo) this.maxCombo = p.hitComboCount;
    p.gravityEnergy = Math.min(p.maxGravityEnergy, p.gravityEnergy + 6);
  }

  private damageEnemy(e: Enemy, dmg: number, dir: number, isHeavy: boolean) {
    e.hp -= dmg;
    e.hitFlashTimer = 0.14;
    const kbResist = e.kind === 'enforcer' ? 0.35 : 1;
    e.vx = dir * (isHeavy ? 340 : 210) * kbResist;
    if (e.kind !== 'drone') {
      e.vy = -170 * e.gravityDir * kbResist;
    }

    this.registerComboHit();
    this.score += dmg * 5;
    neonAudio.playHit(isHeavy);
    this.hitstopTimer = isHeavy ? 0.062 : 0.032;
    this.addShake(isHeavy ? 11 : 5, isHeavy ? 0.2 : 0.1);
    if (isHeavy) {
      this.camera.zoom = Math.max(this.camera.zoom, 1.045);
      this.impactFlashTimer = 0.055;
      this.camera.kickX += dir * 9;
    }

    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    this.spawnParticles(cx, cy, isHeavy ? 18 : 10, isHeavy ? '#f43f8e' : '#22d3ee', 290, 'spark', 5);
    const hitWords = ['SMASH!', 'WHAM!', 'CRACK!', 'BOOM!'];
    const word = hitWords[Math.floor(Math.random() * hitWords.length)];
    this.spawnCallout(cx, e.y - 10, isHeavy ? word : `${dmg}`, isHeavy ? '#f43f8e' : '#facc15', isHeavy ? 1.18 : 0.9);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.deathTimer = 0.45;
      this.enemiesDefeated += 1;
      this.score += 250;
      neonAudio.playEnemyDeath();
      this.addShake(12, 0.22);
      this.impactFlashTimer = 0.07;
      this.spawnParticles(cx, cy, 26, '#f43f8e', 360, 'square', 6);
      this.spawnCallout(cx, cy - 16, 'KO!', '#22d3ee', 1.3);
    } else if (e.kind !== 'enforcer' || isHeavy) {
      e.state = 'hurt';
      e.stateTimer = 0.22;
    }
  }

  private damageBoss(dmg: number, isHeavy: boolean) {
    const b = this.boss;
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlashTimer = 0.13;
    this.registerComboHit();
    this.score += dmg * 8;
    neonAudio.playHit(isHeavy);
    this.hitstopTimer = isHeavy ? 0.058 : 0.03;
    this.addShake(isHeavy ? 10 : 5, isHeavy ? 0.18 : 0.12);
    if (isHeavy) {
      this.camera.zoom = Math.max(this.camera.zoom, 1.045);
      this.impactFlashTimer = 0.05;
    }

    const cx = b.x + b.w / 2;
    const cy = b.y + b.h * 0.42;
    this.spawnParticles(cx, cy, isHeavy ? 16 : 10, '#22d3ee', 300, 'spark', 5);
    this.spawnCallout(cx + (Math.random() - 0.5) * 40, b.y + 20, `${dmg}!`, isHeavy ? '#f43f8e' : '#facc15', 1.05);

    if (b.phase === 1 && b.hp <= b.maxHp * 0.5 && b.hp > 0) {
      b.phase = 2;
      b.pattern = 'gravity_pulse';
      b.patternTimer = 0.9;
      b.gravityFieldActive = true;
      b.gravityFieldTimer = 4.0;
      this.addShake(15, 0.42);
      this.camera.zoom = 1.07;
      this.impactFlashTimer = 0.09;
      neonAudio.playBossShockwave();
      this.spawnCallout(cx, b.y - 20, 'OVERDRIVE!', '#f43f8e', 1.45);
    }

    if (b.hp <= 0 && !b.defeated) {
      b.defeated = true;
      b.deathTimer = 1.4;
      if (!this.bossRecorded) { this.bossRecorded = true; this.announceUnlocks(recordProgress({ bossDefeats: 1 })); }
      this.score += 2000;
      this.portalOpen = true;
      neonAudio.playEnemyDeath();
      neonAudio.playVictory();
      this.addShake(18, 0.6);
      this.camera.zoom = 1.08;
      this.impactFlashTimer = 0.12;
      this.spawnParticles(cx, cy, 45, '#f43f8e', 420, 'square', 7);
      this.spawnParticles(cx, cy, 35, '#22d3ee', 380, 'ring', 8);
      this.spawnCallout(cx, b.y - 20, 'SENTINEL DESTROYED!', '#22d3ee', 1.5);
    }
  }

  public damagePlayer(dmg: number, knockDir: number) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.status !== 'playing') return;

    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.95;
    p.vx = knockDir * 290;
    p.vy = -320 * p.gravityDir;
    p.hitComboCount = 0;
    p.attackType = null;
    p.attackTimer = 0;

    neonAudio.playPlayerHurt();
    this.addShake(9, 0.22);
    this.hitstopTimer = 0.045;
    this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 16, '#fb7185', 260, 'spark', 5);
    this.spawnCallout(p.x + p.w / 2, p.y - 12, `-${dmg}`, '#fb7185', 1.05);

    if (p.hp <= 0) {
      this.status = 'dead';
      this.deathDelayTimer = 0;
      p.anim = 'dead';
      p.vx = 0;
      p.vy = 0;
    }
  }

  private updateWorldInteractions(dt: number) {
    const p = this.player;

    // Checkpoints
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && Math.abs(p.x + p.w / 2 - cp.x) < 56 && Math.abs(p.y + p.h - cp.y) < 120) {
        cp.activated = true;
        p.spawnX = cp.x - p.w / 2;
        p.spawnY = cp.y - p.h - 4;
        p.spawnGravity = cp.inverted ? -1 : 1;
        this.checkpointNotice = 'CHECKPOINT SYNCED';
        this.checkpointNoticeTimer = 2.4;
        neonAudio.playCheckpoint();
        this.spawnParticles(cp.x, cp.y - 40, 20, '#22d3ee', 240, 'spark', 5);
        this.spawnCallout(cp.x, cp.y - 75, 'CHECKPOINT!', '#22d3ee', 1.1);
      }
    }

    // Pickups
    for (const pk of this.level.pickups) {
      if (pk.collected) continue;
      pk.bobPhase += dt * 3.5;
      const pkRect: Rect = { x: pk.x - 16, y: pk.y - 16, w: 32, h: 32 };
      if (rectsOverlap(p, pkRect)) {
        pk.collected = true;
        if (pk.kind === 'core_shard') {
          this.shardsCollected += 1;
          this.score += 150;
          this.announceUnlocks(recordProgress({ shards: 1 }));
          p.gravityEnergy = Math.min(p.maxGravityEnergy, p.gravityEnergy + 28);
          neonAudio.playPickup(false);
          this.spawnParticles(pk.x, pk.y, 12, '#22d3ee', 200, 'spark', 4);
          this.spawnCallout(pk.x, pk.y - 10, '+SHARD', '#22d3ee', 0.9);
        } else {
          p.hp = Math.min(p.maxHp, p.hp + 35);
          neonAudio.playPickup(true);
          this.spawnParticles(pk.x, pk.y, 14, '#4ade80', 200, 'spark', 4);
          this.spawnCallout(pk.x, pk.y - 10, '+35 HP', '#4ade80', 1.0);
        }
      }
    }

    // Dimensional Exit Portal after Boss defeated
    if (this.portalOpen && rectsOverlap(p, this.level.portal)) {
      this.status = 'victory';
      if (!this.clearRecorded) { this.clearRecorded = true; this.announceUnlocks(recordProgress({ clears: 1 })); }
      neonAudio.playVictory();
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pCy = p.y + p.h / 2;

    for (let i = this.level.enemies.length - 1; i >= 0; i--) {
      const e = this.level.enemies[i];
      e.animTime += dt;
      if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      if (e.state === 'dead') {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) {
          this.level.enemies.splice(i, 1);
        }
        continue;
      }

      const eCx = e.x + e.w / 2;
      const eCy = e.y + e.h / 2;
      const distX = pCx - eCx;
      const distY = pCy - eCy;
      const dist = Math.hypot(distX, distY);

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.15, dt);
        if (e.stateTimer <= 0) e.state = 'patrol';
      } else if (e.kind === 'drone') {
        // Flying drone AI
        e.y = e.baseY + Math.sin(e.animTime * 2.6) * 14;
        if (dist < 460) {
          e.facing = distX >= 0 ? 1 : -1;
          const desiredX = pCx - e.facing * 190;
          e.vx = clamp((desiredX - eCx) * 1.4, -140, 140);
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 1.9;
            const ang = Math.atan2(pCy - eCy, pCx - eCx);
            this.projectiles.push({
              id: this.nextId('ebolt'),
              fromPlayer: false,
              x: eCx + Math.cos(ang) * 20,
              y: eCy + Math.sin(ang) * 20,
              vx: Math.cos(ang) * 340,
              vy: Math.sin(ang) * 340,
              radius: 7,
              damage: 14,
              color: '#f43f8e',
              life: 2.3,
            });
            neonAudio.playBossLaser();
          }
        } else {
          if (e.x <= e.patrolMinX) e.vx = 75;
          if (e.x + e.w >= e.patrolMaxX) e.vx = -75;
          e.facing = e.vx >= 0 ? 1 : -1;
        }
        e.x += e.vx * dt;
        e.x = clamp(e.x, e.patrolMinX - 80, e.patrolMaxX + 80);
        continue;
      } else {
        // Ground / Gravity-capable enemies (security, enforcer, glitch_hunter)
        if (e.kind === 'glitch_hunter' && dist < 380 && e.attackCooldown <= 0 && p.gravityDir !== e.gravityDir) {
          // Glitch Hunter flips gravity to match Kai!
          e.gravityDir = p.gravityDir;
          e.attackCooldown = 1.6;
          this.spawnParticles(eCx, eCy, 10, '#a855f7', 190, 'ring', 5);
        }

        if (e.state === 'patrol') {
          if (e.x <= e.patrolMinX) e.vx = e.kind === 'enforcer' ? 55 : 95;
          else if (e.x + e.w >= e.patrolMaxX) e.vx = e.kind === 'enforcer' ? -55 : -95;
          else if (Math.abs(e.vx) < 20) e.vx = e.facing * 80;
          e.facing = e.vx >= 0 ? 1 : -1;

          if (dist < (e.kind === 'glitch_hunter' ? 320 : 260) && Math.abs(distY) < 110) {
            e.state = 'chase';
          }
        } else if (e.state === 'chase') {
          e.facing = distX >= 0 ? 1 : -1;
          const speed = e.kind === 'enforcer' ? 110 : e.kind === 'glitch_hunter' ? 245 : 165;
          e.vx = e.facing * speed;

          const strikeRange = e.kind === 'enforcer' ? 76 : 62;
          if (Math.abs(distX) < strikeRange && Math.abs(distY) < 75 && e.attackCooldown <= 0) {
            e.state = 'windup';
            e.stateTimer = e.kind === 'enforcer' ? 0.5 : e.kind === 'glitch_hunter' ? 0.25 : 0.34;
            e.vx = 0;
            e.hasDealtAttackDamage = false;
          } else if (dist > 440) {
            e.state = 'patrol';
          }
        } else if (e.state === 'windup') {
          e.vx = 0;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.22;
            e.vx = e.facing * (e.kind === 'glitch_hunter' ? 380 : 210);
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (!e.hasDealtAttackDamage) {
            const reach = e.kind === 'enforcer' ? 58 : 42;
            const attackBox: Rect = {
              x: e.facing === 1 ? e.x + e.w * 0.4 : e.x + e.w * 0.6 - reach,
              y: e.y,
              w: reach,
              h: e.h,
            };
            if (rectsOverlap(attackBox, p)) {
              e.hasDealtAttackDamage = true;
              this.damagePlayer(e.kind === 'enforcer' ? 24 : 15, e.facing);
            }
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = e.kind === 'enforcer' ? 1.4 : 0.95;
            e.vx = 0;
          }
        } else if (e.state === 'recover') {
          e.vx = 0;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.state = 'chase';
        }
      }

      // Gravity & platform collision for ground enemies
      e.vy += 1700 * e.gravityDir * dt;
      e.vy = clamp(e.vy, -800, 800);
      e.x += e.vx * dt;
      e.x = clamp(e.x, e.patrolMinX - 30, e.patrolMaxX + 30 - e.w);

      e.y += e.vy * dt;
      for (const plat of this.level.platforms) {
        if (plat.style === 'hazard_laser') continue;
        if (rectsOverlap(e, plat)) {
          if (e.vy > 0) {
            e.y = plat.y - e.h;
            e.vy = 0;
          } else if (e.vy < 0) {
            e.y = plat.y + plat.h;
            e.vy = 0;
          }
        }
      }
      e.y = clamp(e.y, 80, 700);
    }
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    const p = this.player;

    if (!b.active && !b.defeated && p.x > b.arenaMinX + 40) {
      b.active = true;
      this.addShake(8, 0.35);
      this.spawnCallout(b.x + b.w / 2, b.y - 25, 'THE SENTINEL AWAKENS!', '#f43f8e', 1.35);
      neonAudio.playBossShockwave();
    }

    if (!b.active) return;
    b.animTime += dt;
    if (b.hitFlashTimer > 0) b.hitFlashTimer -= dt;

    if (b.defeated) {
      if (b.deathTimer > 0) {
        b.deathTimer -= dt;
        if (Math.random() < 0.35) {
          this.spawnParticles(
            b.x + Math.random() * b.w,
            b.y + Math.random() * b.h,
            6,
            '#f43f8e',
            260,
            'square',
            5
          );
        }
      }
      return;
    }

    if (b.gravityFieldTimer > 0) {
      b.gravityFieldTimer -= dt;
      if (b.gravityFieldTimer <= 0) b.gravityFieldActive = false;
    }

    const pCx = p.x + p.w / 2;
    const bCx = b.x + b.w / 2;
    b.facing = pCx >= bCx ? 1 : -1;

    const speedMult = b.phase === 2 ? 1.18 : 1;
    b.patternTimer -= dt * speedMult;

    if (b.pattern === 'idle') {
      b.vx *= Math.pow(0.1, dt);
      if (b.patternTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.36) {
          b.pattern = 'barrage';
          b.patternTimer = 1.5;
          b.cooldownTimer = 0.25;
        } else if (roll < 0.68) {
          b.pattern = 'charge';
          b.patternTimer = 1.05;
          b.vx = b.facing * (b.phase === 2 ? 450 : 360);
          this.spawnCallout(bCx, b.y - 16, 'RAMMING!', '#f43f8e', 1.0);
        } else if (b.phase === 2 && roll < 0.84) {
          b.pattern = 'gravity_pulse';
          b.patternTimer = 1.1;
          b.gravityFieldActive = true;
          b.gravityFieldTimer = 3.2;
          // Force-flip Kai briefly if grounded to challenge player!
          if (p.gravityDir === 1) {
            p.gravityDir = -1;
            p.vy = -220;
            this.gravityFlashTimer = 0.28;
            neonAudio.playGravityFlip(true);
            this.spawnCallout(pCx, p.y - 18, 'SENTINEL GRAV PULSE!', '#a855f7', 1.1);
          }
        } else {
          b.pattern = 'shockwave_jump';
          b.patternTimer = 1.25;
          b.vy = -760;
          b.vx = b.facing * 200;
        }
      }
    } else if (b.pattern === 'barrage') {
      b.vx = 0;
      b.cooldownTimer -= dt * speedMult;
      if (b.cooldownTimer <= 0) {
        b.cooldownTimer = b.phase === 2 ? 0.46 : 0.6;
        const pCy = p.y + p.h / 2;
        const origX = bCx + b.facing * 44;
        const origY = b.y + 56;
        const baseAng = Math.atan2(pCy - origY, pCx - origX);
        const spread = b.phase === 2 ? [-0.22, 0, 0.22] : [-0.14, 0.14];
        for (const s of spread) {
          const ang = baseAng + s;
          this.projectiles.push({
            id: this.nextId('bshot'),
            fromPlayer: false,
            x: origX,
            y: origY,
            vx: Math.cos(ang) * 390,
            vy: Math.sin(ang) * 390,
            radius: 9,
            damage: 11,
            color: '#f43f8e',
            life: 2.8,
          });
        }
        neonAudio.playBossLaser();
      }
      if (b.patternTimer <= 0) {
        b.pattern = 'idle';
        b.patternTimer = 0.9;
      }
    } else if (b.pattern === 'charge') {
      if (b.x <= b.arenaMinX + 60 || b.x + b.w >= b.arenaMaxX - 60 || b.patternTimer <= 0) {
        b.pattern = 'idle';
        b.patternTimer = 0.85;
        b.vx = 0;
      }
    } else if (b.pattern === 'shockwave_jump') {
      if (b.y + b.h >= b.floorY && b.vy >= 0 && b.patternTimer < 0.95) {
        b.y = b.floorY - b.h;
        b.vy = 0;
        b.vx = 0;
        // Ground shockwaves racing left and right!
        this.addShake(11, 0.3);
        neonAudio.playBossShockwave();
        this.spawnParticles(bCx, b.floorY - 6, 22, '#f43f8e', 300, 'spark', 6);
        this.spawnCallout(bCx, b.y - 12, 'SHOCKWAVE!', '#f43f8e', 1.2);
        for (const dir of [-1, 1]) {
          this.projectiles.push({
            id: this.nextId('swave'),
            fromPlayer: false,
            x: bCx + dir * 40,
            y: b.floorY - 22,
            vx: dir * (b.phase === 2 ? 430 : 350),
            vy: 0,
            radius: 18,
            damage: 14,
            color: '#a855f7',
            life: 2.4,
            isShockwave: true,
          });
        }
        b.pattern = 'idle';
        b.patternTimer = 1.0;
      }
    } else if (b.pattern === 'gravity_pulse') {
      b.vx = 0;
      if (b.patternTimer <= 0) {
        b.pattern = 'idle';
        b.patternTimer = 0.95;
      }
    }

    // Boss gravity & movement
    b.vy += 1750 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.x = clamp(b.x, b.arenaMinX + 52, b.arenaMaxX - b.w - 52);
    if (b.y + b.h >= b.floorY) {
      b.y = b.floorY - b.h;
      b.vy = 0;
    }

    // Body contact damage
    if (rectsOverlap(p, { x: b.x + 12, y: b.y + 12, w: b.w - 24, h: b.h - 20 })) {
      this.damagePlayer(12, pCx < bCx ? -1 : 1);
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const prBox: Rect = {
        x: pr.x - pr.radius,
        y: pr.y - pr.radius,
        w: pr.radius * 2,
        h: pr.radius * 2,
      };

      if (pr.fromPlayer) {
        // Check enemies
        let hitSomething = false;
        for (const e of this.level.enemies) {
          if (e.state === 'dead') continue;
          if (rectsOverlap(prBox, e)) {
            this.damageEnemy(e, pr.damage, pr.vx >= 0 ? 1 : -1, true);
            hitSomething = true;
          }
        }
        if (this.boss.active && !this.boss.defeated && rectsOverlap(prBox, this.boss)) {
          this.damageBoss(pr.damage, true);
          hitSomething = true;
        }
        if (hitSomething) {
          this.spawnParticles(pr.x, pr.y, 12, '#22d3ee', 260, 'ring', 5);
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Enemy / Boss projectile vs Player
        if (rectsOverlap(prBox, p)) {
          this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1);
          this.spawnParticles(pr.x, pr.y, 10, pr.color, 180, 'spark', 4);
          this.projectiles.splice(i, 1);
          continue;
        }

        // Solid platform collisions (non-shockwaves vanish on walls)
        if (!pr.isShockwave) {
          let blocked = false;
          for (const plat of this.level.platforms) {
            if (plat.style === 'hazard_laser') continue;
            if (rectsOverlap(prBox, plat)) {
              blocked = true;
              break;
            }
          }
          if (blocked) {
            this.spawnParticles(pr.x, pr.y, 6, pr.color, 120, 'spark', 3);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.gravityFactor) {
        pt.vy += 900 * pt.gravityFactor * dt;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }
  }

  private updateCallouts(dt: number) {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.2, dt);
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private updateCamera(dt: number, viewW: number, viewH: number) {
    const p = this.player;
    const lookAhead = p.facing * 120;
    let targetX = p.x + p.w / 2 + lookAhead - viewW * 0.44;
    let targetY = p.y + p.h / 2 - viewH * 0.52;

    if (this.boss.active && !this.boss.defeated) {
      const arenaCenter = (this.boss.arenaMinX + this.boss.arenaMaxX) / 2;
      targetX = clamp(arenaCenter - viewW / 2, this.boss.arenaMinX - 20, this.boss.arenaMaxX - viewW + 20);
      targetY = 330 - viewH * 0.5;
    }

    targetX = clamp(targetX, -40, Math.max(0, this.level.width - viewW));
    targetY = clamp(targetY, -60, 140);

    const smooth = 1 - Math.pow(0.001, dt);
    this.camera.x += (targetX - this.camera.x) * smooth;
    this.camera.y += (targetY - this.camera.y) * smooth;

    const targetTilt = p.gravityDir === -1 ? -0.015 : 0;
    this.camera.tilt += (targetTilt - this.camera.tilt) * Math.min(1, dt * 6);
  }

  public getZoneTitle(): string {
    const x = this.player.x;
    if (x < 1550) return 'ZONE 01 · ROOFTOP AWAKENING';
    if (x < 3200) return 'ZONE 02 · SKYSCRAPER ALLEY';
    if (x < 5450) return 'ZONE 03 · GRAVITY FRACTURE';
    if (x < 7550) return 'ZONE 04 · VANTEX GAUNTLET';
    return 'ZONE 05 · THE DIMENSIONAL SPIRE';
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      gravityEnergy: Math.round(this.player.gravityEnergy),
      maxGravityEnergy: this.player.maxGravityEnergy,
      gravityDir: this.player.gravityDir,
      comboCount: this.player.hitComboCount,
      score: this.score,
      shardsCollected: this.shardsCollected,
      totalShards: this.totalShards,
      enemiesDefeated: this.enemiesDefeated,
      elapsedTime: this.levelTime,
      maxCombo: this.maxCombo,
      zoneTitle: this.getZoneTitle(),
      boss: this.boss.active
        ? {
            active: this.boss.active,
            defeated: this.boss.defeated,
            name: this.boss.name,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            gravityFieldActive: this.boss.gravityFieldActive,
          }
        : null,
      checkpointNotice: this.checkpointNotice,
    };
  }
}
