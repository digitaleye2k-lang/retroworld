import { soundEngine } from '../audio/soundEngine';
import {
  applyGravityAndRefill,
  areAdjacent,
  calculateMatchScore,
  coordKey,
  createInitialBoard,
  dedupeCoords,
  expandDetonations,
  findMatchGroups,
  findRemainingSpecials,
  findValidMoves,
  getCalloutForEvent,
  getLevelTargetScore,
  inBounds,
  isSpecialPairSwap,
  pickBestHint,
  reshuffleBoard,
  resolveSpecialPairSwap,
  swapOnBoard,
} from './engine';
import { GemSpriteAtlas, drawHypercube, drawSparkleStar, drawSpecialOverlay } from './gemSprites';
import { EffectsPool } from './particlePool';
import {
  BOARD_SIZE,
  BlastEvent,
  BoardGrid,
  GEM_PALETTES,
  GameMode,
  GameOverReason,
  Gem,
  GemColor,
  GemSpecial,
  GridCoord,
  HudSnapshot,
  MODE_DEFINITIONS,
  REALM_THEMES,
  RunSummary,
} from './types';

type SimPhase =
  | 'idle'
  | 'swapping'
  | 'reverting'
  | 'clearing'
  | 'falling'
  | 'warping'
  | 'reshuffling'
  | 'finishing';

interface GemVisual {
  x: number; // grid units (col)
  y: number; // grid units (row)
  vy: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  flash: number; // 0..1 white hit flash
  landing: boolean;
  landBounce: number;
  glintProgress: number; // -1 inactive, 0..1 active sweep
  spawning: number; // 0..1 pop-in for newly forged special gem
}

interface SwapState {
  a: GridCoord;
  b: GridCoord;
  gemAId: number;
  gemBId: number;
  progress: number;
  duration: number;
}

interface PendingClear {
  cells: GridCoord[];
  spawnSpecials: Array<{ coord: GridCoord; color: GemColor; special: GemSpecial }>;
  blasts: BlastEvent[];
  timer: number;
  duration: number;
  firedWaves: Set<number>;
  scoreAwarded: number;
  hadHypercube: boolean;
  hadSupernova: boolean;
  centroid: { x: number; y: number };
}

export interface BoardControllerCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onBarUpdate?: (ratio: number, isUrgent: boolean) => void;
}

const SWAP_DURATION = 0.145;
const CLEAR_DURATION = 0.24;
const WARP_DURATION = 0.92;
const RESHUFFLE_DURATION = 0.65;
const FINISH_BEAT_DURATION = 0.58;
const GRAVITY_ACCEL = 34; // cells/s^2
const MAX_FALL_SPEED = 22; // cells/s

export class BoardController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private boardBgCanvas: HTMLCanvasElement;
  private callbacks: BoardControllerCallbacks;
  private atlas = new GemSpriteAtlas();
  private fx = new EffectsPool();
  private needsRender = true;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private resizeObserver: ResizeObserver | null = null;

  private cssSize = 560;
  private dpr = 1;
  private cellSize = 70;
  private boardPad = 10;

  private isRunning = false;
  private isPaused = false;
  private mode: GameMode = 'classic';
  private phase: SimPhase = 'idle';

  private board: BoardGrid = [];
  private visuals = new Map<number, GemVisual>();
  private swapState: SwapState | null = null;
  private pendingClear: PendingClear | null = null;
  private preferredAnchors: GridCoord[] = [];

  private phaseTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private boardFlash = 0;
  private boardFlashColor = '#ffffff';
  private warpProgress = 0;
  private finishReason: GameOverReason = 'no-moves';

  // Selection, pointer drag, and keyboard cursor
  private selected: GridCoord | null = null;
  private hovered: GridCoord | null = null;
  private dragOrigin: GridCoord | null = null;
  private dragStartPx: { x: number; y: number } | null = null;
  private keyboardCursor: GridCoord = { row: 3, col: 3 };
  private keyboardActive = false;

  // Hints & ambient glints
  private idleTimer = 0;
  private activeHint: { a: GridCoord; b: GridCoord } | null = null;
  private nextGlintTimer = 0.9;

  // Score, progression, Blitz timers & speed chains
  private score = 0;
  private bestScore = 0;
  private level = 1;
  private levelScore = 0;
  private levelTarget = 1500;
  private timeRemaining = 60;
  private lastTickSecond = 11;
  private multiplier = 1;
  private cascade = 0;
  private maxCascade = 0;
  private gemsCleared = 0;
  private specialsCreated = 0;
  private movesMade = 0;
  private lastMatchTime = -999;
  private speedStreak = 0;
  private blazingTimer = 0;
  private lastHurrahActive = false;
  private blitzMatchesTowardMult = 0;

  private lastHudEmitKey = '';
  private lastBarRatio = -1;

  constructor(canvas: HTMLCanvasElement, callbacks: BoardControllerCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.boardBgCanvas = document.createElement('canvas');
    this.callbacks = callbacks;

    this.handleResize = this.handleResize.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerLeave = this.handlePointerLeave.bind(this);
    this.handleWindowBlur = this.handleWindowBlur.bind(this);
    this.loop = this.loop.bind(this);

    this.attachEvents();
    this.handleResize();
    this.startLoop();
  }

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
  }

  private handleWindowBlur(): void {
    this.dragOrigin = null;
    this.dragStartPx = null;
  }

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const size = Math.max(260, Math.floor(Math.min(rect.width, rect.height)));
    if (size <= 0) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssSize = size;
    this.boardPad = Math.max(6, Math.round(size * 0.016));
    this.cellSize = (size - this.boardPad * 2) / BOARD_SIZE;

    const targetW = Math.round(size * this.dpr);
    const targetH = Math.round(size * this.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;

    this.atlas.ensureSize(this.cellSize * this.dpr);
    this.rebuildBoardBgCache();
    this.needsRender = true;
  }

  private rebuildBoardBgCache(): void {
    const size = this.cssSize;
    const pad = this.boardPad;
    const inner = size - pad * 2;
    const cs = this.cellSize;

    this.boardBgCanvas.width = Math.max(1, Math.round(size * this.dpr));
    this.boardBgCanvas.height = Math.max(1, Math.round(size * this.dpr));
    const bctx = this.boardBgCanvas.getContext('2d');
    if (!bctx) return;

    bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    bctx.fillStyle = '#090c14';
    bctx.fillRect(0, 0, size, size);

    // Antique brass inner playfield hairline
    bctx.strokeStyle = 'rgba(212, 168, 79, 0.45)';
    bctx.lineWidth = 1.25;
    bctx.strokeRect(pad - 1.5, pad - 1.5, inner + 3, inner + 3);

    // Carved alternating checkerboard slate sockets
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const x = pad + c * cs;
        const y = pad + r * cs;
        const isLight = (r + c) % 2 === 0;

        bctx.fillStyle = isLight ? 'rgba(28, 34, 52, 0.94)' : 'rgba(14, 18, 29, 0.96)';
        bctx.fillRect(x, y, cs, cs);

        // Recessed stone top-shadow / bottom-rim bevel
        bctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.36)';
        bctx.lineWidth = 1;
        bctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
      }
    }

    const topV = bctx.createLinearGradient(0, pad, 0, pad + cs * 0.48);
    topV.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    topV.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bctx.fillStyle = topV;
    bctx.fillRect(pad, pad, inner, cs * 0.48);
  }

  public setCallbacks(callbacks: BoardControllerCallbacks): void {
    this.callbacks = callbacks;
  }

  public startNewGame(mode: GameMode, bestScore: number): void {
    this.mode = mode;
    this.bestScore = bestScore;
    this.isRunning = true;
    this.isPaused = false;
    this.score = 0;
    this.level = 1;
    this.levelScore = 0;
    this.levelTarget = getLevelTargetScore(1, mode);
    this.timeRemaining = MODE_DEFINITIONS[mode].durationSec ?? 0;
    this.lastTickSecond = 11;
    this.multiplier = 1;
    this.cascade = 0;
    this.maxCascade = 0;
    this.gemsCleared = 0;
    this.specialsCreated = 0;
    this.movesMade = 0;
    this.lastMatchTime = -999;
    this.speedStreak = 0;
    this.blazingTimer = 0;
    this.lastHurrahActive = false;
    this.blitzMatchesTowardMult = 0;

    this.selected = null;
    this.dragOrigin = null;
    this.dragStartPx = null;
    this.activeHint = null;
    this.idleTimer = 0;
    this.swapState = null;
    this.pendingClear = null;
    this.preferredAnchors = [];
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.boardFlash = 0;
    this.warpProgress = 0;
    this.fx.clear();

    this.board = createInitialBoard();
    this.syncVisualsFromBoard(true);
    this.phase = 'falling';
    this.lastHudEmitKey = '';
    this.lastBarRatio = -1;
    this.syncCanvasDataAttributes();
    this.needsRender = true;
    this.emitHud(true);
  }

  public stop(): void {
    this.isRunning = false;
    this.isPaused = false;
    this.selected = null;
    this.dragOrigin = null;
    this.dragStartPx = null;
    this.activeHint = null;
    this.fx.clear();
    this.needsRender = true;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.dragOrigin = null;
      this.dragStartPx = null;
    }
    this.needsRender = true;
  }

  public requestHint(): void {
    if (!this.isRunning || this.isPaused) return;
    if (this.phase !== 'idle') return;
    const hint = pickBestHint(this.board);
    if (hint) {
      this.activeHint = { a: hint.a, b: hint.b };
      this.idleTimer = 0;
      soundEngine.playHint();
      this.syncCanvasDataAttributes();
      this.emitHud(true);
    }
  }

  public handleKeyDown(key: string): boolean {
    if (!this.isRunning || this.isPaused) return false;
    const k = key.toLowerCase();
    let dr = 0;
    let dc = 0;
    if (key === 'ArrowUp' || k === 'w') dr = -1;
    else if (key === 'ArrowDown' || k === 's') dr = 1;
    else if (key === 'ArrowLeft' || k === 'a') dc = -1;
    else if (key === 'ArrowRight' || k === 'd') dc = 1;

    if (dr !== 0 || dc !== 0) {
      this.keyboardActive = true;
      const nextR = Math.max(0, Math.min(BOARD_SIZE - 1, this.keyboardCursor.row + dr));
      const nextC = Math.max(0, Math.min(BOARD_SIZE - 1, this.keyboardCursor.col + dc));
      if (this.selected && this.phase === 'idle') {
        const target = { row: this.selected.row + dr, col: this.selected.col + dc };
        if (inBounds(target.row, target.col)) {
          this.tryInitiateSwap(this.selected, target);
          this.keyboardCursor = target;
          return true;
        }
      }
      this.keyboardCursor = { row: nextR, col: nextC };
      return true;
    }

    if (key === ' ' || key === 'Enter') {
      if (this.phase !== 'idle') return true;
      this.keyboardActive = true;
      if (
        this.selected &&
        this.selected.row === this.keyboardCursor.row &&
        this.selected.col === this.keyboardCursor.col
      ) {
        this.selected = null;
      } else if (this.selected && areAdjacent(this.selected, this.keyboardCursor)) {
        this.tryInitiateSwap(this.selected, this.keyboardCursor);
      } else {
        this.selected = { ...this.keyboardCursor };
        soundEngine.playSelect();
      }
      return true;
    }

    return false;
  }

  private screenToCell(clientX: number, clientY: number): GridCoord | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.boardPad;
    const y = clientY - rect.top - this.boardPad;
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    if (!inBounds(row, col)) return null;
    return { row, col };
  }

  private cellCenterPx(row: number, col: number): { x: number; y: number } {
    return {
      x: this.boardPad + (col + 0.5) * this.cellSize,
      y: this.boardPad + (row + 0.5) * this.cellSize,
    };
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.isRunning || this.isPaused) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    soundEngine.unlock();
    this.keyboardActive = false;

    const cell = this.screenToCell(e.clientX, e.clientY);
    if (!cell) return;
    if (this.phase !== 'idle') return;

    this.dragOrigin = cell;
    this.dragStartPx = { x: e.clientX, y: e.clientY };

    if (!this.selected) {
      this.selected = cell;
      soundEngine.playSelect();
    } else if (this.selected.row === cell.row && this.selected.col === cell.col) {
      this.selected = null;
    } else if (areAdjacent(this.selected, cell)) {
      this.tryInitiateSwap(this.selected, cell);
      this.dragOrigin = null;
      this.dragStartPx = null;
    } else {
      this.selected = cell;
      soundEngine.playSelect();
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isRunning || this.isPaused) return;
    this.hovered = this.screenToCell(e.clientX, e.clientY);

    if (this.dragOrigin && this.dragStartPx && this.phase === 'idle') {
      const dx = e.clientX - this.dragStartPx.x;
      const dy = e.clientY - this.dragStartPx.y;
      const threshold = Math.max(14, this.cellSize * 0.28);
      if (Math.hypot(dx, dy) >= threshold) {
        let target: GridCoord;
        if (Math.abs(dx) > Math.abs(dy)) {
          target = { row: this.dragOrigin.row, col: this.dragOrigin.col + (dx > 0 ? 1 : -1) };
        } else {
          target = { row: this.dragOrigin.row + (dy > 0 ? 1 : -1), col: this.dragOrigin.col };
        }
        if (inBounds(target.row, target.col)) {
          this.tryInitiateSwap(this.dragOrigin, target);
        }
        this.dragOrigin = null;
        this.dragStartPx = null;
      }
    }
  }

  private handlePointerUp(): void {
    this.dragOrigin = null;
    this.dragStartPx = null;
  }

  private handlePointerLeave(): void {
    this.hovered = null;
  }

  private tryInitiateSwap(a: GridCoord, b: GridCoord): void {
    if (this.phase !== 'idle' || !areAdjacent(a, b)) return;
    const gemA = this.board[a.row][a.col];
    const gemB = this.board[b.row][b.col];
    if (!gemA || !gemB) return;

    this.selected = null;
    this.activeHint = null;
    this.idleTimer = 0;
    this.cascade = 0;

    this.swapState = {
      a,
      b,
      gemAId: gemA.id,
      gemBId: gemB.id,
      progress: 0,
      duration: SWAP_DURATION,
    };
    this.phase = 'swapping';
    soundEngine.playSwap();
    this.emitHud(false);
  }

  private syncVisualsFromBoard(staggerIntroDrop = false): void {
    this.visuals.clear();
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const gem = this.board[r][c];
        if (!gem) continue;
        const dropOffset = staggerIntroDrop ? -(BOARD_SIZE + 0.6 + (BOARD_SIZE - 1 - r) * 0.28 + c * 0.16) : 0;
        this.visuals.set(gem.id, {
          x: c,
          y: r + dropOffset,
          vy: staggerIntroDrop ? 2 : 0,
          scaleX: 1,
          scaleY: 1,
          alpha: 1,
          flash: 0,
          landing: staggerIntroDrop,
          landBounce: 0,
          glintProgress: -1,
          spawning: 0,
        });
      }
    }
  }

  private syncCanvasDataAttributes(): void {
    this.canvas.dataset.phase = this.phase;
    this.canvas.dataset.score = String(this.score);
    this.canvas.dataset.level = String(this.level);
    const move = this.activeHint ?? pickBestHint(this.board);
    if (move) {
      this.canvas.dataset.hint = `${move.a.row},${move.a.col}-${move.b.row},${move.b.col}`;
    } else {
      this.canvas.dataset.hint = '';
    }
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private loop(now: number): void {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

    if (this.isRunning && !this.isPaused) {
      this.update(dt);
      this.render();
      this.needsRender = false;
    } else if (this.needsRender) {
      this.render();
      this.needsRender = false;
    }

    this.rafId = requestAnimationFrame(this.loop);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    // Trauma decay & hit-flash decay always run in real dt (even during hitstop!)
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    this.boardFlash = Math.max(0, this.boardFlash - dt * 3.4);
    this.fx.update(dt);

    // Hitstop freeze frame for weighty detonations
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Blitz mode 60s countdown clock
    if (this.mode === 'blitz' && !this.lastHurrahActive && this.phase !== 'finishing') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      const urgent = this.timeRemaining <= 12 && this.timeRemaining > 0;
      soundEngine.setUrgent(urgent);

      const secCeil = Math.ceil(this.timeRemaining);
      if (secCeil <= 10 && secCeil > 0 && secCeil < this.lastTickSecond) {
        this.lastTickSecond = secCeil;
        soundEngine.playCountdownTick(secCeil <= 5);
      }

      if (this.blazingTimer > 0) {
        this.blazingTimer = Math.max(0, this.blazingTimer - dt);
        if (this.blazingTimer === 0) {
          this.speedStreak = 0;
          this.emitHud(false);
        }
      }

      this.updateProgressBarRef(this.timeRemaining / 60, urgent);

      if (this.timeRemaining <= 0 && this.phase === 'idle') {
        this.triggerBlitzLastHurrah();
      }
    } else if (this.mode !== 'blitz') {
      const ratio = Math.min(1, this.levelScore / Math.max(1, this.levelTarget));
      this.updateProgressBarRef(ratio, false);
    }

    // Smooth visual spring settling & ambient gem glints
    this.updateGemVisuals(dt);
    this.updateAmbientGlints(dt);

    switch (this.phase) {
      case 'idle':
        this.idleTimer += dt;
        if (!this.activeHint && this.idleTimer >= (this.mode === 'blitz' ? 4.2 : 6.0)) {
          const hint = pickBestHint(this.board);
          if (hint) {
            this.activeHint = { a: hint.a, b: hint.b };
            this.syncCanvasDataAttributes();
          }
        }
        break;

      case 'swapping':
        this.stepSwapping(dt, false);
        break;

      case 'reverting':
        this.stepSwapping(dt, true);
        break;

      case 'clearing':
        this.stepClearing(dt);
        break;

      case 'falling':
        this.stepFalling(dt);
        break;

      case 'warping':
        this.phaseTimer += dt;
        this.warpProgress = Math.min(1, this.phaseTimer / WARP_DURATION);
        if (this.phaseTimer >= WARP_DURATION) {
          this.finishLevelWarp();
        }
        break;

      case 'reshuffling':
        this.phaseTimer += dt;
        if (this.phaseTimer >= RESHUFFLE_DURATION) {
          this.board = reshuffleBoard(this.board);
          this.syncVisualsFromBoard(true);
          this.phase = 'falling';
          this.syncCanvasDataAttributes();
        }
        break;

      case 'finishing':
        this.phaseTimer += dt;
        if (this.phaseTimer >= FINISH_BEAT_DURATION) {
          this.completeGameOver();
        }
        break;
    }

    this.emitHud(false);
  }

  private updateProgressBarRef(ratio: number, isUrgent: boolean): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (Math.abs(clamped - this.lastBarRatio) > 0.002) {
      this.lastBarRatio = clamped;
      this.callbacks.onBarUpdate?.(clamped, isUrgent);
    }
  }

  private updateGemVisuals(dt: number): void {
    const damp = Math.exp(-15 * dt);
    for (const v of this.visuals.values()) {
      v.scaleX = 1 + (v.scaleX - 1) * damp;
      v.scaleY = 1 + (v.scaleY - 1) * damp;
      v.flash = Math.max(0, v.flash - dt * 5.5);
      v.landBounce = Math.max(0, v.landBounce - dt * 5);
      if (v.spawning > 0) {
        v.spawning = Math.max(0, v.spawning - dt * 3.4);
      }
      if (v.glintProgress >= 0) {
        v.glintProgress += dt * 1.9;
        if (v.glintProgress > 1) v.glintProgress = -1;
      }
    }
  }

  private updateAmbientGlints(dt: number): void {
    this.nextGlintTimer -= dt;
    if (this.nextGlintTimer > 0) return;
    this.nextGlintTimer = 0.55 + Math.random() * 0.9;

    const r = Math.floor(Math.random() * BOARD_SIZE);
    const c = Math.floor(Math.random() * BOARD_SIZE);
    const gem = this.board[r]?.[c];
    if (!gem) return;
    const vis = this.visuals.get(gem.id);
    if (vis && vis.glintProgress < 0) {
      vis.glintProgress = 0;
    }
  }

  private stepSwapping(dt: number, reverting: boolean): void {
    const s = this.swapState;
    if (!s) {
      this.phase = 'idle';
      return;
    }
    s.progress = Math.min(1, s.progress + dt / s.duration);
    const t = easeInOutCubic(s.progress);

    const vA = this.visuals.get(s.gemAId);
    const vB = this.visuals.get(s.gemBId);
    if (!reverting) {
      if (vA) {
        vA.x = lerp(s.a.col, s.b.col, t);
        vA.y = lerp(s.a.row, s.b.row, t);
      }
      if (vB) {
        vB.x = lerp(s.b.col, s.a.col, t);
        vB.y = lerp(s.b.row, s.a.row, t);
      }
    } else {
      if (vA) {
        vA.x = lerp(s.b.col, s.a.col, t);
        vA.y = lerp(s.b.row, s.a.row, t);
      }
      if (vB) {
        vB.x = lerp(s.a.col, s.b.col, t);
        vB.y = lerp(s.a.row, s.b.row, t);
      }
    }

    if (s.progress < 1) return;

    if (reverting) {
      this.swapState = null;
      this.phase = 'idle';
      this.syncCanvasDataAttributes();
      return;
    }

    // Commit swap temporarily and evaluate validity
    const gemA = this.board[s.a.row][s.a.col];
    const gemB = this.board[s.b.row][s.b.col];
    const specialPair = isSpecialPairSwap(gemA, gemB);

    swapOnBoard(this.board, s.a, s.b);
    this.preferredAnchors = [s.b, s.a];

    if (specialPair) {
      const res = resolveSpecialPairSwap(this.board, s.a, s.b);
      this.swapState = null;
      if (res) {
        this.movesMade++;
        this.registerPlayerMatchSpeed();
        this.beginSpecialPairClear(s.a, s.b, res);
        return;
      }
    }

    const groups = findMatchGroups(this.board, this.preferredAnchors);
    if (groups.length === 0) {
      // Revert invalid swap
      swapOnBoard(this.board, s.a, s.b);
      this.swapState = {
        ...s,
        progress: 0,
        duration: SWAP_DURATION * 0.9,
      };
      this.phase = 'reverting';
      soundEngine.playInvalidSwap();
      return;
    }

    this.movesMade++;
    this.swapState = null;
    this.registerPlayerMatchSpeed();
    this.beginMatchGroupsClear(groups);
  }

  private registerPlayerMatchSpeed(): void {
    const gap = this.elapsedTime - this.lastMatchTime;
    this.lastMatchTime = this.elapsedTime;
    if (gap <= 2.3) {
      this.speedStreak = Math.min(10, this.speedStreak + 1);
    } else if (gap > 3.6) {
      this.speedStreak = 1;
    }
    if (this.mode === 'blitz' && this.speedStreak >= 5) {
      const wasBlazing = this.blazingTimer > 0;
      this.blazingTimer = 6.5;
      if (!wasBlazing) {
        this.fx.spawnCalloutBanner('BLAZING SPEED!', this.cssSize * 0.5, this.cssSize * 0.36, '#fb923c');
        soundEngine.playSpecialCreate('star');
      }
    }
  }

  private beginSpecialPairClear(
    a: GridCoord,
    b: GridCoord,
    res: NonNullable<ReturnType<typeof resolveSpecialPairSwap>>,
  ): void {
    this.cascade = 1;
    this.maxCascade = Math.max(this.maxCascade, this.cascade);

    // Apply any Hypercube + Flame/Star conversions right on the board before expanding
    for (const conv of res.convertedSpecials) {
      const g = this.board[conv.coord.row][conv.coord.col];
      if (g) g.special = conv.special;
    }

    const skip = new Set<string>([coordKey(a.row, a.col), coordKey(b.row, b.col)]);
    const expanded = expandDetonations(this.board, res.seedCells, skip, Math.random, 1);
    const allBlasts = [res.initialBlast, ...expanded.blasts];
    const clearedCells = dedupeCoords([...res.seedCells, ...expanded.clearedCells]);

    const hadHypercube =
      res.initialBlast.kind === 'hypercube-color' ||
      res.initialBlast.kind === 'hypercube-all' ||
      res.initialBlast.kind === 'hypercube-convert';
    const hadSupernova =
      res.initialBlast.kind === 'supernova' || res.initialBlast.kind === 'hypercube-all';

    const points = calculateMatchScore({
      gemsCleared: clearedCells.length,
      cascade: this.cascade,
      level: this.level,
      multiplier: this.multiplier,
      specialsCreated: 0,
      specialsDetonated: 2 + expanded.triggeredSpecialsCount,
      speedBonus: this.speedStreak >= 3 ? this.speedStreak * 100 : 0,
      blazingActive: this.blazingTimer > 0,
    });

    const center = this.cellCenterPx(b.row, b.col);
    this.setupPendingClear({
      cells: clearedCells,
      spawnSpecials: [],
      blasts: allBlasts,
      scoreAwarded: points,
      hadHypercube,
      hadSupernova,
      centroid: center,
      duration: hadSupernova ? 0.36 : 0.3,
    });
  }

  private beginMatchGroupsClear(groups: ReturnType<typeof findMatchGroups>): void {
    this.cascade++;
    this.maxCascade = Math.max(this.maxCascade, this.cascade);

    const initialCells: GridCoord[] = [];
    const spawnSpecials: Array<{ coord: GridCoord; color: GemColor; special: GemSpecial }> = [];
    const spawnKeys = new Set<string>();

    let sumX = 0;
    let sumY = 0;

    for (const g of groups) {
      for (const c of g.cells) {
        initialCells.push(c);
        const px = this.cellCenterPx(c.row, c.col);
        sumX += px.x;
        sumY += px.y;
      }
      if (g.spawnSpecial !== 'none' && g.spawnAt) {
        const key = coordKey(g.spawnAt.row, g.spawnAt.col);
        if (!spawnKeys.has(key)) {
          spawnKeys.add(key);
          spawnSpecials.push({
            coord: g.spawnAt,
            color: g.color,
            special: g.spawnSpecial,
          });
        }
      }
    }

    // In Blitz Blazing Speed mode, every player match radiates a fiery 3x3 splash at centroid!
    const extraBlasts: BlastEvent[] = [];
    if (this.mode === 'blitz' && this.blazingTimer > 0 && this.cascade === 1 && groups[0]) {
      const origin = groups[0].cells[Math.floor(groups[0].cells.length / 2)];
      const splashTargets: GridCoord[] = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (inBounds(origin.row + dr, origin.col + dc)) {
            splashTargets.push({ row: origin.row + dr, col: origin.col + dc });
            initialCells.push({ row: origin.row + dr, col: origin.col + dc });
          }
        }
      }
      extraBlasts.push({
        kind: 'blazing-splash',
        origin,
        color: groups[0].color,
        targets: splashTargets,
        wave: 0,
      });
    }

    const expanded = expandDetonations(this.board, initialCells);
    const allBlasts = [...extraBlasts, ...expanded.blasts];
    const clearedCells = expanded.clearedCells;

    if (this.mode === 'blitz') {
      this.blitzMatchesTowardMult++;
      if (this.blitzMatchesTowardMult >= 6 && this.multiplier < 8) {
        this.blitzMatchesTowardMult = 0;
        this.multiplier++;
        this.fx.spawnCalloutBanner(`MULTIPLIER ×${this.multiplier}!`, this.cssSize * 0.5, this.cssSize * 0.28, '#fde68a');
        soundEngine.playSpecialCreate('flame');
      }
    }

    const speedBonus = this.cascade === 1 && this.speedStreak >= 3 ? (this.speedStreak - 1) * 100 : 0;
    const points = calculateMatchScore({
      gemsCleared: clearedCells.length,
      cascade: this.cascade,
      level: this.level,
      multiplier: this.multiplier,
      specialsCreated: spawnSpecials.length,
      specialsDetonated: expanded.triggeredSpecialsCount,
      speedBonus,
      blazingActive: this.blazingTimer > 0,
    });

    const hadHypercube = allBlasts.some(
      (b) => b.kind === 'hypercube-color' || b.kind === 'hypercube-all',
    );
    const hadSupernova =
      allBlasts.some((b) => b.kind === 'supernova') ||
      spawnSpecials.some((s) => s.special === 'supernova');

    const count = Math.max(1, initialCells.length);
    const centroid = {
      x: Math.max(this.cssSize * 0.16, Math.min(this.cssSize * 0.84, sumX / count)),
      y: Math.max(this.cssSize * 0.16, Math.min(this.cssSize * 0.84, sumY / count)),
    };

    soundEngine.playMatch(this.cascade, clearedCells.length);
    for (const sp of spawnSpecials) {
      if (sp.special !== 'none') {
        soundEngine.playSpecialCreate(sp.special);
      }
    }

    this.setupPendingClear({
      cells: clearedCells,
      spawnSpecials,
      blasts: allBlasts,
      scoreAwarded: points,
      hadHypercube,
      hadSupernova,
      centroid,
      duration: allBlasts.length > 0 ? 0.28 : CLEAR_DURATION,
    });
  }

  private setupPendingClear(params: {
    cells: GridCoord[];
    spawnSpecials: Array<{ coord: GridCoord; color: GemColor; special: GemSpecial }>;
    blasts: BlastEvent[];
    scoreAwarded: number;
    hadHypercube: boolean;
    hadSupernova: boolean;
    centroid: { x: number; y: number };
    duration: number;
  }): void {
    this.pendingClear = {
      ...params,
      timer: 0,
      firedWaves: new Set(),
    };
    this.phase = 'clearing';

    // Immediately trigger crisp white hit flash on all matched gems
    for (const c of params.cells) {
      const g = this.board[c.row][c.col];
      if (!g) continue;
      const v = this.visuals.get(g.id);
      if (v) v.flash = 1;
    }

    // Award points immediately for snappy dopamine readout
    this.score += params.scoreAwarded;
    this.levelScore += params.scoreAwarded;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.gemsCleared += params.cells.length;
    this.specialsCreated += params.spawnSpecials.length;

    const sub =
      this.cascade >= 2
        ? `×${this.cascade} CASCADE`
        : this.multiplier > 1
          ? `×${this.multiplier}`
          : '';
    this.fx.spawnScorePopup(
      `+${params.scoreAwarded.toLocaleString()}`,
      params.centroid.x,
      params.centroid.y,
      this.cascade >= 3 ? '#fde68a' : '#fff8e1',
      Math.min(1.45, 0.96 + (this.cascade - 1) * 0.12 + (params.hadSupernova ? 0.25 : 0)),
      sub,
    );

    const callout = getCalloutForEvent(
      this.cascade,
      params.cells.length,
      params.hadHypercube,
      params.hadSupernova,
    );
    if (callout) {
      this.fx.spawnCalloutBanner(
        callout,
        this.cssSize * 0.5,
        this.cssSize * 0.44,
        params.hadSupernova || this.cascade >= 5 ? '#fef08a' : '#f5df9f',
      );
    }

    // Weight-scaled hitstop & fire wave 0 blasts immediately
    this.fireBlastWave(0);
    if (params.hadSupernova) {
      this.hitstopTimer = 0.065;
      this.addTrauma(0.92);
      this.boardFlash = 0.55;
      this.boardFlashColor = '#fff7d6';
    } else if (params.hadHypercube) {
      this.hitstopTimer = 0.05;
      this.addTrauma(0.75);
      this.boardFlash = 0.36;
      this.boardFlashColor = '#e0f2fe';
    } else if (params.blasts.length > 0) {
      this.hitstopTimer = 0.036;
      this.addTrauma(0.55);
      this.boardFlash = 0.22;
      this.boardFlashColor = '#ffedd5';
    } else if (this.cascade >= 3) {
      this.addTrauma(Math.min(0.45, this.cascade * 0.09));
    }

    this.syncCanvasDataAttributes();
    this.emitHud(true);
  }

  private fireBlastWave(wave: number): void {
    const pc = this.pendingClear;
    if (!pc || pc.firedWaves.has(wave)) return;
    pc.firedWaves.add(wave);

    const waveBlasts = pc.blasts.filter((b) => b.wave === wave);
    for (const b of waveBlasts) {
      const originPx = this.cellCenterPx(b.origin.row, b.origin.col);
      const pal = GEM_PALETTES[b.color];

      if (b.kind === 'flame' || b.kind === 'flame-mega' || b.kind === 'blazing-splash') {
        const mega = b.kind === 'flame-mega';
        this.fx.spawnFlameBurst(originPx.x, originPx.y, this.cellSize, mega);
        soundEngine.playFlameExplosion(mega);
        this.addTrauma(mega ? 0.78 : b.kind === 'blazing-splash' ? 0.28 : 0.48);
      } else if (b.kind === 'star' || b.kind === 'star-double' || b.kind === 'supernova') {
        const isSuper = b.kind === 'supernova';
        const beamW = this.cellSize * (isSuper ? 0.62 : 0.42);
        const offsets = isSuper ? [-1, 0, 1] : [0];
        for (const off of offsets) {
          const r = b.origin.row + off;
          if (inBounds(r, 0)) {
            const y = this.cellCenterPx(r, 0).y;
            this.fx.spawnBeam(this.boardPad, y, this.cssSize - this.boardPad, y, pal.bright, beamW, false, 0.38);
          }
          const c = b.origin.col + off;
          if (inBounds(0, c)) {
            const x = this.cellCenterPx(0, c).x;
            this.fx.spawnBeam(x, this.boardPad, x, this.cssSize - this.boardPad, pal.bright, beamW, false, 0.38);
          }
        }
        if (b.kind === 'star-double') {
          const d = this.cssSize;
          this.fx.spawnBeam(originPx.x - d, originPx.y - d, originPx.x + d, originPx.y + d, '#fef08a', beamW * 0.78, false, 0.4);
          this.fx.spawnBeam(originPx.x - d, originPx.y + d, originPx.x + d, originPx.y - d, '#fef08a', beamW * 0.78, false, 0.4);
        }
        this.fx.spawnShockwave(originPx.x, originPx.y, this.cellSize * (isSuper ? 3.5 : 2.1), '#ffffff', 6, 0.36);
        soundEngine.playStarLaser(isSuper);
        this.addTrauma(isSuper ? 0.8 : 0.56);
      } else if (b.kind === 'hypercube-color' || b.kind === 'hypercube-convert') {
        for (const t of b.targets) {
          const tPx = this.cellCenterPx(t.row, t.col);
          this.fx.spawnBeam(originPx.x, originPx.y, tPx.x, tPx.y, pal.bright, Math.max(4, this.cellSize * 0.11), true, 0.38);
        }
        this.fx.spawnShockwave(originPx.x, originPx.y, this.cellSize * 3.8, pal.highlight, 8, 0.45);
        soundEngine.playHypercubeZap(false);
        this.addTrauma(0.62);
      } else if (b.kind === 'hypercube-all') {
        this.fx.spawnShockwave(originPx.x, originPx.y, this.cssSize * 0.9, '#ffffff', 12, 0.58);
        this.fx.spawnShockwave(originPx.x, originPx.y, this.cssSize * 0.72, '#fde68a', 8, 0.48);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.fx.spawnBeam(
            originPx.x,
            originPx.y,
            originPx.x + Math.cos(a) * this.cssSize,
            originPx.y + Math.sin(a) * this.cssSize,
            GEM_PALETTES[i % GEM_PALETTES.length].bright,
            Math.max(5, this.cellSize * 0.14),
            true,
            0.46,
          );
        }
        soundEngine.playHypercubeZap(true);
        this.addTrauma(0.95);
      }
    }
  }

  private stepClearing(dt: number): void {
    const pc = this.pendingClear;
    if (!pc) {
      this.phase = 'idle';
      return;
    }
    pc.timer += dt;
    const p = Math.min(1, pc.timer / pc.duration);

    if (p >= 0.25) {
      for (const b of pc.blasts) {
        if (b.wave >= 1) this.fireBlastWave(b.wave);
      }
    }

    // Shrink & pop matched gems smoothly
    const spawnKeySet = new Set(pc.spawnSpecials.map((s) => coordKey(s.coord.row, s.coord.col)));
    for (const c of pc.cells) {
      const g = this.board[c.row][c.col];
      if (!g) continue;
      const v = this.visuals.get(g.id);
      if (!v) continue;
      if (spawnKeySet.has(coordKey(c.row, c.col))) {
        const pulse = 1 + Math.sin(p * Math.PI) * 0.28;
        v.scaleX = pulse;
        v.scaleY = pulse;
        v.flash = 1 - p * 0.3;
      } else {
        const s = p < 0.28 ? 1 + (p / 0.28) * 0.18 : Math.max(0.01, 1.18 * (1 - (p - 0.28) / 0.72));
        v.scaleX = s;
        v.scaleY = s;
        v.alpha = Math.max(0, 1 - Math.pow(p, 1.4));
      }
    }

    if (p < 1) return;

    // Shatter particles & mutate board
    const spawnMap = new Map<string, { color: GemColor; special: GemSpecial }>();
    for (const sp of pc.spawnSpecials) {
      spawnMap.set(coordKey(sp.coord.row, sp.coord.col), { color: sp.color, special: sp.special });
    }

    for (const c of pc.cells) {
      const g = this.board[c.row][c.col];
      if (!g) continue;
      const px = this.cellCenterPx(c.row, c.col);
      const pal = GEM_PALETTES[g.color];
      const sp = spawnMap.get(coordKey(c.row, c.col));

      if (sp) {
        // Transform into the forged special gem right in place!
        g.special = sp.special;
        g.color = sp.color;
        const v = this.visuals.get(g.id);
        if (v) {
          v.scaleX = 1.38;
          v.scaleY = 1.38;
          v.alpha = 1;
          v.flash = 0.85;
          v.spawning = 1;
        }
        this.fx.spawnShockwave(px.x, px.y, this.cellSize * 1.15, pal.highlight, 4, 0.32);
        this.fx.spawnGemShatter(px.x, px.y, this.cellSize, pal.bright, '#ffffff', 8);
      } else {
        const shardCount = pc.cells.length > 20 ? 6 : 10;
        this.fx.spawnGemShatter(px.x, px.y, this.cellSize, pal.mid, pal.highlight, shardCount);
        this.visuals.delete(g.id);
        this.board[c.row][c.col] = null;
      }
    }

    this.pendingClear = null;
    this.preferredAnchors = [];

    // Apply gravity & refill
    const drops = applyGravityAndRefill(this.board);
    for (const d of drops) {
      if (d.isNew) {
        this.visuals.set(d.gemId, {
          x: d.col,
          y: d.fromRow,
          vy: 1.8,
          scaleX: 1,
          scaleY: 1,
          alpha: 1,
          flash: 0,
          landing: true,
          landBounce: 0,
          glintProgress: -1,
          spawning: 0,
        });
      } else {
        const v = this.visuals.get(d.gemId);
        if (v) {
          v.landing = true;
          v.vy = Math.max(v.vy, 1.4);
        }
      }
    }

    this.phase = 'falling';
    this.syncCanvasDataAttributes();
  }

  private stepFalling(dt: number): void {
    let anyMoving = false;

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const gem = this.board[r][c];
        if (!gem) continue;
        let v = this.visuals.get(gem.id);
        if (!v) {
          v = {
            x: c,
            y: r,
            vy: 0,
            scaleX: 1,
            scaleY: 1,
            alpha: 1,
            flash: 0,
            landing: false,
            landBounce: 0,
            glintProgress: -1,
            spawning: 0,
          };
          this.visuals.set(gem.id, v);
        }

        v.x = c;
        if (v.y < r) {
          v.vy = Math.min(MAX_FALL_SPEED, v.vy + GRAVITY_ACCEL * dt);
          v.y += v.vy * dt;
          if (v.y >= r) {
            const impact = Math.min(1, v.vy / 16);
            v.y = r;
            v.vy = 0;
            v.landing = false;
            // Subtle tactile lapidary squash-and-stretch on landing
            v.scaleX = 1 + impact * 0.16;
            v.scaleY = 1 - impact * 0.15;
            v.landBounce = impact;
            soundEngine.playGemLand(c, impact);
          } else {
            anyMoving = true;
          }
        } else {
          v.y = r;
          v.vy = 0;
          v.landing = false;
        }
      }
    }

    if (anyMoving) return;

    // Board settled — check for cascading matches!
    const groups = findMatchGroups(this.board);
    if (groups.length > 0) {
      this.beginMatchGroupsClear(groups);
      return;
    }

    // Check Blitz Last Hurrah chain or end of timer
    if (this.mode === 'blitz' && (this.lastHurrahActive || this.timeRemaining <= 0)) {
      this.triggerBlitzLastHurrah();
      return;
    }

    // Check Classic / Zen level-up portal warp!
    if (this.mode !== 'blitz' && this.levelScore >= this.levelTarget) {
      this.beginLevelWarp();
      return;
    }

    // Check legal moves remaining
    const moves = findValidMoves(this.board);
    if (moves.length === 0) {
      if (MODE_DEFINITIONS[this.mode].autoReshuffle) {
        this.phase = 'reshuffling';
        this.phaseTimer = 0;
        this.fx.spawnCalloutBanner('RESHUFFLING', this.cssSize * 0.5, this.cssSize * 0.48, '#f5df9f');
        soundEngine.playHint();
        return;
      } else {
        this.beginFinishBeat('no-moves', 'NO MORE MOVES');
        return;
      }
    }

    this.phase = 'idle';
    this.cascade = 0;
    this.idleTimer = 0;
    this.syncCanvasDataAttributes();
    this.emitHud(true);
  }

  private beginLevelWarp(): void {
    this.level++;
    this.levelScore = Math.max(0, this.levelScore - this.levelTarget);
    this.levelTarget = getLevelTargetScore(this.level, this.mode);
    this.phase = 'warping';
    this.phaseTimer = 0;
    this.warpProgress = 0;
    this.selected = null;
    this.activeHint = null;
    this.boardFlash = 0.55;
    this.boardFlashColor = '#fef3c7';
    this.fx.spawnCalloutBanner(`LEVEL ${this.level}`, this.cssSize * 0.5, this.cssSize * 0.46, '#fef08a');
    soundEngine.playLevelUp();
    this.emitHud(true);
  }

  private finishLevelWarp(): void {
    // Keep existing special gems when entering the new realm!
    this.board = reshuffleBoard(this.board);
    this.syncVisualsFromBoard(true);
    this.phase = 'falling';
    this.warpProgress = 0;
    this.syncCanvasDataAttributes();
    this.emitHud(true);
  }

  private triggerBlitzLastHurrah(): void {
    const specials = findRemainingSpecials(this.board);
    if (specials.length > 0) {
      if (!this.lastHurrahActive) {
        this.lastHurrahActive = true;
        this.fx.spawnCalloutBanner('LAST HURRAH!', this.cssSize * 0.5, this.cssSize * 0.4, '#fde68a');
        soundEngine.playLevelUp();
        this.emitHud(true);
      }
      // Detonate remaining specials for a glorious finale cascade!
      const expanded = expandDetonations(this.board, [specials[0]]);
      const originPx = this.cellCenterPx(specials[0].row, specials[0].col);
      const pts = calculateMatchScore({
        gemsCleared: expanded.clearedCells.length,
        cascade: Math.max(2, this.cascade + 1),
        level: this.level,
        multiplier: this.multiplier,
        specialsCreated: 0,
        specialsDetonated: expanded.triggeredSpecialsCount,
        speedBonus: 0,
        blazingActive: true,
      });
      this.cascade++;
      this.setupPendingClear({
        cells: expanded.clearedCells,
        spawnSpecials: [],
        blasts: expanded.blasts,
        scoreAwarded: pts,
        hadHypercube: expanded.blasts.some((b) => b.kind === 'hypercube-color'),
        hadSupernova: expanded.blasts.some((b) => b.kind === 'supernova'),
        centroid: originPx,
        duration: 0.32,
      });
      return;
    }

    this.beginFinishBeat('time-up', 'TIME UP!');
  }

  private beginFinishBeat(reason: GameOverReason, banner: string): void {
    this.finishReason = reason;
    this.phase = 'finishing';
    this.phaseTimer = 0;
    this.selected = null;
    this.activeHint = null;
    soundEngine.setUrgent(false);
    soundEngine.playGameOver();
    this.fx.spawnCalloutBanner(banner, this.cssSize * 0.5, this.cssSize * 0.46, '#f5df9f');
    this.syncCanvasDataAttributes();
    this.emitHud(true);
  }

  private completeGameOver(): void {
    this.isRunning = false;
    const realm = REALM_THEMES[(this.level - 1) % REALM_THEMES.length];
    const summary: RunSummary = {
      mode: this.mode,
      reason: this.finishReason,
      score: this.score,
      bestScore: this.bestScore,
      isNewBest: this.score > 0 && this.score >= this.bestScore,
      level: this.level,
      maxCascade: Math.max(1, this.maxCascade),
      gemsCleared: this.gemsCleared,
      specialsCreated: this.specialsCreated,
      movesMade: this.movesMade,
      realmName: realm.name,
    };
    this.callbacks.onGameOver(summary);
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private emitHud(force: boolean): void {
    const realmIndex = (this.level - 1) % REALM_THEMES.length;
    const roundedTime = Math.ceil(this.timeRemaining);
    const blazingActive = this.blazingTimer > 0;
    const hintKey = this.activeHint ? `${this.activeHint.a.row},${this.activeHint.a.col}` : '';
    const key = [
      this.mode,
      this.score,
      this.bestScore,
      this.level,
      this.levelScore,
      this.mode === 'blitz' ? roundedTime : 0,
      this.multiplier,
      this.cascade,
      this.maxCascade,
      this.gemsCleared,
      this.specialsCreated,
      this.speedStreak,
      blazingActive ? 1 : 0,
      this.lastHurrahActive ? 1 : 0,
      hintKey,
      this.phase === 'idle' ? 0 : 1,
    ].join('|');

    if (!force && key === this.lastHudEmitKey) return;
    this.lastHudEmitKey = key;

    this.callbacks.onHudChange({
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      level: this.level,
      levelProgress: Math.min(1, this.levelScore / Math.max(1, this.levelTarget)),
      levelScore: this.levelScore,
      levelTarget: this.levelTarget,
      timeRemaining: this.timeRemaining,
      multiplier: this.multiplier,
      cascade: this.cascade,
      maxCascade: this.maxCascade,
      gemsCleared: this.gemsCleared,
      specialsCreated: this.specialsCreated,
      speedStreak: this.speedStreak,
      blazingActive,
      lastHurrah: this.lastHurrahActive,
      realmIndex,
      realmName: REALM_THEMES[realmIndex].name,
      hintAvailable: this.phase === 'idle',
      activeHint: this.activeHint,
      movesMade: this.movesMade,
      isBusy: this.phase !== 'idle',
    });
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    const size = this.cssSize;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Trauma-squared camera shake
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      const maxOffset = Math.min(13, this.cellSize * 0.2);
      const ox = (Math.sin(this.elapsedTime * 71) + Math.cos(this.elapsedTime * 113)) * 0.5 * maxOffset * shake;
      const oy = (Math.cos(this.elapsedTime * 83) - Math.sin(this.elapsedTime * 97)) * 0.5 * maxOffset * shake;
      ctx.translate(ox, oy);
    }

    this.drawBoardSockets(ctx, size);

    // Clip falling intro/refill gems cleanly inside the board interior
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      this.boardPad - 1,
      this.boardPad - 1,
      size - this.boardPad * 2 + 2,
      size - this.boardPad * 2 + 2,
    );
    ctx.clip();

    if (this.board.length === BOARD_SIZE) {
      this.drawHintsAndSelectionUnderlay(ctx);
      this.drawGems(ctx);
    }

    // Level-up golden portal shimmer wave
    if (this.phase === 'warping') {
      const waveY = lerp(-size * 0.25, size * 1.25, easeInOutCubic(this.warpProgress));
      const g = ctx.createLinearGradient(0, waveY - size * 0.24, 0, waveY + size * 0.24);
      g.addColorStop(0, 'rgba(245, 223, 159, 0)');
      g.addColorStop(0.5, 'rgba(255, 248, 214, 0.72)');
      g.addColorStop(1, 'rgba(245, 223, 159, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Blazing Speed warm perimeter aura in Blitz mode
    if (this.blazingTimer > 0) {
      const pulse = 0.22 + Math.sin(this.elapsedTime * 10) * 0.09;
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse + 0.35})`;
      ctx.lineWidth = Math.max(4, this.cellSize * 0.12);
      ctx.strokeRect(
        this.boardPad + 2,
        this.boardPad + 2,
        size - this.boardPad * 2 - 4,
        size - this.boardPad * 2 - 4,
      );
    }

    ctx.restore();

    // Unclipped selection bracket & particles/popups so shards sparkle right over the bezel edge!
    this.drawSelectionBrackets(ctx);
    this.fx.render(ctx, size);

    // Subtle full-board impact flash on mega detonations
    if (this.boardFlash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.boardFlash * 0.45;
      ctx.fillStyle = this.boardFlashColor;
      ctx.fillRect(this.boardPad, this.boardPad, size - this.boardPad * 2, size - this.boardPad * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBoardSockets(ctx: CanvasRenderingContext2D, size: number): void {
    // Blit pre-rendered carved obsidian checkerboard in one single call
    ctx.drawImage(this.boardBgCanvas, 0, 0, size, size);

    // Lightweight hover warm velvet highlight on single hovered cell
    if (this.phase === 'idle' && this.hovered) {
      const x = this.boardPad + this.hovered.col * this.cellSize;
      const y = this.boardPad + this.hovered.row * this.cellSize;
      ctx.fillStyle = 'rgba(245, 223, 159, 0.095)';
      ctx.fillRect(x, y, this.cellSize, this.cellSize);
    }
  }

  private drawHintsAndSelectionUnderlay(ctx: CanvasRenderingContext2D): void {
    const cs = this.cellSize;

    // Selected gem warm gilded glow socket
    if (this.selected) {
      const px = this.cellCenterPx(this.selected.row, this.selected.col);
      const g = ctx.createRadialGradient(px.x, px.y, cs * 0.08, px.x, px.y, cs * 0.62);
      g.addColorStop(0, 'rgba(245, 223, 159, 0.36)');
      g.addColorStop(1, 'rgba(245, 223, 159, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px.x - cs * 0.62, px.y - cs * 0.62, cs * 1.24, cs * 1.24);
    }

    // Active Hint golden pulse on the two swappable sockets
    if (this.activeHint && this.phase === 'idle') {
      const pulse = 0.5 + Math.sin(this.elapsedTime * 6.5) * 0.5;
      const cells = [this.activeHint.a, this.activeHint.b];
      for (const cell of cells) {
        const x = this.boardPad + cell.col * cs;
        const y = this.boardPad + cell.row * cs;
        ctx.fillStyle = `rgba(245, 223, 159, ${0.14 + pulse * 0.16})`;
        ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
        ctx.strokeStyle = `rgba(255, 240, 184, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(x + 3, y + 3, cs - 6, cs - 6);
      }

      // Subtle connecting arrow bar between hinted pair
      const pA = this.cellCenterPx(this.activeHint.a.row, this.activeHint.a.col);
      const pB = this.cellCenterPx(this.activeHint.b.row, this.activeHint.b.col);
      const midX = (pA.x + pB.x) * 0.5;
      const midY = (pA.y + pB.y) * 0.5;
      drawSparkleStar(ctx, midX, midY, cs * (0.14 + pulse * 0.08), '#fef08a', 0.9);
    }
  }

  private drawGems(ctx: CanvasRenderingContext2D): void {
    const cs = this.cellSize;
    const drawSize = cs * 0.94;
    const warpShrink =
      this.phase === 'warping'
        ? Math.max(0.25, 1 - Math.sin(this.warpProgress * Math.PI) * 0.55)
        : 1;
    const reshuffleFade =
      this.phase === 'reshuffling'
        ? Math.max(0.15, 1 - Math.sin((this.phaseTimer / RESHUFFLE_DURATION) * Math.PI) * 0.85)
        : 1;

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const gem = this.board[r][c];
        if (!gem) continue;
        const v = this.visuals.get(gem.id);
        const gx = v ? v.x : c;
        const gy = v ? v.y : r;
        const cx = this.boardPad + (gx + 0.5) * cs;
        const cy = this.boardPad + (gy + 0.5) * cs;

        const isSelected =
          this.phase === 'idle' &&
          this.selected !== null &&
          this.selected.row === r &&
          this.selected.col === c;
        const selectPulse = isSelected ? 1.07 + Math.sin(this.elapsedTime * 8.5) * 0.035 : 1;

        const sx = (v ? v.scaleX : 1) * selectPulse * warpShrink;
        const sy = (v ? v.scaleY : 1) * selectPulse * warpShrink;
        const alpha = (v ? v.alpha : 1) * reshuffleFade;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);

        if (gem.special === 'hypercube') {
          drawHypercube(ctx, 0, 0, drawSize, this.elapsedTime);
        } else {
          const sprite = this.atlas.getSprite(gem.color);
          if (sprite) {
            ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
          }

          // Animated specular sweep glint across idle gems
          if (v && v.glintProgress >= 0 && v.glintProgress <= 1) {
            this.drawGlintSweep(ctx, drawSize * 0.42, v.glintProgress);
          }

          // Special gem overlays (Flame / Star / Supernova)
          if (gem.special === 'flame' || gem.special === 'star' || gem.special === 'supernova') {
            drawSpecialOverlay(ctx, gem.special, 0, 0, drawSize, this.elapsedTime);
          }
        }

        // White impact flash during match clearing or forging
        if (v && v.flash > 0.02) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, v.flash * 0.72 * alpha);
          const fGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, drawSize * 0.44);
          fGrad.addColorStop(0, '#ffffff');
          fGrad.addColorStop(0.7, 'rgba(255, 250, 224, 0.7)');
          fGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.arc(0, 0, drawSize * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }

  private drawGlintSweep(ctx: CanvasRenderingContext2D, r: number, t: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pos = lerp(-r * 1.1, r * 1.1, t);
    const alpha = Math.sin(t * Math.PI) * 0.82;
    drawSparkleStar(ctx, pos * 0.65, pos * 0.52 - r * 0.12, r * 0.36 * Math.sin(t * Math.PI), '#ffffff', alpha);
    ctx.restore();
  }

  private drawSelectionBrackets(ctx: CanvasRenderingContext2D): void {
    const cs = this.cellSize;

    const drawCornerBracket = (
      row: number,
      col: number,
      color: string,
      thickness: number,
      inset: number,
    ) => {
      const x = this.boardPad + col * cs + inset;
      const y = this.boardPad + row * cs + inset;
      const w = cs - inset * 2;
      const len = Math.max(8, cs * 0.24);

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      // Top-left
      ctx.moveTo(x, y + len);
      ctx.lineTo(x, y);
      ctx.lineTo(x + len, y);
      // Top-right
      ctx.moveTo(x + w - len, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + len);
      // Bottom-right
      ctx.moveTo(x + w, y + w - len);
      ctx.lineTo(x + w, y + w);
      ctx.lineTo(x + w - len, y + w);
      // Bottom-left
      ctx.moveTo(x + len, y + w);
      ctx.lineTo(x, y + w);
      ctx.lineTo(x, y + w - len);
      ctx.stroke();
      ctx.restore();
    };

    if (this.keyboardActive && this.phase === 'idle') {
      drawCornerBracket(
        this.keyboardCursor.row,
        this.keyboardCursor.col,
        'rgba(244, 234, 213, 0.72)',
        2,
        2,
      );
    }

    if (this.selected && this.phase === 'idle') {
      const pulse = Math.sin(this.elapsedTime * 8) * 1.8;
      drawCornerBracket(this.selected.row, this.selected.col, '#fef08a', 3, 2 + pulse * 0.5);
    }
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
