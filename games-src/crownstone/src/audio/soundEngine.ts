import { AUDIO_STORAGE_KEY, AudioState, GameMode } from '../game/types';
import { camera } from '../game/camera';

/* Background track ("Crystal Cascade - Crystal Chimes") + recorded sound effects from the Retro World library.
   All of these files ship inside the game (public/), so it still works offline. */
const MUSIC_URL = './music/crystal-cascade.mp3';
const SAMPLE_NAMES = ['glass_ping', 'glass_ping_small', 'glass_ping_big', 'gem', 'gem_collect', 'whoosh_soft1', 'ui_select1', 'ui_click_on',
  'mus_xylophone_negative_quick', 'mus_musicbox_positive_long', 'mus_musicbox_chime_quick', 'mus_musicbox_defeated', 'clock_tick',
  'impact_heavy', 'fire_light', 'sword_light', 'mus_vibraphone_chime_quick', 'coin_jingle'] as const;
type SampleName = (typeof SAMPLE_NAMES)[number];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Rising crystalline major/lydian cascade scale (classic Bejeweled dopamine ladder)
const CASCADE_MIDI = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];

// Musical chord progressions (MIDI arrays) per mode
const CLASSIC_CHORDS: number[][] = [
  [50, 57, 62, 66, 69], // Dmaj9-ish
  [47, 54, 59, 62, 66], // Bm7
  [43, 50, 55, 59, 62], // Gmaj7
  [45, 52, 57, 61, 64], // A7sus/A
  [42, 49, 54, 57, 61], // F#m7
  [47, 54, 59, 62, 66], // Bm7
  [40, 47, 52, 55, 59], // Em7
  [45, 52, 57, 62, 64], // Asus4 -> A
];

const CLASSIC_ARP_PATTERNS: number[][] = [
  [0, 2, 3, 4, 2, 3, 4, 3],
  [0, 1, 2, 4, 3, 2, 1, 2],
  [0, 2, 4, 3, 1, 3, 4, 2],
  [0, 1, 3, 2, 4, 3, 2, 1],
];

const BLITZ_CHORDS: number[][] = [
  [45, 52, 57, 60, 64], // Am
  [41, 48, 53, 57, 60], // F
  [48, 55, 60, 64, 67], // C
  [43, 50, 55, 59, 62], // G
];

const ZEN_CHORDS: number[][] = [
  [48, 55, 62, 64, 67], // Cadd9
  [45, 52, 59, 60, 64], // Am9
  [41, 48, 55, 57, 60], // Fmaj9
  [43, 50, 57, 59, 62], // G6/9
];

const ZEN_PENTATONIC = [72, 74, 76, 79, 81, 84, 86, 88];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private reverbNode: ConvolverNode | null = null;
  private musicDelay: DelayNode | null = null;
  private musicDelayFeedback: GainNode | null = null;

  private state: AudioState;
  private currentMode: GameMode = 'classic';
  private isPlayingMusic = false;
  private isPaused = false;
  private urgentMode = false;

  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private lastLandingClinkTime = 0;

  private samples: Partial<Record<SampleName, AudioBuffer>> = {};
  private samplesRequested = false;
  private track: HTMLAudioElement | null = null;
  private trackOk = false;
  private analyser: AnalyserNode | null = null;
  private analyserData: Uint8Array | null = null;

  constructor() {
    this.state = this.loadPrefs();
  }

  private loadPrefs(): AudioState {
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AudioState>;
        return {
          muted: Boolean(parsed.muted),
          musicEnabled: parsed.musicEnabled !== false,
          sfxEnabled: parsed.sfxEnabled !== false,
        };
      }
    } catch {
      // ignore storage failures
    }
    return { muted: false, musicEnabled: true, sfxEnabled: true };
  }

  private savePrefs(): void {
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage failures
    }
  }

  public getState(): AudioState {
    return { ...this.state };
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      // Subtle stereo-feel shimmer delay bus for music harp/celesta
      this.musicDelay = this.ctx.createDelay(1.0);
      this.musicDelay.delayTime.value = 0.34;
      this.musicDelayFeedback = this.ctx.createGain();
      this.musicDelayFeedback.gain.value = 0.28;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2600;

      this.musicDelay.connect(delayFilter);
      delayFilter.connect(this.musicDelayFeedback);
      this.musicDelayFeedback.connect(this.musicDelay);
      delayFilter.connect(this.musicGain);

      // Gentle algorithmic convolution reverb for lush vault acoustics
      this.reverbNode = this.createImpulseReverb(this.ctx, 1.8, 2.8);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.value = 0.24;
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.masterGain);

      this.musicGain.connect(this.masterGain);
      this.musicGain.connect(this.reverbNode);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createWhiteNoiseBuffer(this.ctx, 1.2);
      this.setupTrack();
      this.loadSamples();
      this.applyVolumes(true);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // autoplay policy will unlock on next interaction
      });
    }
    if (this.track && this.usingTrack() && this.isPlayingMusic && !this.isPaused && this.track.paused) this.track.play().catch(() => {});
    if (this.ctx && this.isPlayingMusic && this.nextStepTime < this.ctx.currentTime) {
      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.applyVolumes();
    }
  }

  /** Streams the background track through the music bus (so the music toggle and volume still work) and an analyser for the camera. */
  private setupTrack(): void {
    if (!this.ctx || !this.musicGain || this.track) return;
    try {
      const el = new Audio();
      el.src = MUSIC_URL;
      el.loop = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.addEventListener('canplay', () => { this.trackOk = true; }, { once: true });
      el.addEventListener('error', () => { this.trackOk = false; });
      const srcNode = this.ctx.createMediaElementSource(el);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.7;
      this.analyserData = new Uint8Array(this.analyser.frequencyBinCount);
      srcNode.connect(this.analyser);
      this.analyser.connect(this.musicGain);
      this.track = el;
      this.trackOk = true;
      camera.setLevelSource(() => this.musicLevel());
    } catch {
      this.track = null;
      this.trackOk = false;
    }
  }

  /** loudness of the bass/kick region of the track, 0..1 (drives the camera pulse) */
  public musicLevel(): number {
    if (!this.analyser || !this.analyserData || !this.track || this.track.paused || this.state.muted || !this.state.musicEnabled) return 0;
    this.analyser.getByteFrequencyData(this.analyserData as Uint8Array<ArrayBuffer>);
    let sum = 0;
    for (let i = 1; i < 10; i++) sum += this.analyserData[i];
    const v = sum / (9 * 255);
    return Math.max(0, Math.min(1, (v - 0.35) * 2.2));
  }

  private usingTrack(): boolean {
    return !!this.track && this.trackOk;
  }

  private loadSamples(): void {
    if (this.samplesRequested || !this.ctx) return;
    this.samplesRequested = true;
    const ctx = this.ctx;
    for (const name of SAMPLE_NAMES) {
      fetch(`./sfx/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('missing'))))
        .then((b) => ctx.decodeAudioData(b))
        .then((buf) => { this.samples[name] = buf; })
        .catch(() => { /* synth fallback keeps working */ });
    }
  }

  /** play a recorded sample on the SFX bus; silently skipped until it has loaded */
  private smp(name: SampleName, vol = 0.6, rate = 1, delay = 0): void {
    if (!this.ctx || !this.sfxGain || !this.canPlaySfx()) return;
    const buf = this.samples[name];
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(this.ctx.currentTime + delay);
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createImpulseReverb(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channelData[i] = (Math.random() * 2 - 1) * env;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private applyVolumes(immediate = false): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.state.muted ? 0 : 0.72;
    const targetMusic = this.state.musicEnabled && !this.isPaused && this.isPlayingMusic ? (this.usingTrack() ? 0.62 : 0.34) : 0;
    const targetSfx = this.state.sfxEnabled ? 0.72 : 0;

    if (immediate) {
      this.masterGain.gain.setValueAtTime(targetMaster, now);
      this.musicGain.gain.setValueAtTime(targetMusic, now);
      this.sfxGain.gain.setValueAtTime(targetSfx, now);
    } else {
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.04);
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.14);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
    }
  }

  public toggleMute(): AudioState {
    this.unlock();
    this.state.muted = !this.state.muted;
    this.savePrefs();
    this.applyVolumes();
    return this.getState();
  }

  public toggleMusic(): AudioState {
    this.unlock();
    this.state.musicEnabled = !this.state.musicEnabled;
    if (this.state.musicEnabled && this.state.muted) {
      this.state.muted = false;
    }
    this.savePrefs();
    this.applyVolumes();
    return this.getState();
  }

  public toggleSfx(): AudioState {
    this.unlock();
    this.state.sfxEnabled = !this.state.sfxEnabled;
    if (this.state.sfxEnabled && this.state.muted) {
      this.state.muted = false;
    }
    this.savePrefs();
    this.applyVolumes();
    return this.getState();
  }

  public startMusic(mode: GameMode, fromUserGesture = true): void {
    this.currentMode = mode;
    this.isPlayingMusic = true;
    this.isPaused = false;
    this.urgentMode = false;
    this.stepIndex = 0;

    if (fromUserGesture) {
      this.unlock();
    }

    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.08;
      this.applyVolumes();
    }

    camera.start();
    if (this.usingTrack() && this.track) {
      this.track.playbackRate = 1;
      this.track.play().catch(() => { /* resumes on the next tap via unlock() */ });
      return;
    }
    if (this.schedulerTimer === null && typeof window !== 'undefined') {
      this.schedulerTimer = window.setInterval(() => this.scheduleMusicLookahead(), 70);
    }
  }

  public setUrgent(urgent: boolean): void {
    this.urgentMode = urgent;
    if (this.track) this.track.playbackRate = urgent ? 1.08 : 1;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.applyVolumes();
    if (this.track && this.usingTrack() && this.isPlayingMusic) { if (paused) this.track.pause(); else this.track.play().catch(() => {}); }
    if (!paused && this.ctx && this.isPlayingMusic) {
      this.nextStepTime = this.ctx.currentTime + 0.08;
    }
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    this.isPaused = false;
    this.urgentMode = false;
    this.applyVolumes();
    if (this.track) { const t = this.track; window.setTimeout(() => { if (!this.isPlayingMusic) t.pause(); }, 400); }
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleMusicLookahead(): void {
    if (!this.ctx || !this.isPlayingMusic || this.isPaused) return;
    if (this.ctx.state !== 'running') return;
    if (this.state.muted || !this.state.musicEnabled) {
      this.nextStepTime = this.ctx.currentTime + 0.1;
      return;
    }

    const lookahead = 0.22;
    const stepDuration = this.getStepDuration();

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.triggerMusicStep(this.stepIndex, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.stepIndex++;
    }
  }

  private getStepDuration(): number {
    if (this.currentMode === 'blitz') {
      const bpm = this.urgentMode ? 136 : 124;
      return 60 / bpm / 2; // eighth notes
    }
    if (this.currentMode === 'zen') {
      return 0.62; // calm breathing pulse
    }
    // Classic ambient crystalline groove (~96 BPM eighth notes)
    return 60 / 96 / 2;
  }

  private triggerMusicStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.musicGain) return;

    if (this.currentMode === 'classic') {
      const bar = Math.floor(step / 16);
      const beatInBar = step % 16;
      const chord = CLASSIC_CHORDS[bar % CLASSIC_CHORDS.length];

      // Lush warm pad every bar
      if (beatInBar === 0) {
        this.playPadChord(chord.slice(1, 5), time, stepDur * 15.8, 0.075);
        this.playWarmBass(chord[0] - 12, time, stepDur * 7.5, 0.16);
      } else if (beatInBar === 8) {
        this.playWarmBass(chord[0] - 12 + (bar % 2 === 0 ? 7 : 0), time, stepDur * 7.2, 0.12);
      }

      // Sparkling Bejeweled-style celesta/harp arpeggio
      const pattern = CLASSIC_ARP_PATTERNS[bar % CLASSIC_ARP_PATTERNS.length];
      const noteIdx = pattern[step % pattern.length];
      const octaveLift = beatInBar >= 8 && step % 4 === 2 ? 12 : 0;
      const midi = chord[noteIdx % chord.length] + 12 + octaveLift;
      this.playCelesta(midi, time, stepDur * 2.4, beatInBar % 4 === 0 ? 0.11 : 0.072);

      // Gentle soft marimba counterpoint on select beats
      if (beatInBar === 6 || beatInBar === 14) {
        this.playCelesta(chord[4] + 24, time, stepDur * 3.0, 0.042);
      }
      // Ultra-soft velvet shaker texture
      if (beatInBar % 4 === 2) {
        this.playSoftHat(time, 0.022, 0.045);
      }
    } else if (this.currentMode === 'blitz') {
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      const chord = BLITZ_CHORDS[bar % BLITZ_CHORDS.length];

      if (beat === 0) {
        this.playPadChord(chord.slice(1, 4), time, stepDur * 7.8, 0.055);
      }
      // Driving octave synth bass
      const bassNote = chord[0] - 12 + (beat % 2 === 1 ? 12 : 0);
      this.playPulseBass(bassNote, time, stepDur * 0.85, beat % 2 === 0 ? 0.19 : 0.11);

      // Crisp kick + hat groove
      if (beat % 2 === 0) {
        this.playSoftKick(time, this.urgentMode ? 0.24 : 0.18);
      } else {
        this.playSoftHat(time, this.urgentMode ? 0.055 : 0.036, 0.05);
      }

      // Energetic jewel pluck lead
      const leadPattern = [2, 3, 4, 3, 2, 4, 3, 1];
      const note = chord[leadPattern[beat]] + (this.urgentMode ? 24 : 12);
      this.playCelesta(note, time, stepDur * 1.35, 0.1);
    } else {
      // Zen mode: slow ethereal pad + occasional pentatonic singing bowl chime
      const bar = Math.floor(step / 12);
      const beat = step % 12;
      const chord = ZEN_CHORDS[bar % ZEN_CHORDS.length];

      if (beat === 0) {
        this.playPadChord(chord, time, stepDur * 12.2, 0.085);
      }
      if (beat === 0 || beat === 5 || beat === 9) {
        const note = ZEN_PENTATONIC[(step * 3 + bar) % ZEN_PENTATONIC.length];
        this.playSingingBowl(note, time, stepDur * 5.2, 0.075);
      }
    }
  }

  private playPadChord(midis: number[], time: number, dur: number, gainLevel: number): void {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, time);
    filter.frequency.linearRampToValueAtTime(1450, time + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(750, time + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainLevel / midis.length, time + Math.min(0.65, dur * 0.28));
    env.gain.setValueAtTime(gainLevel / midis.length, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    filter.connect(env);
    env.connect(this.musicGain);

    for (let i = 0; i < midis.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midis[i]), time);
      osc.detune.setValueAtTime((i - midis.length / 2) * 4.5, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private playCelesta(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.musicDelay) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtoneGain.gain.setValueAtTime(0.18, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.35);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(this.musicGain);
    env.connect(this.musicDelay);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + dur + 0.04);
    overtone.stop(time + dur + 0.04);
  }

  private playSingingBowl(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.musicDelay) return;
    const freq = midiToFreq(midi);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.756, time); // metallic bowl partial

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.09, time);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.55);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(this.musicGain);
    env.connect(this.musicDelay);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  private playWarmBass(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private playPulseBass(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, time);
    filter.frequency.exponentialRampToValueAtTime(190, time + dur);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private playSoftKick(time: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    env.gain.setValueAtTime(vol, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(env);
    env.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playSoftHat(time: number, vol: number, dur: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6800, time);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(hp);
    hp.connect(env);
    env.connect(this.musicGain);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  // =========================================================================
  // SOUND EFFECTS
  // =========================================================================

  private canPlaySfx(): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    if (this.state.muted || !this.state.sfxEnabled) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running';
  }

  public playSelect(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('glass_ping_small', 0.32, 1.25);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const jitter = 0.96 + Math.random() * 0.08;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(1320 * jitter, now + 0.045);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSwap(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    this.smp('whoosh_soft1', 0.4, 1.1);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(700, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.09);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.09, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(bp);
    bp.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playInvalidSwap(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('mus_xylophone_negative_quick', 0.35);
    const now = this.ctx.currentTime;
    [0, 0.085].forEach((offset, idx) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 210 : 165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.08);
      env.gain.setValueAtTime(0.0001, now + offset);
      env.gain.linearRampToValueAtTime(0.14, now + offset + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  public playGemLand(col: number, strength = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Throttle simultaneous landing clinks so 20 gems landing sounds crisp, not clipped
    if (now - this.lastLandingClinkTime < 0.028) return;
    this.lastLandingClinkTime = now;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const baseFreq = 320 + col * 24 + (Math.random() - 0.5) * 20;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.042);

    const vol = Math.min(0.075, 0.032 + strength * 0.024);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playMatch(cascade: number, gemsCleared: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('glass_ping', 0.42, Math.min(1.9, 0.95 + (cascade - 1) * 0.11));
    if (gemsCleared >= 4 || cascade >= 2) this.smp('gem', 0.3, Math.min(1.6, 0.9 + cascade * 0.08), 0.03);
    if (cascade >= 3) camera.kick({ zoom: Math.min(0.05, 0.008 * cascade), tilt: (cascade % 2 ? 1 : -1) * 0.25 * Math.min(cascade, 6) / 6, flash: '255,226,150', flashA: Math.min(0.32, 0.05 * cascade) });
    else camera.kick({ zoom: 0.004 });
    const now = this.ctx.currentTime;
    const idx = Math.min(Math.max(0, cascade - 1), CASCADE_MIDI.length - 1);
    const rootMidi = CASCADE_MIDI[idx];
    const chordOffsets = gemsCleared >= 5 ? [0, 4, 7, 12, 16] : gemsCleared === 4 ? [0, 4, 7, 12] : [0, 4, 7];

    chordOffsets.forEach((semi, i) => {
      const t = now + i * 0.026;
      const freq = midiToFreq(rootMidi + semi);
      const osc = this.ctx!.createOscillator();
      const sparkle = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      const sg = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      sparkle.type = 'triangle';
      sparkle.frequency.setValueAtTime(freq * 2, t);
      sg.gain.setValueAtTime(0.16, t);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      const dur = 0.28 + Math.min(cascade, 6) * 0.045;
      const peak = (0.13 + Math.min(cascade, 6) * 0.012) / (1 + i * 0.18);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(env);
      sparkle.connect(sg);
      sg.connect(env);
      env.connect(this.sfxGain!);
      if (this.reverbNode) env.connect(this.reverbNode);

      osc.start(t);
      sparkle.start(t);
      osc.stop(t + dur + 0.04);
      sparkle.stop(t + dur + 0.04);
    });
  }

  public playSpecialCreate(kind: 'flame' | 'star' | 'hypercube' | 'supernova'): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('gem_collect', 0.5, kind === 'hypercube' || kind === 'supernova' ? 1.15 : 1);
    camera.kick({ zoom: 0.014, flash: kind === 'flame' ? '255,140,60' : kind === 'star' ? '140,230,255' : '200,150,255', flashA: 0.14 });
    const now = this.ctx.currentTime;
    const notes =
      kind === 'supernova'
        ? [62, 69, 74, 78, 81, 86, 93]
        : kind === 'hypercube'
          ? [60, 64, 67, 72, 76, 84]
          : kind === 'star'
            ? [66, 71, 74, 81]
            : [62, 66, 69, 74];

    notes.forEach((midi, i) => {
      const t = now + i * 0.032;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = kind === 'hypercube' || kind === 'supernova' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.11, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(env);
      env.connect(this.sfxGain!);
      if (this.reverbNode) env.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playFlameExplosion(mega = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    this.smp('impact_heavy', mega ? 0.55 : 0.38, mega ? 0.85 : 1.05);
    this.smp('fire_light', 0.4, 1.2, 0.02);
    camera.kick({ zoom: mega ? 0.05 : 0.028, tilt: (Math.random() < 0.5 ? -1 : 1) * (mega ? 0.9 : 0.5), flash: '255,130,50', flashA: mega ? 0.42 : 0.26 });
    const now = this.ctx.currentTime;
    const dur = mega ? 0.58 : 0.4;

    // Sub-bass thump
    const sub = this.ctx.createOscillator();
    const subEnv = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(mega ? 125 : 145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + dur * 0.85);
    subEnv.gain.setValueAtTime(mega ? 0.42 : 0.3, now);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    sub.connect(subEnv);
    subEnv.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + dur + 0.05);

    // Filtered crackle burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(mega ? 3200 : 2400, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + dur);
    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(mega ? 0.28 : 0.2, now);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(lp);
    lp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public playStarLaser(supernova = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('sword_light', 0.45, supernova ? 0.85 : 1.15);
    this.smp('glass_ping_big', 0.4, supernova ? 0.8 : 1.1, 0.04);
    camera.kick({ zoom: supernova ? 0.045 : 0.024, tilt: supernova ? 0.6 : 0, flash: '130,225,255', flashA: supernova ? 0.4 : 0.24 });
    const now = this.ctx.currentTime;
    const dur = supernova ? 0.65 : 0.44;
    const freqs = supernova ? [220, 440, 660, 880, 1320] : [330, 660, 990];

    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.0;
      filter.frequency.setValueAtTime(f * 3, now);
      filter.frequency.exponentialRampToValueAtTime(f * 0.65, now + dur);

      osc.frequency.setValueAtTime(f * 1.6, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.7, now + dur);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(supernova ? 0.1 : 0.085, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain!);
      if (this.reverbNode) env.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }

  public playHypercubeZap(fullBoard = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('mus_vibraphone_chime_quick', 0.5, fullBoard ? 0.9 : 1.1);
    this.smp('glass_ping_big', 0.45, 0.75, 0.06);
    camera.kick({ zoom: fullBoard ? 0.06 : 0.035, tilt: fullBoard ? -0.8 : 0.4, flash: fullBoard ? '255,255,255' : '190,140,255', flashA: fullBoard ? 0.5 : 0.3 });
    const now = this.ctx.currentTime;
    const scale = [62, 66, 69, 74, 78, 81, 86, 90, 93, 98];
    const count = fullBoard ? 10 : 7;

    for (let i = 0; i < count; i++) {
      const t = now + i * 0.038;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToFreq(scale[i]), t);
      osc.frequency.exponentialRampToValueAtTime(midiToFreq(scale[i] + 2), t + 0.18);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(fullBoard ? 0.14 : 0.11, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(env);
      env.connect(this.sfxGain);
      if (this.reverbNode) env.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.5);
    }

    if (fullBoard) {
      this.playFlameExplosion(true);
    }
  }

  public playLevelUp(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('mus_musicbox_positive_long', 0.55);
    this.smp('coin_jingle', 0.35, 1, 0.25);
    camera.kick({ zoom: 0.05, slow: true, flash: '255,215,120', flashA: 0.38 });
    const now = this.ctx.currentTime;
    const fanfare = [50, 57, 62, 66, 69, 74, 78, 86];
    fanfare.forEach((midi, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, t + (i === fanfare.length - 1 ? 1.2 : 0.5));
      osc.connect(env);
      env.connect(this.sfxGain!);
      if (this.reverbNode) env.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  public playHint(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('mus_musicbox_chime_quick', 0.35);
    const now = this.ctx.currentTime;
    [74, 81].forEach((m, i) => {
      const t = now + i * 0.09;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.085, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playCountdownTick(urgent: boolean): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('clock_tick', urgent ? 0.5 : 0.3, urgent ? 1.2 : 1);
    if (urgent) camera.kick({ zoom: 0.006, flash: '230,40,40', flashA: 0.08 });
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1046 : 784, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(urgent ? 0.14 : 0.09, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playGameOver(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('mus_musicbox_defeated', 0.55);
    camera.kick({ zoom: -0.04, slow: true });
    const now = this.ctx.currentTime;
    const notes = [69, 66, 62, 59, 57, 50];
    notes.forEach((midi, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.12, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(env);
      env.connect(this.sfxGain!);
      if (this.reverbNode) env.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.8);
    });
  }

  public playButtonClick(): void {
    this.unlock();
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.smp('ui_click_on', 0.35);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.04);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.08, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
