// Procedural Web Audio API sound effects & futuristic synthwave soundtrack

const BGM_URL = './assets/aistudio/neon-leap.mp3';

/** Library sound effects layered over the synth sounds (public/sfx). */
const SFX_NAMES = [
  'retro_jump_short', 'whoosh_soft1', 'whoosh_soft2', 'land_dirt', 'whoosh1', 'whoosh2', 'punch1', 'punch2', 'punch3',
  'impact_heavy', 'ui_select_sci', 'retro_explosion_medium', 'retro_explosion_small', 'retro_explosion_large',
  'retro_hurt', 'coin_collect', 'retro_power_up', 'ui_confirm_sci', 'sword_slice', 'sword_light', 'ui_complete',
] as const;
type SfxName = (typeof SFX_NAMES)[number];

export interface MusicLevels { bass: number; mid: number; high: number; energy: number; beat: number; }
export interface MusicMood { paused?: boolean; hpRatio?: number; boss?: boolean; dead?: boolean; }

class NeonAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private bgmAudio: HTMLAudioElement | null = null;
  private musicPlaying = false;
  // music graph: element -> analyser (visuals) -> lowpass -> gain -> out
  private bgmSource: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private freq: Uint8Array | null = null;
  private lv: MusicLevels = { bass: 0, mid: 0, high: 0, energy: 0, beat: 0 };
  private bassAvg = 0;
  private lastBeatAt = 0;
  private lastLevelsAt = 0;
  private mood: Required<MusicMood> = { paused: false, hpRatio: 1, boss: false, dead: false };
  private sweepUntil = 0;
  private duckUntil = 0;
  private samples: Partial<Record<SfxName, AudioBuffer>> = {};
  private samplesLoading = false;
  private sfxBus: GainNode | null = null;

  public configure(sfxEnabled: boolean, musicEnabled: boolean) {
    this.sfxEnabled = sfxEnabled;
    this.musicEnabled = musicEnabled;
    if (!musicEnabled) {
      this.stopMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx) this.loadSamples(ctx);
  }

  /* ---------------- library samples ---------------- */
  private loadSamples(ctx: AudioContext) {
    if (this.samplesLoading) return;
    this.samplesLoading = true;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.7;
    this.sfxBus.connect(ctx.destination);
    SFX_NAMES.forEach((n) => {
      fetch('./sfx/' + n + '.mp3')
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((a) => ctx.decodeAudioData(a))
        .then((b) => { this.samples[n] = b; })
        .catch(() => {});
    });
  }

  private smp(n: SfxName, vol = 0.5, rate = 1, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ctx;
    const b = this.samples[n];
    if (!ctx || !b || !this.sfxBus) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxBus);
    src.start(ctx.currentTime + delay);
  }

  /* ---------------- music graph, levels and mood ---------------- */
  private ensureMusicGraph() {
    const ctx = this.ensureContext();
    const audio = this.bgmAudio;
    if (!ctx || !audio || this.bgmSource) return;
    try {
      this.bgmSource = ctx.createMediaElementSource(audio);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.6;
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 20000;
      this.musicFilter.Q.value = 0.8;
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 1;
      this.bgmSource.connect(this.analyser);
      this.bgmSource.connect(this.musicFilter);
      this.musicFilter.connect(this.musicGain).connect(ctx.destination);
      this.freq = new Uint8Array(this.analyser.frequencyBinCount);
      audio.volume = 0.5;
    } catch {
      this.bgmSource = null;
    }
  }

  /** Live soundtrack levels (0..1) for visuals; beat decays after each detected kick. */
  public levels(): MusicLevels {
    const now = performance.now();
    if (now - this.lastLevelsAt < 8) return this.lv;
    const dt = Math.min(0.1, (now - (this.lastLevelsAt || now)) / 1000);
    this.lastLevelsAt = now;
    const a = this.analyser, f = this.freq;
    if (!a || !f || !this.musicPlaying || !this.bgmAudio || this.bgmAudio.paused) {
      this.lv.bass *= 0.9; this.lv.mid *= 0.9; this.lv.high *= 0.9; this.lv.energy *= 0.9;
      this.lv.beat = Math.max(0, this.lv.beat - dt * 3);
      return this.lv;
    }
    a.getByteFrequencyData(f as Uint8Array<ArrayBuffer>);
    const avg = (i0: number, i1: number) => { let t = 0; for (let i = i0; i < i1; i++) t += f[i]; return t / ((i1 - i0) * 255); };
    const bass = avg(1, 8), mid = avg(8, 60), high = avg(60, 180);
    this.lv.bass = bass; this.lv.mid = mid; this.lv.high = high;
    this.lv.energy = bass * 0.5 + mid * 0.35 + high * 0.15;
    this.bassAvg = this.bassAvg * 0.94 + bass * 0.06;
    this.lv.beat = Math.max(0, this.lv.beat - dt * 3.2);
    if (bass > this.bassAvg * 1.18 && bass > 0.32 && now - this.lastBeatAt > 210) {
      this.lastBeatAt = now;
      this.lv.beat = 1;
    }
    this.applyMood();
    return this.lv;
  }

  /** Let the game shape the soundtrack: muffled when paused/hurt, faster in the boss fight, tape-stop on death. */
  public setMood(m: MusicMood) {
    Object.assign(this.mood, m);
    this.applyMood();
  }

  private applyMood() {
    const ctx = this.ctx, flt = this.musicFilter, g = this.musicGain, el = this.bgmAudio;
    if (!ctx || !flt || !g || !el) return;
    const now = performance.now(), t = ctx.currentTime;
    const m = this.mood;
    let cutoff = 20000, gain = 1, rate = 1;
    if (m.boss) { rate = 1.04; gain = 1.08; }
    if (m.hpRatio < 0.34) { cutoff = 2600; gain *= 0.92; }
    if (m.paused) { cutoff = 520; gain = 0.55; }
    if (m.dead) { cutoff = 380; gain = 0.6; rate = 0.72; }
    if (now < this.sweepUntil) cutoff = Math.min(cutoff, 900);
    if (now < this.duckUntil) gain *= 0.62;
    flt.frequency.setTargetAtTime(cutoff, t, now < this.sweepUntil ? 0.02 : 0.12);
    g.gain.setTargetAtTime(gain, t, 0.06);
    if (Math.abs(el.playbackRate - rate) > 0.005) el.playbackRate += (rate - el.playbackRate) * 0.12;
  }

  private sweep(ms: number) { this.sweepUntil = performance.now() + ms; this.applyMood(); }
  private duck(ms: number) { this.duckUntil = performance.now() + ms; this.applyMood(); }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, filterFreq = 1200) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playJump() {
    this.smp('retro_jump_short', 0.28, 1.1);
    this.playTone(220, 520, 0.13, 'triangle', 0.14);
  }

  public playDoubleJump() {
    this.smp('whoosh_soft1', 0.35, 1.3);
    this.playTone(340, 780, 0.15, 'sine', 0.14);
    this.playTone(520, 960, 0.12, 'triangle', 0.08, 0.03);
  }

  public playLand() {
    this.smp('land_dirt', 0.3);
    this.playNoise(0.08, 0.1, 320);
    this.playTone(130, 55, 0.08, 'sine', 0.1);
  }

  public playDash() {
    this.smp('whoosh1', 0.45, 1.1);
    this.playNoise(0.14, 0.15, 2200);
    this.playTone(460, 140, 0.14, 'sawtooth', 0.09);
  }

  public playLightAttack() {
    this.smp(Math.random() < 0.5 ? 'punch1' : 'punch2', 0.35, 1.15);
    this.playNoise(0.09, 0.13, 1800);
    this.playTone(380, 160, 0.09, 'square', 0.07);
  }

  public playHeavyAttack() {
    this.smp('whoosh2', 0.4); this.smp('punch3', 0.45, 0.95, 0.05);
    this.playNoise(0.16, 0.18, 950);
    this.playTone(260, 75, 0.18, 'sawtooth', 0.12);
  }

  public playHit(heavy = false) {
    this.smp(heavy ? 'impact_heavy' : 'punch2', heavy ? 0.55 : 0.4); if (heavy) this.duck(160);
    if (heavy) {
      this.playNoise(0.18, 0.22, 650);
      this.playTone(180, 48, 0.2, 'sawtooth', 0.16);
    } else {
      this.playNoise(0.09, 0.15, 1100);
      this.playTone(250, 90, 0.1, 'square', 0.11);
    }
  }

  public playGravityFlip(inverted: boolean) {
    this.smp('ui_select_sci', 0.4, inverted ? 1.25 : 0.8); this.smp('whoosh_soft2', 0.35, inverted ? 1.3 : 0.75); this.sweep(260);
    if (inverted) {
      this.playTone(180, 920, 0.26, 'sine', 0.16);
      this.playTone(240, 1240, 0.24, 'triangle', 0.1, 0.03);
    } else {
      this.playTone(880, 170, 0.24, 'sine', 0.16);
      this.playTone(620, 140, 0.22, 'triangle', 0.1, 0.03);
    }
    this.playNoise(0.18, 0.1, 1500);
  }

  public playGravityBlast() {
    this.smp('retro_explosion_medium', 0.5); this.duck(220);
    this.playTone(620, 90, 0.35, 'sawtooth', 0.15);
    this.playTone(310, 1180, 0.25, 'sine', 0.12);
    this.playNoise(0.28, 0.2, 800);
  }

  public playEnemyDeath() {
    this.smp('retro_explosion_small', 0.45);
    this.playNoise(0.24, 0.2, 600);
    this.playTone(320, 55, 0.26, 'sawtooth', 0.14);
    this.playTone(540, 110, 0.2, 'square', 0.08, 0.04);
  }

  public playPlayerHurt() {
    this.smp('retro_hurt', 0.45); this.duck(200);
    this.playTone(190, 65, 0.22, 'sawtooth', 0.16);
    this.playNoise(0.14, 0.16, 500);
  }

  public playPickup(isHealth = false) {
    this.smp(isHealth ? 'retro_power_up' : 'coin_collect', 0.4);
    if (isHealth) {
      this.playTone(440, 660, 0.12, 'triangle', 0.12);
      this.playTone(660, 880, 0.15, 'triangle', 0.12, 0.09);
    } else {
      this.playTone(620, 940, 0.09, 'sine', 0.1);
      this.playTone(940, 1320, 0.12, 'sine', 0.09, 0.06);
    }
  }

  public playCheckpoint() {
    this.smp('ui_confirm_sci', 0.5);
    this.playTone(440, 554, 0.11, 'triangle', 0.11);
    this.playTone(554, 659, 0.11, 'triangle', 0.11, 0.09);
    this.playTone(659, 880, 0.18, 'triangle', 0.12, 0.18);
  }

  public playBossShockwave() {
    this.smp('retro_explosion_large', 0.55); this.duck(280);
    this.playNoise(0.32, 0.24, 400);
    this.playTone(130, 36, 0.36, 'sawtooth', 0.18);
  }

  public playBossLaser() {
    this.playTone(740, 220, 0.16, 'sawtooth', 0.1);
  }

  public playUppercut() {
    this.smp('punch3', 0.5, 1.1);
    this.playTone(220, 880, 0.22, 'sawtooth', 0.12);
    this.playNoise(0.14, 0.16, 1700);
  }

  public playMeteorSlam() {
    this.smp('impact_heavy', 0.6, 0.9); this.smp('retro_explosion_medium', 0.4, 1, 0.04); this.duck(260);
    this.playNoise(0.32, 0.24, 480);
    this.playTone(210, 42, 0.34, 'sawtooth', 0.18);
  }

  public playSpinKick() {
    this.smp('whoosh2', 0.4, 1.2); this.smp('punch1', 0.35, 1, 0.06);
    this.playNoise(0.18, 0.16, 2100);
    this.playTone(320, 580, 0.15, 'triangle', 0.12);
  }

  public playCrescentSlash() {
    this.smp('sword_slice', 0.5);
    this.playTone(760, 260, 0.18, 'sawtooth', 0.11);
    this.playNoise(0.12, 0.14, 2400);
  }

  public playVictory() {
    this.smp('ui_complete', 0.6);
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.12, idx * 0.11);
    });
  }

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio(BGM_URL);
      audio.loop = true;
      audio.volume = 0.42;
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  public startMusic(restart = false) {
    if (!this.musicEnabled) return;
    const audio = this.ensureBgm();
    if (!audio) return;
    if (restart) {
      audio.currentTime = 0;
    }
    this.ensureMusicGraph();
    this.mood.paused = false;
    this.applyMood();
    if (this.musicPlaying && !audio.paused) return;
    this.musicPlaying = true;
    audio.play().catch(() => {
      this.musicPlaying = false;
    });
  }

  public stopMusic(reset = false) {
    this.musicPlaying = false;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      if (reset) {
        this.bgmAudio.currentTime = 0;
      }
    }
  }
}

export const neonAudio = new NeonAudioEngine();
