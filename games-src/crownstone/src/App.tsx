import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { BoardController } from './game/boardController';
import { getLevelTargetScore } from './game/engine';
import {
  AudioState,
  BEST_SCORE_STORAGE_KEY,
  GameMode,
  HudSnapshot,
  REALM_THEMES,
  RunSummary,
  ScreenState,
} from './game/types';

function loadBestScores(): Record<GameMode, number> {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<GameMode, number>>;
      return {
        classic: Number(parsed.classic) || 0,
        blitz: Number(parsed.blitz) || 0,
        zen: Number(parsed.zen) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { classic: 0, blitz: 0, zen: 0 };
}

function saveBestScores(scores: Record<GameMode, number>): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // ignore storage errors
  }
}

function parseInitialParams(): { autostart: boolean; mode: GameMode } {
  if (typeof window === 'undefined') return { autostart: false, mode: 'classic' };
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  const mode: GameMode =
    modeParam === 'blitz' || modeParam === 'zen' || modeParam === 'classic'
      ? modeParam
      : 'classic';
  const autostart = params.get('autostart') === '1' || params.get('autostart') === 'true';
  return { autostart, mode };
}

function makeInitialHud(mode: GameMode, bestScore: number): HudSnapshot {
  return {
    mode,
    score: 0,
    bestScore,
    level: 1,
    levelProgress: 0,
    levelScore: 0,
    levelTarget: getLevelTargetScore(1, mode),
    timeRemaining: mode === 'blitz' ? 60 : 0,
    multiplier: 1,
    cascade: 0,
    maxCascade: 0,
    gemsCleared: 0,
    specialsCreated: 0,
    speedStreak: 0,
    blazingActive: false,
    lastHurrah: false,
    realmIndex: 0,
    realmName: REALM_THEMES[0].name,
    hintAvailable: false,
    activeHint: null,
    movesMade: 0,
    isBusy: true,
  };
}

export default function App() {
  const initialRef = useRef(parseInitialParams());
  const [screen, setScreen] = useState<ScreenState>(() =>
    initialRef.current.autostart ? 'playing' : 'title',
  );
  const [selectedMode, setSelectedMode] = useState<GameMode>(initialRef.current.mode);
  const [bestScores, setBestScores] = useState<Record<GameMode, number>>(loadBestScores);
  const [audio, setAudio] = useState<AudioState>(() => soundEngine.getState());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeInitialHud(initialRef.current.mode, loadBestScores()[initialRef.current.mode]),
  );
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<BoardController | null>(null);
  const desktopBarRef = useRef<HTMLDivElement | null>(null);
  const desktopGhostRef = useRef<HTMLDivElement | null>(null);
  const mobileBarRef = useRef<HTMLDivElement | null>(null);

  const screenRef = useRef<ScreenState>(screen);
  const modeRef = useRef<GameMode>(selectedMode);
  const bestScoresRef = useRef<Record<GameMode, number>>(bestScores);

  screenRef.current = screen;
  modeRef.current = selectedMode;
  bestScoresRef.current = bestScores;

  // Mirror state machine to document.body.dataset.state immediately
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  const handleBarUpdate = useCallback((ratio: number) => {
    const t = `scaleX(${ratio.toFixed(4)})`;
    if (desktopBarRef.current) desktopBarRef.current.style.transform = t;
    if (desktopGhostRef.current) desktopGhostRef.current.style.transform = t;
    if (mobileBarRef.current) mobileBarRef.current.style.transform = t;
  }, []);

  const handleHudChange = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
    if (snapshot.score > bestScoresRef.current[snapshot.mode]) {
      const updated = { ...bestScoresRef.current, [snapshot.mode]: snapshot.score };
      bestScoresRef.current = updated;
      setBestScores(updated);
      saveBestScores(updated);
    }
  }, []);

  const handleGameOver = useCallback((summary: RunSummary) => {
    document.body.dataset.state = 'gameover';
    soundEngine.stopMusic();
    if (summary.score > bestScoresRef.current[summary.mode]) {
      const updated = { ...bestScoresRef.current, [summary.mode]: summary.score };
      bestScoresRef.current = updated;
      setBestScores(updated);
      saveBestScores(updated);
    }
    setRunSummary(summary);
    setScreen('gameover');
  }, []);

  // Mount Canvas2D BoardController once so HUD updates never tear down the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const controller = new BoardController(canvas, {
      onHudChange: handleHudChange,
      onGameOver: handleGameOver,
      onBarUpdate: handleBarUpdate,
    });
    controllerRef.current = controller;

    if (initialRef.current.autostart) {
      document.body.dataset.state = 'playing';
      const mode = initialRef.current.mode;
      controller.startNewGame(mode, bestScoresRef.current[mode]);
      soundEngine.startMusic(mode, false);
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
      soundEngine.stopMusic();
    };
  }, [handleBarUpdate, handleGameOver, handleHudChange]);

  const startGame = useCallback((modeOverride?: GameMode) => {
    const mode = modeOverride ?? modeRef.current;
    // Blur any focused DOM control before gameplay starts
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setSelectedMode(mode);
    setRunSummary(null);
    setScreen('playing');

    soundEngine.playButtonClick();
    soundEngine.startMusic(mode);

    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.startNewGame(mode, bestScoresRef.current[mode]);
      requestAnimationFrame(() => ctrl.handleResize());
    }
  }, []);

  const pauseGame = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    document.body.dataset.state = 'paused';
    setScreen('paused');
    controllerRef.current?.setPaused(true);
    soundEngine.setPaused(true);
    soundEngine.playButtonClick();
  }, []);

  const resumeGame = useCallback(() => {
    if (screenRef.current !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setScreen('playing');
    controllerRef.current?.setPaused(false);
    soundEngine.setPaused(false);
    soundEngine.playButtonClick();
  }, []);

  const returnToTitle = useCallback(() => {
    document.body.dataset.state = 'title';
    setScreen('title');
    setRunSummary(null);
    controllerRef.current?.stop();
    soundEngine.stopMusic();
    soundEngine.playButtonClick();
  }, []);

  const handleSelectMode = useCallback((mode: GameMode) => {
    setSelectedMode(mode);
    soundEngine.playSelect();
  }, []);

  const handleToggleMute = useCallback(() => {
    setAudio(soundEngine.toggleMute());
  }, []);

  const handleToggleMusic = useCallback(() => {
    setAudio(soundEngine.toggleMusic());
  }, []);

  const handleToggleSfx = useCallback(() => {
    setAudio(soundEngine.toggleSfx());
  }, []);

  const handleHint = useCallback(() => {
    controllerRef.current?.requestHint();
  }, []);

  // Unified window keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key;
      const lower = key.toLowerCase();
      const current = screenRef.current;

      if (lower === 'm') {
        e.preventDefault();
        setAudio(soundEngine.toggleMute());
        return;
      }

      if (current === 'title') {
        if (key === 'Enter' || key === ' ') {
          e.preventDefault();
          startGame();
        } else if (key === 'ArrowLeft' || lower === 'a') {
          const order: GameMode[] = ['classic', 'blitz', 'zen'];
          const next = order[(order.indexOf(modeRef.current) + order.length - 1) % order.length];
          setSelectedMode(next);
          soundEngine.playSelect();
        } else if (key === 'ArrowRight' || lower === 'd') {
          const order: GameMode[] = ['classic', 'blitz', 'zen'];
          const next = order[(order.indexOf(modeRef.current) + 1) % order.length];
          setSelectedMode(next);
          soundEngine.playSelect();
        }
        return;
      }

      if (current === 'playing') {
        if (key === 'Escape' || lower === 'p') {
          e.preventDefault();
          pauseGame();
          return;
        }
        if (lower === 'h') {
          e.preventDefault();
          controllerRef.current?.requestHint();
          return;
        }
        if (lower === 'r') {
          e.preventDefault();
          startGame(modeRef.current);
          return;
        }
        if (controllerRef.current?.handleKeyDown(key)) {
          e.preventDefault();
        }
        return;
      }

      if (current === 'paused') {
        if (key === 'Escape' || lower === 'p') {
          e.preventDefault();
          resumeGame();
        } else if (lower === 'r') {
          e.preventDefault();
          startGame(modeRef.current);
        }
        return;
      }

      if (current === 'gameover') {
        if (key === 'Enter' || key === ' ') {
          e.preventDefault();
          startGame(modeRef.current);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pauseGame, resumeGame, startGame]);

  const activeRealm = REALM_THEMES[hud.realmIndex] ?? REALM_THEMES[0];

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#080a10] text-[#f4ead5]"
      style={{ background: activeRealm.fallbackGradient }}
    >
      {/* Crossfading Realm Backdrops during Gameplay */}
      <div aria-hidden="true" data-cam="bg" className="pointer-events-none fixed inset-0 overflow-hidden" style={{ transformOrigin: '50% 50%', willChange: 'transform, filter' }}>
        {/* Crossfading Realm Backdrops: only render active realm + avoid hidden full-res image overdraw */}
        {REALM_THEMES.map((realm, idx) => {
          const visible = screen !== 'title' && idx === hud.realmIndex;
          if (!visible || failedImages[realm.id]) return null;
          return (
            <img
              key={realm.id}
              src={realm.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setFailedImages((prev) => ({ ...prev, [realm.id]: true }))}
              className={`absolute inset-0 h-full w-full object-cover object-center opacity-90 select-none ${realm.imageScaleClass}`}
            />
          );
        })}
        {/* Soft vignette keeping maximum gem contrast in center */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 82% at 54% 50%, rgba(7, 9, 16, 0.25) 0%, rgba(6, 8, 14, 0.72) 100%)',
          }}
        />
        {/* Urgent red peripheral vignette when Blitz timer <= 10s */}
        {screen === 'playing' &&
          hud.mode === 'blitz' &&
          hud.timeRemaining <= 10 &&
          hud.timeRemaining > 0 &&
          !hud.lastHurrah && (
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{
                boxShadow: 'inset 0 0 110px rgba(220, 38, 38, 0.45)',
              }}
            />
          )}
      </div>

      {/* Camera flash overlay (coloured screen flashes on big moments) */}
      <div aria-hidden="true" data-cam="flash" className="pointer-events-none fixed inset-0 z-20 opacity-0 mix-blend-screen" />

      {/* Main Playfield Shell (kept mounted so Canvas2D never tears down) */}
      <div
        data-cam="stage"
        className={`relative z-10 flex h-full w-full flex-col lg:flex-row items-center justify-start lg:justify-center gap-2 lg:gap-8 px-2 pb-3 lg:px-10 lg:py-6 ${
          screen === 'title' ? 'invisible pointer-events-none' : 'visible'
        }`}
      >
        <GameHud
          hud={hud}
          audio={audio}
          desktopBarRef={desktopBarRef}
          desktopGhostRef={desktopGhostRef}
          mobileBarRef={mobileBarRef}
          onHint={handleHint}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onToggleMute={handleToggleMute}
          onPause={pauseGame}
          onRestart={() => startGame(selectedMode)}
        />

        {/* Hero 8x8 Gemstone Board Container (isolated sibling for canvas stability) */}
        <div className="relative flex flex-1 lg:flex-none w-full lg:w-auto items-center justify-center min-h-0">
          <div
            className="brass-bezel-frame relative rounded-lg p-1.5 sm:p-2"
            style={{
              width: 'min(calc(100vw - 20px), calc(100dvh - 120px), 748px)',
              height: 'min(calc(100vw - 20px), calc(100dvh - 120px), 748px)',
            }}
          >
            {/* Subtle ornate corner brass studs */}
            <span aria-hidden="true" className="pointer-events-none absolute -top-1 -left-1 h-2.5 w-2.5 rotate-45 border border-[#f5df9f]/70 bg-[#6b4e1e]" />
            <span aria-hidden="true" className="pointer-events-none absolute -top-1 -right-1 h-2.5 w-2.5 rotate-45 border border-[#f5df9f]/70 bg-[#6b4e1e]" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 -left-1 h-2.5 w-2.5 rotate-45 border border-[#f5df9f]/70 bg-[#6b4e1e]" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 -right-1 h-2.5 w-2.5 rotate-45 border border-[#f5df9f]/70 bg-[#6b4e1e]" />

            <div className="h-full w-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                data-testid="gem-board-canvas"
                aria-label="8 by 8 gemstone match-3 board"
                className="block rounded-sm cursor-pointer touch-none"
              />
            </div>
          </div>
        </div>

        {/* Quiet unboxed mobile summary & crafting strip balancing vertical rhythm */}
        <div className="lg:hidden w-full max-w-[540px] shrink-0 px-3 pb-2 text-center space-y-1.5 text-xs text-[#bfb091] tabular-nums">
          <div className="flex items-center justify-center gap-2.5 text-[#d8cbb0]">
            <span>{hud.mode === 'blitz' ? `Multiplier ×${hud.multiplier}` : `Best ${hud.bestScore.toLocaleString()}`}</span>
            <span aria-hidden="true" className="text-[#a67c33]">·</span>
            <span>
              {hud.mode === 'blitz'
                ? hud.blazingActive
                  ? 'Blazing Speed Active'
                  : `Streak ${hud.speedStreak}/5`
                : `Goal ${hud.levelTarget.toLocaleString()}`}
            </span>
            <span aria-hidden="true" className="text-[#a67c33]">·</span>
            <span>Chain ×{Math.max(1, hud.maxCascade)}</span>
          </div>
          <div className="text-[11px] text-[#9f8f70]">
            4 in row Flame · L/T Star · 5 in row Hypercube
          </div>
        </div>
      </div>

      {/* Title Screen Overlay */}
      {screen === 'title' && (
        <TitleScreen
          selectedMode={selectedMode}
          bestScores={bestScores}
          onSelectMode={handleSelectMode}
          onStart={() => startGame()}
        />
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <PauseModal
          mode={hud.mode}
          score={hud.score}
          level={hud.level}
          gemsCleared={hud.gemsCleared}
          onResume={resumeGame}
          onRestart={() => startGame(selectedMode)}
          onReturnTitle={returnToTitle}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          onPlayAgain={() => startGame(runSummary.mode)}
          onReturnTitle={returnToTitle}
        />
      )}
    </div>
  );
}
