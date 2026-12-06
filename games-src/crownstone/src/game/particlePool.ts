import { drawSparkleStar } from './gemSprites';

export type ParticleShape = 'shard' | 'spark' | 'ember' | 'mote';

interface ParticleSlot {
  active: boolean;
  shape: ParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  rotation: number;
  vRot: number;
  age: number;
  life: number;
  color: string;
  secondary: string;
}

interface ShockwaveSlot {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lineWidth: number;
  age: number;
  life: number;
  color: string;
}

interface BeamSlot {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  age: number;
  life: number;
  color: string;
  jagged: boolean;
  seed: number;
}

interface FloatingTextSlot {
  active: boolean;
  text: string;
  subtext: string;
  x: number;
  y: number;
  vy: number;
  age: number;
  life: number;
  scale: number;
  color: string;
  isBanner: boolean;
}

const MAX_PARTICLES = 480;
const MAX_SHOCKWAVES = 40;
const MAX_BEAMS = 48;
const MAX_TEXTS = 32;

/**
 * Zero-GC pre-allocated ring-buffer visual effects pool for 60 FPS match-3 bursts.
 */
export class EffectsPool {
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private shockwaves: ShockwaveSlot[] = [];
  private shockwaveCursor = 0;

  private beams: BeamSlot[] = [];
  private beamCursor = 0;

  private texts: FloatingTextSlot[] = [];
  private textCursor = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        shape: 'shard',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0.98,
        size: 4,
        rotation: 0,
        vRot: 0,
        age: 0,
        life: 0.5,
        color: '#ffffff',
        secondary: '#ffffff',
      });
    }
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      this.shockwaves.push({
        active: false,
        x: 0,
        y: 0,
        radius: 0,
        maxRadius: 100,
        lineWidth: 4,
        age: 0,
        life: 0.4,
        color: '#f5df9f',
      });
    }
    for (let i = 0; i < MAX_BEAMS; i++) {
      this.beams.push({
        active: false,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        width: 12,
        age: 0,
        life: 0.35,
        color: '#fef3c7',
        jagged: false,
        seed: 0,
      });
    }
    for (let i = 0; i < MAX_TEXTS; i++) {
      this.texts.push({
        active: false,
        text: '',
        subtext: '',
        x: 0,
        y: 0,
        vy: -40,
        age: 0,
        life: 0.9,
        scale: 1,
        color: '#fff6d6',
        isBanner: false,
      });
    }
  }

  public clear(): void {
    for (const p of this.particles) p.active = false;
    for (const s of this.shockwaves) s.active = false;
    for (const b of this.beams) b.active = false;
    for (const t of this.texts) t.active = false;
  }

  public spawnGemShatter(
    x: number,
    y: number,
    cellSize: number,
    primaryColor: string,
    highlightColor: string,
    count = 10,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const speed = cellSize * (1.5 + Math.random() * 3.4);
      const isSpark = i % 3 === 0;

      slot.active = true;
      slot.shape = isSpark ? 'spark' : 'shard';
      slot.x = x + (Math.random() - 0.5) * cellSize * 0.3;
      slot.y = y + (Math.random() - 0.5) * cellSize * 0.3;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed - cellSize * (isSpark ? 1.2 : 1.7);
      slot.gravity = isSpark ? cellSize * 2.2 : cellSize * 9.5;
      slot.drag = isSpark ? 0.94 : 0.975;
      slot.size = cellSize * (isSpark ? 0.12 + Math.random() * 0.1 : 0.1 + Math.random() * 0.11);
      slot.rotation = Math.random() * Math.PI * 2;
      slot.vRot = (Math.random() - 0.5) * 14;
      slot.age = 0;
      slot.life = isSpark ? 0.42 + Math.random() * 0.25 : 0.48 + Math.random() * 0.28;
      slot.color = isSpark ? highlightColor : primaryColor;
      slot.secondary = highlightColor;
    }
  }

  public spawnFlameBurst(x: number, y: number, cellSize: number, mega = false): void {
    const count = mega ? 42 : 24;
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const angle = Math.random() * Math.PI * 2;
      const speed = cellSize * ((mega ? 3.0 : 2.0) + Math.random() * (mega ? 5.5 : 4.2));
      slot.active = true;
      slot.shape = i % 4 === 0 ? 'spark' : 'ember';
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed;
      slot.gravity = -cellSize * 1.8;
      slot.drag = 0.92;
      slot.size = cellSize * (0.14 + Math.random() * (mega ? 0.24 : 0.18));
      slot.rotation = Math.random() * Math.PI * 2;
      slot.vRot = (Math.random() - 0.5) * 8;
      slot.age = 0;
      slot.life = 0.36 + Math.random() * 0.32;
      slot.color = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#ef4444';
      slot.secondary = '#ffffff';
    }

    this.spawnShockwave(x, y, cellSize * (mega ? 3.2 : 2.0), '#fdba74', mega ? 9 : 6, 0.44);
    this.spawnShockwave(x, y, cellSize * (mega ? 2.1 : 1.35), '#ffffff', 4, 0.28);
  }

  public spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth = 5,
    life = 0.38,
  ): void {
    const slot = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % MAX_SHOCKWAVES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = maxRadius * 0.12;
    slot.maxRadius = maxRadius;
    slot.lineWidth = lineWidth;
    slot.age = 0;
    slot.life = life;
    slot.color = color;
  }

  public spawnBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
    jagged = false,
    life = 0.34,
  ): void {
    const slot = this.beams[this.beamCursor];
    this.beamCursor = (this.beamCursor + 1) % MAX_BEAMS;
    slot.active = true;
    slot.x1 = x1;
    slot.y1 = y1;
    slot.x2 = x2;
    slot.y2 = y2;
    slot.color = color;
    slot.width = width;
    slot.jagged = jagged;
    slot.age = 0;
    slot.life = life;
    slot.seed = Math.random() * 1000;
  }

  public spawnScorePopup(
    text: string,
    x: number,
    y: number,
    color = '#fff4cc',
    scale = 1,
    subtext = '',
  ): void {
    const slot = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % MAX_TEXTS;
    slot.active = true;
    slot.text = text;
    slot.subtext = subtext;
    slot.x = x;
    slot.y = y;
    slot.vy = -52;
    slot.age = 0;
    slot.life = 0.92;
    slot.scale = scale;
    slot.color = color;
    slot.isBanner = false;
  }

  public spawnCalloutBanner(text: string, x: number, y: number, color = '#f5df9f'): void {
    // Replace any existing active banner so banners stay crisp and readable
    for (const t of this.texts) {
      if (t.active && t.isBanner) t.active = false;
    }
    const slot = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % MAX_TEXTS;
    slot.active = true;
    slot.text = text;
    slot.subtext = '';
    slot.x = x;
    slot.y = y;
    slot.vy = -22;
    slot.age = 0;
    slot.life = 1.18;
    slot.scale = 1.15;
    slot.color = color;
    slot.isBanner = true;
  }

  public update(dt: number): void {
    const frameFactor = dt * 60;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const damp = Math.pow(p.drag, frameFactor);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      const t = s.age / s.life;
      const eased = 1 - Math.pow(1 - t, 3);
      s.radius = s.maxRadius * (0.1 + 0.9 * eased);
    }

    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.life) b.active = false;
    }

    for (let i = 0; i < MAX_TEXTS; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.age += dt;
      if (t.age >= t.life) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.95, frameFactor);
    }
  }

  public render(ctx: CanvasRenderingContext2D, boardWidth: number): void {
    // 1. Beams & Lightning arcs
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      const p = 1 - b.age / b.life;
      const alpha = Math.pow(p, 0.7);

      if (b.jagged) {
        this.drawLightning(ctx, b, alpha);
      } else {
        // Outer colored flare
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = alpha * 0.55;
        ctx.lineWidth = b.width * (0.65 + 0.75 * p);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // White-hot core
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = alpha * 0.95;
        ctx.lineWidth = b.width * 0.34 * p;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }
    }

    // 2. Shockwave rings
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      const p = 1 - s.age / s.life;
      ctx.globalAlpha = p * 0.85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, s.lineWidth * p);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Particles (shards, embers, sparkles)
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = 1 - p.age / p.life;

      if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.min(1, t * 1.35);
        const s = p.size * (0.45 + 0.55 * t);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.72, s * 0.15);
        ctx.lineTo(-s * 0.15, s * 0.85);
        ctx.lineTo(-s * 0.68, -s * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.secondary;
        ctx.globalAlpha *= 0.65;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.35, -s * 0.1);
        ctx.lineTo(-s * 0.32, -s * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'ember') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * t), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawSparkleStar(ctx, p.x, p.y, p.size * (0.5 + 0.85 * t), p.color, t);
        ctx.restore();
      }
    }

    // 4. Floating score popups & callout banners
    for (let i = 0; i < MAX_TEXTS; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      const prog = t.age / t.life;
      const fadeIn = Math.min(1, prog / 0.14);
      const fadeOut = prog > 0.68 ? Math.max(0, 1 - (prog - 0.68) / 0.32) : 1;
      const pop = prog < 0.18 ? 0.72 + (prog / 0.18) * 0.38 : 1.0 + Math.max(0, 0.28 - prog) * 0.4;

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(pop * t.scale, pop * t.scale);
      ctx.globalAlpha = fadeIn * fadeOut;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (t.isBanner) {
        const fontSize = Math.max(20, Math.min(34, Math.round(boardWidth * 0.062)));
        ctx.font = `800 ${fontSize}px "Cinzel", Georgia, serif`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(8, 10, 16, 0.92)';
        ctx.strokeText(t.text, 0, 0);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 0, 0);
      } else {
        const fontSize = Math.max(15, Math.min(24, Math.round(boardWidth * 0.036)));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(6, 8, 14, 0.92)';
        ctx.strokeText(t.text, 0, 0);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 0, 0);
        if (t.subtext) {
          ctx.font = `700 ${Math.round(fontSize * 0.62)}px "Cinzel", Georgia, serif`;
          ctx.lineWidth = 3.2;
          ctx.strokeText(t.subtext, 0, fontSize * 0.82);
          ctx.fillStyle = '#f5df9f';
          ctx.fillText(t.subtext, 0, fontSize * 0.82);
        }
      }
      ctx.restore();
    }
  }

  private drawLightning(ctx: CanvasRenderingContext2D, b: BeamSlot, alpha: number): void {
    const segments = 9;
    const dx = b.x2 - b.x1;
    const dy = b.y2 - b.y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const flicker = Math.floor(b.age * 36);

    const buildPath = () => {
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      for (let s = 1; s < segments; s++) {
        const frac = s / segments;
        const hash = Math.sin(b.seed + s * 17.3 + flicker * 3.1);
        const amp = Math.sin(frac * Math.PI) * Math.min(24, dist * 0.12);
        ctx.lineTo(b.x1 + dx * frac + nx * hash * amp, b.y1 + dy * frac + ny * hash * amp);
      }
      ctx.lineTo(b.x2, b.y2);
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha * 0.6;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.width * 1.4;
    buildPath();
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.96;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, b.width * 0.42);
    buildPath();
    ctx.stroke();
  }
}
