import { GameEngine } from './engine';
import { neonAudio, type MusicLevels } from './audio';

/** Soundtrack levels for this frame (bass/mid/high/beat 0..1). */
let MUS: MusicLevels = { bass: 0, mid: 0, high: 0, energy: 0, beat: 0 };
import { BossState, Enemy, Platform, PlayerAnimState, PlayerState } from './types';

interface SkylineBuilding {
  x: number;
  w: number;
  h: number;
  depthW: number;
  tilt: number;
  color: string;
  shadowColor: string;
  neon: string;
  warmWindows: boolean;
  antenna: boolean;
}

const FAR_BUILDINGS: SkylineBuilding[] = Array.from({ length: 28 }, (_, i) => ({
  x: i * 165 - 120,
  w: 112 + ((i * 37) % 68),
  h: 230 + ((i * 83) % 270),
  depthW: 26 + (i % 3) * 10,
  tilt: ((i % 5) - 2) * 0.014,
  color: i % 2 === 0 ? '#161133' : '#1d143f',
  shadowColor: '#0c081f',
  neon: i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#f43f8e' : '#a855f7',
  warmWindows: i % 3 === 0,
  antenna: i % 2 === 0,
}));

const MID_BUILDINGS: SkylineBuilding[] = Array.from({ length: 24 }, (_, i) => ({
  x: i * 240 - 80,
  w: 145 + ((i * 53) % 85),
  h: 200 + ((i * 71) % 250),
  depthW: 36 + (i % 3) * 12,
  tilt: ((i % 3) - 1) * 0.01,
  color: i % 2 === 0 ? '#1b153b' : '#13102b',
  shadowColor: '#090717',
  neon: i % 2 === 0 ? '#f43f8e' : '#22d3ee',
  warmWindows: i % 2 === 0,
  antenna: i % 2 === 1,
}));

// Cached Spider-Verse Comic Patterns (Halftone Dots, Cross-Hatching, & Theatrical Film Grain)
interface ComicPatterns {
  halftoneCyan: CanvasPattern | null;
  halftonePink: CanvasPattern | null;
  halftoneDark: CanvasPattern | null;
  crossHatch: CanvasPattern | null;
  filmGrain: CanvasPattern | null;
}

let cachedPatterns: ComicPatterns | null = null;

function getComicPatterns(ctx: CanvasRenderingContext2D): ComicPatterns {
  if (cachedPatterns) return cachedPatterns;

  const makeDotPattern = (color: string, radius: number, spacing: number): CanvasPattern | null => {
    const c = document.createElement('canvas');
    c.width = spacing;
    c.height = spacing;
    const pctx = c.getContext('2d');
    if (!pctx) return null;
    pctx.fillStyle = color;
    pctx.beginPath();
    pctx.arc(spacing * 0.25, spacing * 0.25, radius, 0, Math.PI * 2);
    pctx.arc(spacing * 0.75, spacing * 0.75, radius, 0, Math.PI * 2);
    pctx.fill();
    return ctx.createPattern(c, 'repeat');
  };

  const makeHatchPattern = (): CanvasPattern | null => {
    const c = document.createElement('canvas');
    c.width = 12;
    c.height = 12;
    const pctx = c.getContext('2d');
    if (!pctx) return null;
    pctx.strokeStyle = 'rgba(7, 7, 14, 0.42)';
    pctx.lineWidth = 1.4;
    pctx.beginPath();
    pctx.moveTo(0, 12);
    pctx.lineTo(12, 0);
    pctx.moveTo(-6, 6);
    pctx.lineTo(6, -6);
    pctx.moveTo(6, 18);
    pctx.lineTo(18, 6);
    pctx.stroke();
    return ctx.createPattern(c, 'repeat');
  };

  const makeGrainPattern = (): CanvasPattern | null => {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const pctx = c.getContext('2d');
    if (!pctx) return null;
    for (let i = 0; i < 420; i++) {
      const gx = Math.random() * 96;
      const gy = Math.random() * 96;
      pctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(7,7,14,0.08)';
      pctx.fillRect(gx, gy, 1.5, 1.5);
    }
    return ctx.createPattern(c, 'repeat');
  };

  cachedPatterns = {
    halftoneCyan: makeDotPattern('rgba(34, 211, 238, 0.22)', 1.7, 10),
    halftonePink: makeDotPattern('rgba(244, 63, 142, 0.22)', 1.8, 10),
    halftoneDark: makeDotPattern('rgba(7, 7, 16, 0.38)', 2.1, 9),
    crossHatch: makeHatchPattern(),
    filmGrain: makeGrainPattern(),
  };
  return cachedPatterns;
}

// Sketchy Spider-Verse hand-inked outline helper (main bold ink + subtle offset sketchy pass)
function strokeSketchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lineWidth = 3.2
) {
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(x, y, w, h);

  ctx.save();
  ctx.strokeStyle = 'rgba(7, 7, 14, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x - 1.5, y + 1.2, w + 2.2, h - 1.4);
  ctx.restore();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  viewW: number,
  viewH: number
) {
  const patterns = getComicPatterns(ctx);
  MUS = neonAudio.levels();
  ctx.save();

  // 1. Spider-Verse Painterly Twilight Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, viewW * 0.4, viewH);
  skyGrad.addColorStop(0, '#0a071c');
  skyGrad.addColorStop(0.32, '#1d1344');
  skyGrad.addColorStop(0.66, '#391559');
  skyGrad.addColorStop(1, '#120926');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Music-synced sky pulse: the whole sky breathes with the bass and flashes on each kick
  {
    const pulse = Math.min(1, MUS.bass * 0.55 + MUS.beat * 0.45);
    if (pulse > 0.02) {
      const g = ctx.createRadialGradient(viewW * 0.74, viewH * 0.22, 10, viewW * 0.74, viewH * 0.3, viewH * (0.7 + pulse * 0.35));
      g.addColorStop(0, `rgba(244, 63, 142, ${0.22 * pulse})`);
      g.addColorStop(0.5, `rgba(124, 58, 237, ${0.14 * pulse})`);
      g.addColorStop(1, 'rgba(10, 7, 28, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  // Subtle Ben-Day magenta halftone wash in upper right sky
  if (patterns.halftonePink) {
    ctx.save();
    ctx.globalAlpha = 0.45 + MUS.beat * 0.3;
    ctx.fillStyle = patterns.halftonePink;
    ctx.fillRect(viewW * 0.35, 0, viewW * 0.65, viewH * 0.55);
    ctx.restore();
  }

  // 2. Massive Dimensional Rift Tornado + Floating Debris + VANTEX Cruiser
  drawDimensionalRift(ctx, engine, viewW, viewH, patterns);

  // 3. Multi-layer 3D-Perspective Skyline + Hover Traffic + Airship
  drawSkylineLayer(ctx, FAR_BUILDINGS, engine.camera.x * 0.12, viewW, viewH, 0.78, false, patterns);
  drawVantexAirship(ctx, engine.elapsedTime, engine.camera.x * 0.18, viewW, viewH);
  drawHoverTraffic(ctx, engine.elapsedTime, engine.camera.x * 0.24, viewW, viewH);
  drawSkylineLayer(ctx, MID_BUILDINGS, engine.camera.x * 0.3, viewW, viewH, 0.95, true, patterns);

  // 4. Camera Transform + Zoom Punch + Shake + Directional Kick + Gravity Tilt
  ctx.save();
  const shakeX =
    engine.camera.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.camera.shakeIntensity : 0;
  const shakeY =
    engine.camera.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.camera.shakeIntensity : 0;

  ctx.translate(
    viewW / 2 + shakeX + engine.camera.kickX,
    viewH / 2 + shakeY + engine.camera.kickY
  );
  const beatZoom = 1 + MUS.beat * 0.008;
  ctx.scale(engine.camera.zoom * beatZoom, engine.camera.zoom * beatZoom);
  ctx.rotate(engine.camera.tilt);
  ctx.translate(-viewW / 2 - engine.camera.x, -viewH / 2 - engine.camera.y);

  // Hanging city cables & elevated monorail silhouettes
  drawHangingCables(ctx, engine.camera.x, viewW, engine.elapsedTime);

  // Signposts
  for (const sign of engine.level.signposts) {
    if (sign.x + 220 < engine.camera.x || sign.x - 220 > engine.camera.x + viewW) continue;
    drawSignpost(ctx, sign.x, sign.y, sign.title, sign.keyHint, sign.description, engine.elapsedTime);
  }

  // Platforms with 3D bevel, warm grates, guardrails, cables & halftone cross-hatching
  for (const plat of engine.level.platforms) {
    if (plat.x + plat.w < engine.camera.x - 100 || plat.x > engine.camera.x + viewW + 100) continue;
    drawPlatform(ctx, plat, engine.elapsedTime, engine.player.gravityDir, patterns);
  }

  // VANTEX energy barriers: closed until the area is cleared
  for (const g of engine.gates) {
    if (g.open || g.x < engine.camera.x - 80 || g.x > engine.camera.x + viewW + 80) continue;
    drawEnergyBarrier(ctx, g.x, engine.gateRemaining(g), engine.elapsedTime, engine.camera.y, viewH);
  }

  // Checkpoints
  for (const cp of engine.level.checkpoints) {
    if (cp.x < engine.camera.x - 90 || cp.x > engine.camera.x + viewW + 90) continue;
    drawCheckpoint(ctx, cp.x, cp.y, cp.activated, engine.elapsedTime);
  }

  // Dimensional Exit Portal
  drawExitPortal(ctx, engine.level.portal, engine.portalOpen, engine.elapsedTime);

  // Pickups
  for (const pk of engine.level.pickups) {
    if (pk.collected) continue;
    if (pk.x < engine.camera.x - 60 || pk.x > engine.camera.x + viewW + 60) continue;
    drawPickup(ctx, pk.x, pk.y, pk.kind, pk.bobPhase);
  }

  // Enemies
  for (const e of engine.level.enemies) {
    if (e.x + e.w < engine.camera.x - 120 || e.x > engine.camera.x + viewW + 120) continue;
    drawEnemy(ctx, e, patterns);
  }

  // Boss: THE SENTINEL
  if (engine.boss.active || engine.player.x > 7100) {
    drawBoss(ctx, engine.boss, patterns);
  }

  // Chromatic Aberration CMYK Ghost Splits during dash/flip/heavy impact
  const chromaticActive =
    engine.player.dashTimer > 0 || engine.gravityFlashTimer > 0 || engine.hitstopTimer > 0;
  if (chromaticActive) {
    ctx.save();
    ctx.globalAlpha = 0.48;
    drawKaiCharacter(ctx, { ...engine.player, x: engine.player.x - 5 }, '#22d3ee');
    drawKaiCharacter(ctx, { ...engine.player, x: engine.player.x + 5 }, '#f43f8e');
    ctx.restore();
  }

  // Dash Afterimages
  for (const img of engine.player.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.5;
    drawKaiCharacter(
      ctx,
      {
        ...engine.player,
        x: img.x,
        y: img.y,
        facing: img.facing,
        gravityDir: img.gravityDir,
        anim: img.anim,
        attackType: null,
        invulnTimer: 0,
      },
      img.tint
    );
    ctx.restore();
  }

  // Main Hero: Kai
  drawKaiCharacter(ctx, engine.player);

  // Kai Melee Slash / Yellow-Orange Starburst Impact VFX
  drawPlayerAttackVfx(ctx, engine);

  // Projectiles
  for (const pr of engine.projectiles) {
    drawProjectile(ctx, pr);
  }

  // Comic Particles
  for (const pt of engine.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.9 - pt.alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'square') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#07070e';
      ctx.lineWidth = 2;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.strokeRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Jagged Spider-Verse Comic Onomatopoeia Bursts ("SMASH!", "KO!", "FLIP UP!")
  for (const c of engine.callouts) {
    drawComicBurstCallout(ctx, c);
  }

  ctx.restore(); // End camera transform

  // 5. Screen-Space Spider-Verse Movie Filters & Effects
  const speed = Math.hypot(engine.player.vx, engine.player.vy);
  if (
    engine.player.dashTimer > 0 ||
    engine.gravityFlashTimer > 0 ||
    engine.player.attackType === 'meteor_slam' ||
    speed > 560
  ) {
    drawSpeedLines(
      ctx,
      viewW,
      viewH,
      engine.elapsedTime,
      engine.player.gravityDir === -1 ? '#22d3ee' : '#f43f8e'
    );
  }

  // High-contrast Spider-Verse Comic Impact Frame (stark action rays + flash)
  if (engine.impactFlashTimer > 0) {
    drawComicImpactFrame(ctx, viewW, viewH, engine.impactFlashTimer);
  }

  // Gravity Reversal Cyan/Pink Split Flash
  if (engine.gravityFlashTimer > 0) {
    const a = (engine.gravityFlashTimer / 0.26) * 0.32;
    ctx.fillStyle = `rgba(34, 211, 238, ${a})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Music-synced neon edge glow on each kick (cyan when gravity is flipped, pink otherwise)
  if (MUS.beat > 0.05) {
    const col = engine.player.gravityDir === -1 ? '34, 211, 238' : '244, 63, 142';
    const eg = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.45, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.75);
    eg.addColorStop(0, `rgba(${col}, 0)`);
    eg.addColorStop(1, `rgba(${col}, ${(0.16 * MUS.beat).toFixed(3)})`);
    ctx.fillStyle = eg;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Theatrical Spider-Verse Film Grain + Radial Vignette + Comic Border + Boss Letterbox
  drawComicFrameOverlay(ctx, engine, viewW, viewH, patterns);

  // Core Resonance unlock banner
  const un = engine.unlockNotices[0];
  if (un) {
    const a = Math.min(1, un.t * 2, (3.2 - un.t) * 4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    const bw = Math.min(viewW - 40, 520), bx = (viewW - bw) / 2, by = viewH * 0.16;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx + 14, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - 14, by + 74); ctx.lineTo(bx, by + 74); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#07070e';
    ctx.textAlign = 'center';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('CORE RESONANCE UNLOCKED', viewW / 2, by + 22);
    ctx.font = '700 26px "Antonio", sans-serif';
    ctx.fillText(un.name, viewW / 2, by + 50);
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(un.effect, viewW / 2, by + 67);
    ctx.restore();
  }

  ctx.restore();
}

function drawDimensionalRift(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  viewW: number,
  viewH: number,
  patterns: ComicPatterns
) {
  const riftX = viewW * 0.74 - ((engine.camera.x * 0.03) % 260);
  const t = engine.elapsedTime;

  // Massive Magenta/Violet Vortex Glow
  const glow = ctx.createRadialGradient(riftX, viewH * 0.2, 12, riftX, viewH * 0.24, viewH * (0.65 + MUS.bass * 0.18 + MUS.beat * 0.1));
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  glow.addColorStop(0.16, 'rgba(244, 63, 142, 0.78)');
  glow.addColorStop(0.45, 'rgba(168, 85, 247, 0.38)');
  glow.addColorStop(1, 'rgba(10, 7, 28, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, viewW, viewH);

  // Swirling Painted Comic Energy Funnel
  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 142, 0.26)';
  ctx.beginPath();
  ctx.moveTo(riftX - 180, -20);
  ctx.quadraticCurveTo(riftX - 40, viewH * 0.22, riftX + 10, viewH * 0.48);
  ctx.quadraticCurveTo(riftX + 70, viewH * 0.2, riftX + 210, -20);
  ctx.closePath();
  ctx.fill();
  if (patterns.halftoneCyan) {
    ctx.fillStyle = patterns.halftoneCyan;
    ctx.fill();
  }

  // Jagged Lightning Fractures
  const drawBolt = (offsetX: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(riftX + offsetX + 48, -10);
    ctx.lineTo(riftX + offsetX - 24 + Math.sin(t * 3.2) * 5, viewH * 0.13);
    ctx.lineTo(riftX + offsetX + 30, viewH * 0.22);
    ctx.lineTo(riftX + offsetX - 34 + Math.cos(t * 4.1) * 4, viewH * 0.35);
    ctx.lineTo(riftX + offsetX + 12, viewH * 0.47);
    ctx.stroke();
  };
  const bw = 1 + MUS.beat * 0.9 + MUS.high * 0.4;
  drawBolt(0, '#f43f8e', 5.5 * bw);
  drawBolt(-4, '#ffffff', 2.2 * bw);
  drawBolt(8, '#22d3ee', 2.4 * bw);

  // Floating fractured debris rocks suspended in rift gravity
  for (let i = 0; i < 11; i++) {
    const dx = riftX + Math.sin(i * 2.1 + t * 0.4) * (130 + i * 16);
    const dy = viewH * (0.08 + (i % 5) * 0.08) + Math.cos(t * 1.2 + i) * 10;
    const sz = 6 + (i % 4) * 5;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(t * (i % 2 === 0 ? 0.5 : -0.4) + i);
    ctx.fillStyle = i % 2 === 0 ? '#1b143b' : '#2d144b';
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.5);
    ctx.lineTo(sz * 0.6, -sz);
    ctx.lineTo(sz, sz * 0.7);
    ctx.lineTo(-sz * 0.4, sz);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawVantexAirship(
  ctx: CanvasRenderingContext2D,
  t: number,
  scrollX: number,
  viewW: number,
  viewH: number
) {
  const x = (((1250 - scrollX + t * 24) % (viewW + 500)) + (viewW + 500)) % (viewW + 500) - 250;
  const y = viewH * 0.27 + Math.sin(t * 1.4) * 6;

  ctx.save();
  ctx.translate(x, y);

  // Hull
  ctx.fillStyle = '#1b1638';
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-64, 0);
  ctx.lineTo(-42, -18);
  ctx.lineTo(44, -15);
  ctx.lineTo(68, 2);
  ctx.lineTo(48, 18);
  ctx.lineTo(-46, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Searchlight cone
  ctx.fillStyle = 'rgba(34, 211, 238, 0.09)';
  ctx.beginPath();
  ctx.moveTo(22, 16);
  ctx.lineTo(-18, 130);
  ctx.lineTo(62, 130);
  ctx.closePath();
  ctx.fill();

  // Thruster glow
  ctx.fillStyle = '#f43f8e';
  ctx.fillRect(-68, -5, 10, 10);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(18, -6, 26, 5);
  ctx.restore();
}

function drawSkylineLayer(
  ctx: CanvasRenderingContext2D,
  buildings: SkylineBuilding[],
  scrollX: number,
  viewW: number,
  viewH: number,
  alpha: number,
  billboards: boolean,
  patterns: ComicPatterns
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const wrapWidth = buildings.length * 220;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const sx = (((b.x - scrollX) % wrapWidth) + wrapWidth) % wrapWidth - 220;
    if (sx > viewW + 240) continue;

    const topY = viewH - b.h;
    ctx.save();
    ctx.translate(sx + b.w / 2, viewH);
    ctx.rotate(b.tilt);
    ctx.translate(-(sx + b.w / 2), -viewH);

    // Front building face
    ctx.fillStyle = b.color;
    ctx.fillRect(sx, topY, b.w, b.h + 50);

    // 3D Right-side shadow plane (Comic perspective!)
    ctx.fillStyle = b.shadowColor;
    ctx.beginPath();
    ctx.moveTo(sx + b.w, topY);
    ctx.lineTo(sx + b.w + b.depthW, topY + 14);
    ctx.lineTo(sx + b.w + b.depthW, viewH + 50);
    ctx.lineTo(sx + b.w, viewH + 50);
    ctx.closePath();
    ctx.fill();
    if (patterns.crossHatch) {
      ctx.fillStyle = patterns.crossHatch;
      ctx.fill();
    }

    // Bold comic ink outlines
    strokeSketchRect(ctx, sx, topY, b.w, b.h + 50, 2.4);

    // Glowing neon rooftop trim
    ctx.fillStyle = b.neon;
    ctx.fillRect(sx + 1, topY, b.w - 2, 4);

    if (b.antenna) {
      ctx.strokeStyle = '#07070e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + b.w * 0.35, topY);
      ctx.lineTo(sx + b.w * 0.35, topY - 46);
      ctx.stroke();
      ctx.fillStyle = b.neon;
      ctx.beginPath();
      ctx.arc(sx + b.w * 0.35, topY - 46, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mix of warm golden-amber windows (like concept art!) and cyan/pink windows
    for (let wy = topY + 22; wy < viewH - 34; wy += 22) {
      for (let wx = sx + 14; wx < sx + b.w - 18; wx += 18) {
        if (((wx + wy) * 7) % 5 === 0) continue;
        if (b.warmWindows && ((wx + wy) % 3 === 0)) {
          ctx.fillStyle = `rgba(251, 191, 36, ${(0.36 + MUS.mid * 0.3 + ((wx * 13 + wy) % 7 === 0 ? MUS.beat * 0.45 : 0)).toFixed(3)})`;
        } else {
          const lit = 1 + MUS.high * 1.4 + ((wx * 7 + wy * 3) % 5 === 0 ? MUS.beat * 1.6 : 0);
          ctx.fillStyle = i % 2 === 0 ? `rgba(34, 211, 238, ${(0.2 * lit).toFixed(3)})` : `rgba(244, 63, 142, ${(0.18 * lit).toFixed(3)})`;
        }
        ctx.fillRect(wx, wy, 9, 11);
      }
    }

    if (billboards && i % 3 === 0) {
      ctx.fillStyle = '#090717';
      ctx.strokeStyle = b.neon;
      ctx.lineWidth = 2.5;
      ctx.fillRect(sx + 14, topY + 36, b.w - 28, 34);
      ctx.strokeRect(sx + 14, topY + 36, b.w - 28, 34);
      ctx.fillStyle = b.neon;
      ctx.shadowColor = b.neon;
      ctx.shadowBlur = 4 + MUS.beat * 16;
      ctx.font = '700 13px "Antonio", sans-serif';
      ctx.fillText(i % 6 === 0 ? 'VANTEX' : 'NEON//DIST', sx + 24, topY + 58);
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawHoverTraffic(
  ctx: CanvasRenderingContext2D,
  t: number,
  scrollX: number,
  viewW: number,
  viewH: number
) {
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const speed = 140 + i * 30;
    const rawX = i * 310 + t * speed * dir - scrollX;
    const x = (((rawX % (viewW + 400)) + (viewW + 400)) % (viewW + 400)) - 200;
    const y = viewH * (0.2 + (i % 4) * 0.11);

    ctx.fillStyle = '#141129';
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, 40, 11);
    ctx.strokeRect(x, y, 40, 11);

    ctx.fillStyle = dir === 1 ? '#22d3ee' : '#f43f8e';
    ctx.fillRect(dir === 1 ? x - 34 : x + 40, y + 4, 34, 3);
  }
  ctx.restore();
}

function drawHangingCables(ctx: CanvasRenderingContext2D, camX: number, viewW: number, t: number) {
  ctx.save();
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 3.2;
  const start = Math.floor(camX / 460) * 460;
  for (let x = start; x < camX + viewW + 460; x += 460) {
    const sway = Math.sin(t * 1.6 + x * 0.01) * 9;
    ctx.beginPath();
    ctx.moveTo(x, 105);
    ctx.quadraticCurveTo(x + 230, 215 + sway, x + 460, 125);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 40, 565);
    ctx.quadraticCurveTo(x + 220, 640 - sway, x + 420, 580);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  plat: Platform,
  t: number,
  playerGravityDir: 1 | -1,
  patterns: ComicPatterns
) {
  const neon = plat.neonColor || '#22d3ee';

  if (plat.style === 'hazard_laser') {
    ctx.save();
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(plat.x, plat.y, 16, plat.h);
    ctx.fillRect(plat.x + plat.w - 16, plat.y, 16, plat.h);
    strokeSketchRect(ctx, plat.x, plat.y, 16, plat.h, 2.6);
    strokeSketchRect(ctx, plat.x + plat.w - 16, plat.y, 16, plat.h, 2.6);

    const flicker = 0.78 + Math.sin(t * 28) * 0.22;
    ctx.fillStyle = `rgba(251, 113, 133, ${flicker})`;
    ctx.fillRect(plat.x + 14, plat.y + 5, plat.w - 28, plat.h - 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(plat.x + 16, plat.y + plat.h / 2);
    for (let lx = plat.x + 28; lx < plat.x + plat.w - 16; lx += 16) {
      ctx.lineTo(lx, plat.y + plat.h / 2 + (Math.random() - 0.5) * 11);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();

  // Base surface color
  if (plat.style === 'gravity_block') ctx.fillStyle = '#132445';
  else if (plat.style === 'ceiling') ctx.fillStyle = '#1d143a';
  else if (plat.style === 'skybridge') ctx.fillStyle = '#221c42';
  else ctx.fillStyle = '#17132f';
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

  // Halftone & Cross-hatch Comic Shading inside platforms
  if (patterns.halftoneDark) {
    ctx.fillStyle = patterns.halftoneDark;
    ctx.fillRect(plat.x, plat.y + 12, plat.w, Math.max(0, plat.h - 12));
  }
  if (plat.h >= 60 && patterns.crossHatch) {
    ctx.fillStyle = patterns.crossHatch;
    ctx.fillRect(plat.x + plat.w * 0.55, plat.y + 10, plat.w * 0.45, plat.h - 10);
  }

  // Warm orange/amber rooftop vents & grates on tall buildings (matching concept art!)
  if ((plat.style === 'rooftop' || plat.style === 'industrial') && plat.h >= 120) {
    for (let vx = plat.x + 36; vx < plat.x + plat.w - 60; vx += 140) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(vx, plat.y + 68, 42, 26);
      strokeSketchRect(ctx, vx, plat.y + 68, 42, 26, 2.2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(vx - 8, plat.y + 60, 58, 42);
    }
  }

  // Metal safety guardrails along skybridges & rooftops
  if (plat.style === 'skybridge' || plat.style === 'rooftop') {
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(plat.x + 8, plat.y - 16);
    ctx.lineTo(plat.x + plat.w - 8, plat.y - 16);
    for (let rx = plat.x + 16; rx < plat.x + plat.w - 8; rx += 38) {
      ctx.moveTo(rx, plat.y);
      ctx.lineTo(rx, plat.y - 16);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(plat.x + 8, plat.y - 17);
    ctx.lineTo(plat.x + plat.w - 8, plat.y - 17);
    ctx.stroke();
  }

  // Bold sketchy comic ink border
  strokeSketchRect(ctx, plat.x, plat.y, plat.w, plat.h, 3.4);

  // High-contrast neon trim
  ctx.fillStyle = neon;
  if (plat.style === 'ceiling') {
    ctx.fillRect(plat.x + 2, plat.y + plat.h - 7, plat.w - 4, 7);
  } else {
    ctx.fillRect(plat.x + 2, plat.y + 2, plat.w - 4, 7);
  }

  // Wall-runnable neon chevrons
  if (plat.wallRunnable) {
    ctx.strokeStyle = neon;
    ctx.lineWidth = 3;
    for (let cy = plat.y + 34; cy < plat.y + plat.h - 24; cy += 40) {
      ctx.beginPath();
      ctx.moveTo(plat.x + 12, cy + 9);
      ctx.lineTo(plat.x + plat.w / 2, cy);
      ctx.lineTo(plat.x + plat.w - 12, cy + 9);
      ctx.stroke();
    }
  }

  // Gravity block core indicator
  if (plat.style === 'gravity_block') {
    ctx.fillStyle = playerGravityDir === -1 ? '#22d3ee' : '#a855f7';
    ctx.fillRect(plat.x + plat.w / 2 - 24, plat.y + plat.h / 2 - 5, 48, 10);
    strokeSketchRect(ctx, plat.x + plat.w / 2 - 24, plat.y + plat.h / 2 - 5, 48, 10, 2.2);
  }

  // Neon rooftop signage
  if (plat.billboardText && plat.w > 220) {
    ctx.fillStyle = '#090717';
    ctx.fillRect(plat.x + 24, plat.y + 24, 134, 30);
    ctx.strokeStyle = neon;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(plat.x + 24, plat.y + 24, 134, 30);
    ctx.fillStyle = neon;
    ctx.font = '700 15px "Antonio", sans-serif';
    ctx.fillText(plat.billboardText, plat.x + 36, plat.y + 45);
  }

  ctx.restore();
}

function drawSignpost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  title: string,
  keyHint: string,
  description: string,
  t: number
) {
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 4, y - 108, 8, 108);
  strokeSketchRect(ctx, x - 4, y - 108, 8, 108, 2.5);

  const bob = Math.sin(t * 2.5 + x * 0.01) * 2;
  const bx = x - 118;
  const by = y - 170 + bob;

  // Comic drop shadow
  ctx.fillStyle = '#f43f8e';
  ctx.fillRect(bx + 5, by + 5, 236, 68);

  ctx.fillStyle = '#0e0b22';
  ctx.fillRect(bx, by, 236, 68);
  strokeSketchRect(ctx, bx, by, 236, 68, 3);

  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(bx + 2, by + 2, 232, 5);

  ctx.fillStyle = '#22d3ee';
  ctx.font = '700 14px "Antonio", sans-serif';
  ctx.fillText(title, bx + 11, by + 24);

  ctx.fillStyle = '#f43f8e';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText(keyHint, bx + 122, by + 24);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(description, bx + 11, by + 46, 214);
  ctx.restore();
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, t: number) {
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 8, y - 78, 16, 78);
  strokeSketchRect(ctx, x - 8, y - 78, 16, 78, 2.8);

  const pulse = active ? 0.85 + Math.sin(t * 6) * 0.15 : 0.45;
  ctx.fillStyle = active ? `rgba(34, 211, 238, ${pulse})` : '#475569';
  ctx.beginPath();
  ctx.arc(x, y - 84, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (active) {
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y - 84, 21 + Math.sin(t * 5) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawExitPortal(
  ctx: CanvasRenderingContext2D,
  portal: { x: number; y: number; w: number; h: number },
  open: boolean,
  t: number
) {
  ctx.save();
  const cx = portal.x + portal.w / 2;
  const cy = portal.y + portal.h / 2;

  ctx.strokeStyle = open ? '#22d3ee' : '#475569';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, portal.w * 0.5, portal.h * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (open) {
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, portal.h * 0.55);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#22d3ee');
    grad.addColorStop(0.75, '#a855f7');
    grad.addColorStop(1, 'rgba(244, 63, 142, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, portal.w * 0.46, portal.h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f43f8e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, portal.w * 0.3, portal.h * 0.34, t * 2.8, 0, Math.PI * 1.5);
    ctx.stroke();

    ctx.font = '700 17px "Antonio", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 4;
    ctx.strokeText('EXIT RIFT', cx, portal.y - 14);
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('EXIT RIFT', cx, portal.y - 14);
  }
  ctx.restore();
}

function drawPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'core_shard' | 'health_cell',
  bobPhase: number
) {
  const by = y + Math.sin(bobPhase) * 6;
  ctx.save();
  ctx.translate(x, by);
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 2.8;

  if (kind === 'core_shard') {
    ctx.rotate(Math.sin(bobPhase * 0.6) * 0.25);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -7, 6, 14);
    ctx.fillRect(-7, -3, 14, 6);
  }
  ctx.restore();
}


function drawKaiCharacter(ctx: CanvasRenderingContext2D, p: PlayerState, tintOverride?: string) {
  ctx.save();

  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 && !tintOverride) {
    ctx.globalAlpha = 0.45;
  }

  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  ctx.translate(cx, cy);
  ctx.scale(p.facing, p.gravityDir);

  // Spider-Verse "animating on twos" quantized limb time (snappy comic pose cadence!)
  const t = Math.floor(p.animTime * 18) / 18;
  const anim: PlayerAnimState = p.anim;

  let lean = 0;
  let bobY = 0;
  let legL = 0;
  let legR = 0;
  let armL = 0;
  let armR = 0;
  let bodyScaleY = 1;
  let bodyScaleX = 1;

  if (anim === 'idle') {
    bobY = Math.sin(t * 4) * 1.8;
    armL = Math.sin(t * 4) * 0.08;
    armR = -Math.sin(t * 4) * 0.08;
  } else if (anim === 'walk') {
    lean = 0.1;
    bobY = Math.abs(Math.sin(t * 8)) * -2.5;
    legL = Math.sin(t * 8) * 0.5;
    legR = -legL;
    armL = -legL * 0.75;
    armR = legL * 0.75;
  } else if (anim === 'run') {
    // Exaggerated concept-art courier sprint lean!
    lean = 0.36;
    bobY = Math.abs(Math.sin(t * 15)) * -4.5;
    legL = Math.sin(t * 15) * 0.98;
    legR = -legL;
    armL = -legL * 0.95;
    armR = legL * 0.95;
  } else if (anim === 'jump') {
    // Dynamic Spider-Verse mid-air spread leap matching hero key art!
    lean = 0.18;
    legL = -0.68;
    legR = 0.75;
    armL = -1.25;
    armR = 0.65;
  } else if (anim === 'double_jump') {
    ctx.rotate(t * 18);
    legL = -0.75;
    legR = 0.75;
    armL = -0.9;
    armR = 0.9;
  } else if (anim === 'fall') {
    lean = -0.08;
    legL = 0.42;
    legR = -0.35;
    armL = -1.35;
    armR = -1.0;
  } else if (anim === 'land') {
    bodyScaleY = 0.8;
    bodyScaleX = 1.18;
    bobY = 6;
  } else if (anim === 'wall_run') {
    lean = -0.38;
    legL = Math.sin(t * 18) * 0.85;
    legR = -legL;
    armL = -1.0;
    armR = 0.6;
  } else if (anim === 'slide') {
    lean = -0.72;
    bobY = 12;
    legL = 0.95;
    legR = -0.25;
    armL = -0.8;
    armR = 0.85;
  } else if (anim === 'punch' || anim === 'dash_attack' || anim === 'crescent_slash') {
    lean = 0.42;
    armR = -1.52;
    armL = 0.75;
    legL = -0.58;
    legR = 0.58;
  } else if (anim === 'uppercut') {
    lean = -0.18;
    armR = -2.75;
    armL = 0.7;
    legL = -0.45;
    legR = 0.65;
  } else if (anim === 'spin_sweep') {
    ctx.rotate(t * 28);
    legL = 1.1;
    legR = -1.1;
    armL = -0.9;
    armR = 0.9;
  } else if (anim === 'meteor_slam') {
    lean = 0.25;
    armL = -2.4;
    armR = -2.4;
    legL = 0.45;
    legR = -0.25;
  } else if (anim === 'kick' || anim === 'aerial_attack') {
    lean = -0.32;
    legR = -1.42;
    legL = 0.52;
    armL = -0.85;
    armR = 0.75;
  } else if (anim === 'gravity_flip' || anim === 'gravity_blast') {
    bodyScaleX = 1.14;
    armL = -1.55;
    armR = -1.55;
  } else if (anim === 'hurt') {
    lean = -0.38;
    armL = 0.95;
    armR = -0.85;
  } else if (anim === 'dead') {
    ctx.rotate(-1.35);
    bobY = 16;
  }

  ctx.translate(0, bobY);
  ctx.rotate(lean);
  ctx.scale(bodyScaleX, bodyScaleY);

  const ink = '#07070e';
  // Concept art palette: Dark bomber jacket + Bright red hoodie collar + dark cargo trousers + red/white/cyan sneakers
  const bomberColor = tintOverride || '#1e243d';
  const hoodieRed = tintOverride || '#e11d48';
  const pantsColor = tintOverride || '#111827';
  const skinColor = tintOverride || '#7c4b34';
  const hairColor = tintOverride || '#12101c';
  const coreColor = '#22d3ee';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Back leg
  drawLimb(ctx, -4, 8, legL, 19, pantsColor, ink, true, coreColor, hoodieRed);

  // Back arm (dark bomber sleeve)
  drawArm(ctx, -4, -10, armL, 17, bomberColor, skinColor, ink);

  // Futuristic Courier Backpack
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.fillRect(-16, -13, 10, 21);
  ctx.strokeRect(-16, -13, 10, 21);
  ctx.fillStyle = coreColor;
  ctx.fillRect(-15, -8, 4, 10);

  // Inner Red Hoodie Torso & Open Dark Bomber Jacket
  ctx.fillStyle = hoodieRed;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.fillRect(-7, -14, 15, 24);
  ctx.strokeRect(-7, -14, 15, 24);

  // Glowing Cyan/Magenta Energy Core on Chest!
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(3.5, -3, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Flowing Open Bomber Jacket Coattail
  ctx.fillStyle = bomberColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  const flap = Math.sin(t * 14) * 3 + (anim === 'run' || anim === 'jump' ? -9 : -2);
  ctx.beginPath();
  ctx.moveTo(-9, -14);
  ctx.lineTo(2, -14);
  ctx.lineTo(0, 12);
  ctx.lineTo(-12 + flap, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright Red Popped Hoodie Collar
  ctx.fillStyle = hoodieRed;
  ctx.beginPath();
  ctx.moveTo(-11, -15);
  ctx.quadraticCurveTo(-4, -23, 6, -14);
  ctx.lineTo(-7, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front leg
  drawLimb(ctx, 2, 8, legR, 19, pantsColor, ink, true, coreColor, hoodieRed);

  // Head + Dark messy curly hair (matching concept sheet profile!)
  ctx.save();
  ctx.translate(1, -21);
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.arc(0, 0, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Determined comic eye
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(3, -2, 3.8, 2.6);
  ctx.fillStyle = ink;
  ctx.fillRect(4.8, -2, 2, 2.6);

  // Messy curly/spiky hair silhouette
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.moveTo(-8, 1);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-7, -9);
  ctx.lineTo(-8, -14);
  ctx.lineTo(-2, -12);
  ctx.lineTo(2, -16);
  ctx.lineTo(7, -12);
  ctx.lineTo(11, -9);
  ctx.lineTo(7, -3);
  ctx.quadraticCurveTo(0, -6, -8, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front arm with glowing cyan wrist core
  drawArm(ctx, 3, -9, armR, 17, bomberColor, skinColor, ink, coreColor);

  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  color: string,
  ink: string,
  isShoe = false,
  accent = '#22d3ee',
  shoeRed = '#e11d48'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.7;
  ctx.fillRect(-3.6, 0, 7.2, len);
  ctx.strokeRect(-3.6, 0, 7.2, len);
  if (isShoe) {
    // Concept-art Red & White High-Top Sneaker with Cyan Sole!
    ctx.fillStyle = shoeRed;
    ctx.fillRect(-4.5, len - 4, 13, 6.5);
    ctx.strokeRect(-4.5, len - 4, 13, 6.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4.5, len + 1, 13, 2.5);
    ctx.fillStyle = accent;
    ctx.fillRect(-4.5, len + 3, 13, 2);
  }
  ctx.restore();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  sleeveColor: string,
  skinColor: string,
  ink: string,
  wristCore?: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-3.2, 0, 6.4, len * 0.72);
  ctx.strokeRect(-3.2, 0, 6.4, len * 0.72);
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, len * 0.85, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (wristCore) {
    ctx.fillStyle = wristCore;
    ctx.fillRect(-3.8, len * 0.62, 7.6, 3.2);
  }
  ctx.restore();
}

function drawPlayerAttackVfx(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const p = engine.player;
  if (!p.attackType || p.attackTimer <= 0) return;

  const prog = 1 - p.attackTimer / Math.max(0.01, p.attackDuration);
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(p.facing, p.gravityDir);

  if (p.attackType === 'gravity_blast') {
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.globalAlpha = 1 - prog;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + prog * 78, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.attackType === 'spin_sweep') {
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(0, 4, 58, 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 4, 58, 20, 0, prog * 5, prog * 5 + Math.PI * 1.4);
    ctx.stroke();
  } else if (p.attackType === 'uppercut') {
    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(10, -8, 48, -1.9, -0.1);
    ctx.stroke();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(10, -8, 48, -1.9, -0.1);
    ctx.stroke();
  } else if (p.attackType === 'meteor_slam') {
    ctx.fillStyle = 'rgba(244, 63, 142, 0.55)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22, -20);
    ctx.lineTo(0, 38);
    ctx.lineTo(22, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const isHeavy = p.attackType === 'heavy' || p.attackType === 'light3';
    const r = isHeavy ? 56 : 42;

    if (prog < 0.55) {
      ctx.save();
      ctx.translate(38, -2);
      ctx.fillStyle = isHeavy ? '#facc15' : '#22d3ee';
      ctx.strokeStyle = '#07070e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const rad = i % 2 === 0 ? (isHeavy ? 26 : 18) : 7;
        const ang = (i / 12) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = '#07070e';
    ctx.lineWidth = isHeavy ? 14 : 10;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.8);
    ctx.beginPath();
    ctx.arc(16, 0, r, -0.95, 0.95);
    ctx.stroke();

    ctx.strokeStyle = isHeavy ? '#f43f8e' : '#22d3ee';
    ctx.lineWidth = isHeavy ? 8 : 5;
    ctx.beginPath();
    ctx.arc(16, 0, r, -0.95, 0.95);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(16, 0, r - 3, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, patterns: ComicPatterns) {
  ctx.save();
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  ctx.translate(cx, cy);

  if (e.state === 'dead') {
    ctx.globalAlpha = Math.max(0, e.deathTimer / 0.45);
    ctx.scale(1.3, 0.5);
  } else {
    ctx.scale(e.facing, e.gravityDir);
  }

  const flash = e.hitFlashTimer > 0;
  const ink = '#07070e';
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;

  if (e.kind === 'drone') {
    ctx.fillStyle = flash ? '#ffffff' : '#262047';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!flash && patterns.halftoneDark) {
      ctx.fillStyle = patterns.halftoneDark;
      ctx.fill();
    }
    ctx.stroke();

    ctx.fillStyle = '#f43f8e';
    ctx.beginPath();
    ctx.arc(7, -1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-16, 10, 10, 5);
    ctx.fillRect(6, 10, 10, 5);
  } else if (e.kind === 'security') {
    const walk = Math.sin(e.animTime * 9) * 4;
    ctx.fillStyle = flash ? '#ffffff' : '#2d2654';
    ctx.fillRect(-13, -22, 26, 36);
    if (!flash && patterns.halftoneDark) {
      ctx.fillStyle = patterns.halftoneDark;
      ctx.fillRect(-13, -22, 12, 36);
    }
    ctx.strokeRect(-13, -22, 26, 36);

    ctx.fillStyle = '#141126';
    ctx.fillRect(-10, 14, 7, 16 + walk);
    ctx.strokeRect(-10, 14, 7, 16 + walk);
    ctx.fillRect(3, 14, 7, 16 - walk);
    ctx.strokeRect(3, 14, 7, 16 - walk);

    ctx.fillStyle = e.state === 'windup' ? '#facc15' : '#f43f8e';
    ctx.fillRect(2, -16, 12, 6);

    ctx.fillStyle = e.state === 'attack' || e.state === 'windup' ? '#f43f8e' : '#22d3ee';
    const armAng = e.state === 'windup' ? -1.1 : e.state === 'attack' ? 0.5 : 0;
    ctx.save();
    ctx.translate(8, -4);
    ctx.rotate(armAng);
    ctx.fillRect(0, -3, 24, 6);
    ctx.strokeRect(0, -3, 24, 6);
    ctx.restore();
  } else if (e.kind === 'enforcer') {
    ctx.fillStyle = flash ? '#ffffff' : '#3d1c3f';
    ctx.fillRect(-24, -34, 48, 52);
    if (!flash && patterns.crossHatch) {
      ctx.fillStyle = patterns.crossHatch;
      ctx.fillRect(-24, -34, 22, 52);
    }
    ctx.strokeRect(-24, -34, 48, 52);

    ctx.fillStyle = flash ? '#ffffff' : '#e11d48';
    ctx.fillRect(-28, -36, 16, 20);
    ctx.strokeRect(-28, -36, 16, 20);
    ctx.fillRect(12, -36, 16, 20);
    ctx.strokeRect(12, -36, 16, 20);

    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(-18, 18, 14, 20);
    ctx.strokeRect(-18, 18, 14, 20);
    ctx.fillRect(4, 18, 14, 20);
    ctx.strokeRect(4, 18, 14, 20);

    ctx.fillStyle = e.state === 'windup' ? '#facc15' : '#fb7185';
    ctx.fillRect(2, -24, 18, 8);

    ctx.fillStyle = e.state === 'windup' ? '#facc15' : '#22d3ee';
    ctx.fillRect(16, e.state === 'windup' ? -44 : -8, 16, 36);
    ctx.strokeRect(16, e.state === 'windup' ? -44 : -8, 16, 36);
  } else if (e.kind === 'glitch_hunter') {
    const jitter = Math.sin(e.animTime * 22) * 1.5;
    ctx.fillStyle = flash ? '#ffffff' : '#4c1d95';
    ctx.beginPath();
    ctx.moveTo(-14 + jitter, -26);
    ctx.lineTo(14, -18);
    ctx.lineTo(18, 8);
    ctx.lineTo(-12, 24);
    ctx.closePath();
    ctx.fill();
    if (!flash && patterns.halftoneCyan) {
      ctx.fillStyle = patterns.halftoneCyan;
      ctx.fill();
    }
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(2, -16, 12, 5);
    ctx.fillStyle = '#f43f8e';
    ctx.fillRect(12, -4, 22, 5);
    ctx.strokeRect(12, -4, 22, 5);
  }

  ctx.restore();

  if (e.hp < e.maxHp && e.state !== 'dead') {
    const bw = Math.max(36, e.w);
    const bx = e.x + e.w / 2 - bw / 2;
    const by = e.y - 14;
    ctx.fillStyle = '#07070e';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = '#f43f8e';
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 5);
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, b: BossState, patterns: ComicPatterns) {
  ctx.save();
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  ctx.translate(cx, cy);

  if (b.defeated) {
    ctx.globalAlpha = Math.max(0, b.deathTimer / 1.4);
  }

  ctx.scale(b.facing, 1);

  const flash = b.hitFlashTimer > 0;
  const ink = '#07070e';
  const t = b.animTime;
  const hover = Math.sin(t * 4) * 3;
  ctx.translate(0, hover);

  if (b.gravityFieldActive) {
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 100 + Math.sin(t * 10) * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;

  // Massive Legs
  ctx.fillStyle = flash ? '#ffffff' : '#1e1633';
  ctx.fillRect(-38, 32, 26, 44);
  ctx.strokeRect(-38, 32, 26, 44);
  ctx.fillRect(12, 32, 26, 44);
  ctx.strokeRect(12, 32, 26, 44);

  // Armoured Torso with Halftone Shadow Shading (matching Boss concept panel!)
  ctx.fillStyle = flash ? '#ffffff' : b.phase === 2 ? '#581c87' : '#3b1d66';
  ctx.beginPath();
  ctx.moveTo(-50, -48);
  ctx.lineTo(50, -48);
  ctx.lineTo(38, 36);
  ctx.lineTo(-38, 36);
  ctx.closePath();
  ctx.fill();
  if (!flash && patterns.halftoneDark) {
    ctx.fillStyle = patterns.halftoneDark;
    ctx.fill();
  }
  ctx.stroke();

  // Giant Shoulder Pauldrons
  ctx.fillStyle = flash ? '#ffffff' : '#261445';
  ctx.fillRect(-64, -60, 30, 38);
  ctx.strokeRect(-64, -60, 30, 38);
  ctx.fillRect(34, -60, 30, 38);
  ctx.strokeRect(34, -60, 30, 38);

  // Head & Glowing Cyclops Visor
  ctx.fillStyle = '#140c24';
  ctx.fillRect(-20, -78, 40, 28);
  ctx.strokeRect(-20, -78, 40, 28);
  ctx.fillStyle = b.phase === 2 ? '#22d3ee' : '#f43f8e';
  ctx.fillRect(-8, -69, 26, 10);

  // Chest Dimensional Reactor Core
  ctx.fillStyle = b.phase === 2 ? '#f43f8e' : '#22d3ee';
  ctx.beginPath();
  ctx.arc(4, -10, 18 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy Gauntlet Arm
  const punchOffset = b.pattern === 'charge' ? 22 : b.pattern === 'barrage' ? 14 : 0;
  ctx.fillStyle = flash ? '#ffffff' : '#2e164d';
  ctx.fillRect(28 + punchOffset, -22, 32, 46);
  ctx.strokeRect(28 + punchOffset, -22, 32, 46);

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  pr: { x: number; y: number; radius: number; color: string; fromPlayer: boolean; isShockwave?: boolean }
) {
  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 2.8;

  if (pr.isShockwave) {
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.moveTo(-pr.radius, 18);
    ctx.lineTo(0, -pr.radius * 1.45);
    ctx.lineTo(pr.radius, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawComicBurstCallout(
  ctx: CanvasRenderingContext2D,
  c: { x: number; y: number; text: string; color: string; scale: number; life: number; rotation: number }
) {
  const alpha = Math.min(1, c.life / 0.25);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rotation);
  ctx.scale(c.scale, c.scale);
  ctx.globalAlpha = alpha;

  // Jagged Spider-Verse starburst polygon behind impactful callouts
  if (c.text.includes('!') || c.text === 'KO!') {
    ctx.fillStyle = '#07070e';
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const r = i % 2 === 0 ? 36 : 20;
      const a = (i / 14) * Math.PI * 2;
      const px = Math.cos(a) * r * 1.35;
      const py = Math.sin(a) * r * 0.72 - 6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = '900 23px "Antonio", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#07070e';
  ctx.lineWidth = 6.5;
  ctx.strokeText(c.text, 0, 0);
  ctx.fillStyle = c.color;
  ctx.fillText(c.text, 0, 0);
  ctx.restore();
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 22; i++) {
    const y = (i * 61 + Math.floor(t * 280)) % viewH;
    const len = 70 + (i % 5) * 40;
    const leftSide = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(leftSide ? 0 : viewW, y);
    ctx.lineTo(leftSide ? len : viewW - len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawComicImpactFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  timer: number
) {
  ctx.save();
  const alpha = Math.min(1, timer / 0.055);
  // Brief Spider-Verse high-contrast comic flash + radial ink action rays
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.18})`;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.55})`;
  ctx.lineWidth = 3;
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (viewW * 0.25), cy + Math.sin(ang) * (viewH * 0.25));
    ctx.lineTo(cx + Math.cos(ang) * viewW, cy + Math.sin(ang) * viewH);
    ctx.stroke();
  }
  ctx.restore();
}

function drawComicFrameOverlay(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  viewW: number,
  viewH: number,
  patterns: ComicPatterns
) {
  ctx.save();
  const gravityDir = engine.player.gravityDir;

  // 1. Theatrical Film Grain Print Overlay (Spider-Verse animated movie texture!)
  if (patterns.filmGrain) {
    ctx.save();
    ctx.translate((engine.elapsedTime * 317) % 96, (engine.elapsedTime * 211) % 96);
    ctx.fillStyle = patterns.filmGrain;
    ctx.fillRect(-96, -96, viewW + 192, viewH + 192);
    ctx.restore();
  }

  // 2. Radial Cinematic Vignette
  const vig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.5,
    viewH * 0.34,
    viewW * 0.5,
    viewH * 0.5,
    viewW * 0.72
  );
  vig.addColorStop(0, 'rgba(7, 7, 16, 0)');
  vig.addColorStop(1, 'rgba(7, 7, 16, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);

  // 3. Corner Ben-Day Halftone Print Framing
  if (patterns.halftoneDark) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = patterns.halftoneDark;
    ctx.fillRect(0, 0, viewW, 28);
    ctx.fillRect(0, viewH - 28, viewW, 28);
  }

  // 4. Chromatic Aberration Edge Ghosting when combo is hot or boss active
  if (engine.player.hitComboCount >= 3 || (engine.boss.active && !engine.boss.defeated)) {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, viewW - 12, viewH - 12);
    ctx.strokeStyle = '#f43f8e';
    ctx.strokeRect(2, 2, viewW - 4, viewH - 4);
  }

  // 5. Anamorphic Cinema Bars during Boss Fight / Overdrive
  if (engine.boss.active && !engine.boss.defeated) {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#07070e';
    ctx.fillRect(0, 0, viewW, 18);
    ctx.fillRect(0, viewH - 18, viewW, 18);
  }

  // 6. Bold Comic Ink Viewport Border
  ctx.globalAlpha = 1;
  ctx.strokeStyle = gravityDir === -1 ? '#22d3ee' : '#07070e';
  ctx.lineWidth = gravityDir === -1 ? 6 : 5;
  ctx.strokeRect(2.5, 2.5, viewW - 5, viewH - 5);
  ctx.restore();
}


function drawEnergyBarrier(ctx: CanvasRenderingContext2D, x: number, remaining: number, t: number, camY: number, viewH: number) {
  const top = camY - viewH, bottom = camY + viewH * 2;
  const pulse = 0.55 + 0.25 * Math.sin(t * 9) + MUS.beat * 0.35;
  ctx.save();
  // glow
  const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  g.addColorStop(0, 'rgba(244, 63, 142, 0)');
  g.addColorStop(0.5, `rgba(244, 63, 142, ${0.35 * pulse})`);
  g.addColorStop(1, 'rgba(244, 63, 142, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 40, top, 80, bottom - top);
  // laser bars
  for (let i = -2; i <= 2; i++) {
    ctx.strokeStyle = i === 0 ? '#ffffff' : '#f43f8e';
    ctx.globalAlpha = i === 0 ? 0.9 : 0.6 * pulse;
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.beginPath();
    for (let y = top; y < bottom; y += 24) {
      const jx = x + i * 7 + Math.sin(y * 0.05 + t * 14 + i) * 2.5;
      if (y === top) ctx.moveTo(jx, y); else ctx.lineTo(jx, y);
    }
    ctx.stroke();
  }
  // label
  ctx.globalAlpha = 1;
  const ly = camY + viewH * 0.32;
  ctx.fillStyle = '#07070e';
  ctx.fillRect(x - 92, ly - 26, 184, 52);
  ctx.strokeStyle = '#f43f8e';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 92, ly - 26, 184, 52);
  ctx.fillStyle = '#f43f8e';
  ctx.textAlign = 'center';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText('VANTEX LOCKDOWN', x, ly - 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px "Antonio", sans-serif';
  ctx.fillText(remaining === 1 ? 'DEFEAT 1 ENEMY' : `DEFEAT ${remaining} ENEMIES`, x, ly + 16);
  ctx.restore();
}
