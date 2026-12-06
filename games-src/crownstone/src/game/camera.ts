/**
 * Scene camera for Crownstone: zoom punches, tilt, coloured flashes and a
 * music-reactive "breathing" pulse. Works on DOM layers (not the canvas) so the
 * whole scene - backdrop, HUD and board - moves together like a real camera.
 *
 *   [data-cam="bg"]     backdrop layer   -> parallax + beat zoom + brightness
 *   [data-cam="stage"]  playfield shell   -> zoom punch + tilt + beat breathing
 *   [data-cam="flash"]  overlay           -> coloured screen flash
 */
type Kick = { zoom?: number; tilt?: number; flash?: string; flashA?: number; slow?: boolean };

class SceneCamera {
  private zoom = 0;
  private zoomVel = 0;
  private tilt = 0;
  private tiltVel = 0;
  private flashA = 0;
  private flashColor = '255,255,255';
  private beat = 0;
  private px = 0;
  private py = 0;
  private tx = 0;
  private ty = 0;
  private t = 0;
  private last = 0;
  private running = false;
  private levelFn: (() => number) | null = null;
  private motion = 1;

  start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.motion = 0.35;
    } catch {
      /* ignore */
    }
    window.addEventListener('pointermove', (e) => {
      this.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      this.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    const loop = (now: number) => {
      const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
      this.last = now;
      this.step(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** a function returning the current music loudness 0..1 (from the sound engine's analyser) */
  setLevelSource(fn: () => number): void {
    this.levelFn = fn;
  }

  kick(k: Kick): void {
    const m = this.motion;
    if (k.zoom) {
      if (k.slow) this.zoomVel += k.zoom * 4 * m;
      else this.zoom += k.zoom * m;
    }
    if (k.tilt) this.tiltVel += k.tilt * 18 * m;
    if (k.flash) {
      this.flashColor = k.flash;
      this.flashA = Math.max(this.flashA, k.flashA ?? 0.25);
    }
  }

  private step(dt: number): void {
    this.t += dt;
    // springs back to rest
    this.zoomVel += -this.zoom * 60 * dt - this.zoomVel * 9 * dt;
    this.zoom += this.zoomVel * dt;
    this.zoom *= Math.exp(-dt * 5);
    this.tiltVel += -this.tilt * 90 * dt - this.tiltVel * 11 * dt;
    this.tilt += this.tiltVel * dt;
    this.flashA *= Math.exp(-dt * 7);
    const lvl = this.levelFn ? this.levelFn() : 0;
    this.beat += (lvl - this.beat) * Math.min(1, dt * 14);
    this.px += (this.tx - this.px) * Math.min(1, dt * 2.5);
    this.py += (this.ty - this.py) * Math.min(1, dt * 2.5);

    const m = this.motion;
    const stage = document.querySelector<HTMLElement>('[data-cam="stage"]');
    const bg = document.querySelector<HTMLElement>('[data-cam="bg"]');
    const fl = document.querySelector<HTMLElement>('[data-cam="flash"]');
    const breathe = this.beat * 0.008 * m;
    if (stage) stage.style.transform = `scale(${(1 + this.zoom + breathe).toFixed(4)}) rotate(${this.tilt.toFixed(3)}deg)`;
    if (bg) {
      const driftX = Math.sin(this.t * 0.11) * 6 + this.px * -14 * m;
      const driftY = Math.cos(this.t * 0.09) * 5 + this.py * -10 * m;
      bg.style.transform = `translate(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px) scale(${(1.07 + this.zoom * 0.6 + this.beat * 0.02 * m).toFixed(4)})`;
      bg.style.filter = `brightness(${(1 + this.beat * 0.22 + this.flashA * 0.35).toFixed(3)}) saturate(${(1 + this.beat * 0.15).toFixed(3)})`;
    }
    if (fl) {
      fl.style.opacity = this.flashA.toFixed(3);
      fl.style.background = `radial-gradient(ellipse 70% 70% at 50% 50%, rgba(${this.flashColor},0.55), rgba(${this.flashColor},0.12) 60%, rgba(${this.flashColor},0) 100%)`;
    }
  }
}

export const camera = new SceneCamera();
