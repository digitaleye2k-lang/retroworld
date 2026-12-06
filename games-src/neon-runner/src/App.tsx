/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ComicIntro } from './components/ComicIntro';
import { GameHUD } from './components/GameHUD';
import { DeathModal, PauseModal, VictoryModal } from './components/GameOverlays';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { neonAudio } from './game/audio';
import { GameEngine, InputState } from './game/engine';
import { renderGame } from './game/renderer';
import { rwBridge } from './rwBridge';
import { GameScreenState, GameSettings, HudSnapshot } from './game/types';

const INITIAL_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  screenShake: true,
  showTouchControls: false,
};

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('TITLE');
  const [settings, setSettings] = useState<GameSettings>(() => {
    const isTouch = typeof window !== 'undefined' && 'ontouchstart' in window;
    return { ...INITIAL_SETTINGS, showTouchControls: isTouch };
  });
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const screenRef = useRef<GameScreenState>('TITLE');
  screenRef.current = screen;

  // Held & edge-triggered input refs
  const heldKeysRef = useRef<Set<string>>(new Set());
  const virtualHoldRef = useRef({ left: false, right: false, down: false, jump: false });
  const queuedActionsRef = useRef({
    jump: false,
    dash: false,
    light: false,
    heavy: false,
    gravity: false,
    blast: false,
    crescent: false,
  });

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    neonAudio.configure(next.sfxEnabled, next.musicEnabled);
    engineRef.current?.updateSettings(next);
    if (next.musicEnabled && screenRef.current === 'PLAYING') {
      neonAudio.startMusic();
    }
  }, []);

  const startIntro = useCallback(() => {
    neonAudio.unlock();
    neonAudio.configure(settings.sfxEnabled, settings.musicEnabled);
    setScreen('INTRO');
    if (settings.musicEnabled) {
      neonAudio.startMusic(true);
    }
  }, [settings]);

  const startNewGame = useCallback(() => {
    neonAudio.unlock();
    neonAudio.configure(settings.sfxEnabled, settings.musicEnabled);
    const engine = new GameEngine(settings);
    engineRef.current = engine;
    neonAudio.setMood({ dead: false, paused: false, hpRatio: 1, boss: false });
    rwBridge.start();
    setHud(engine.getHudSnapshot());
    setScreen('PLAYING');
    if (settings.musicEnabled) {
      neonAudio.startMusic(false);
    }
  }, [settings]);

  const handleResume = useCallback(() => {
    if (screenRef.current !== 'PAUSED') return;
    setScreen('PLAYING');
    neonAudio.setMood({ paused: false });
    if (settings.musicEnabled) {
      neonAudio.startMusic();
    }
  }, [settings.musicEnabled]);

  const handlePause = useCallback(() => {
    if (screenRef.current === 'PLAYING') {
      setScreen('PAUSED');
      neonAudio.setMood({ paused: true });
    } else if (screenRef.current === 'PAUSED') {
      handleResume();
    }
  }, [handleResume]);

  const handleRetryCheckpoint = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.respawnAtCheckpoint();
    neonAudio.setMood({ dead: false, paused: false, hpRatio: 1 });
    setHud(engine.getHudSnapshot());
    setScreen('PLAYING');
    if (settings.musicEnabled) {
      neonAudio.startMusic();
    }
  }, [settings.musicEnabled]);

  const handleMainMenu = useCallback(() => {
    neonAudio.stopMusic();
    neonAudio.setMood({ dead: false, paused: false, hpRatio: 1, boss: false });
    setScreen('TITLE');
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (screenRef.current === 'PLAYING' || screenRef.current === 'PAUSED') {
          handlePause();
        }
        return;
      }

      if (screenRef.current !== 'PLAYING') return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
          queuedActionsRef.current.jump = true;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          queuedActionsRef.current.dash = true;
        }
        if (e.code === 'KeyJ') {
          queuedActionsRef.current.light = true;
        }
        if (e.code === 'KeyK') {
          queuedActionsRef.current.heavy = true;
        }
        if (e.code === 'KeyE') {
          queuedActionsRef.current.gravity = true;
        }
        if (e.code === 'KeyF' || e.code === 'KeyQ') {
          queuedActionsRef.current.blast = true;
        }
        if (e.code === 'KeyL') {
          queuedActionsRef.current.crescent = true;
        }
      }

      heldKeysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePause]);

  // 60 FPS Canvas Game Loop
  useEffect(() => {
    if (screen === 'TITLE' || screen === 'INTRO') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      const engine = engineRef.current;
      if (canvas && engine) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const displayW = canvas.clientWidth;
        const displayH = canvas.clientHeight;
        if (canvas.width !== Math.floor(displayW * dpr) || canvas.height !== Math.floor(displayH * dpr)) {
          canvas.width = Math.floor(displayW * dpr);
          canvas.height = Math.floor(displayH * dpr);
        }

        // Virtual logical scale so level verticality (760px) fits any desktop/laptop cleanly
        const logicalH = 720;
        const scale = displayH / logicalH;
        const logicalW = displayW / Math.max(0.4, scale);

        if (screenRef.current === 'PLAYING') {
          const keys = heldKeysRef.current;
          const vHold = virtualHoldRef.current;
          const q = queuedActionsRef.current;

          const input: InputState = {
            left: keys.has('KeyA') || keys.has('ArrowLeft') || vHold.left,
            right: keys.has('KeyD') || keys.has('ArrowRight') || vHold.right,
            up: keys.has('KeyW') || keys.has('ArrowUp'),
            down: keys.has('KeyS') || keys.has('ArrowDown') || vHold.down,
            jumpPressed: q.jump,
            jumpHeld:
              keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp') || vHold.jump,
            dashPressed: q.dash,
            lightAttackPressed: q.light,
            heavyAttackPressed: q.heavy,
            gravityFlipPressed: q.gravity,
            gravityBlastPressed: q.blast,
            crescentSlashPressed: q.crescent,
          };

          // Clear single-frame edge triggers
          q.jump = false;
          q.dash = false;
          q.light = false;
          q.heavy = false;
          q.gravity = false;
          q.blast = false;
          q.crescent = false;

          engine.step(dt, input, logicalW, logicalH);
          neonAudio.setMood({
            hpRatio: engine.player.hp / Math.max(1, engine.player.maxHp),
            boss: !!engine.boss.active && !engine.boss.defeated,
            dead: engine.status === 'dead',
          });

          if (engine.status === 'dead' && engine.deathDelayTimer > 0.65) {
            neonAudio.setMood({ dead: true });
            rwBridge.finish(engine.score, false);
            setScreen('GAME_OVER');
          } else if (engine.status === 'victory') {
            neonAudio.stopMusic();
            rwBridge.finish(engine.score, true);
            setHud(engine.getHudSnapshot());
            setScreen('VICTORY');
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr * scale, dpr * scale);
          renderGame(ctx, engine, logicalW, logicalH);
          ctx.restore();
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.05) {
          hudSyncAccum = 0;
          setHud(engine.getHudSnapshot());
          rwBridge.score(engine.score);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [screen]);

  const handleTouchHold = useCallback((action: 'left' | 'right' | 'down' | 'jump', held: boolean) => {
    virtualHoldRef.current[action] = held;
  }, []);

  const handleTouchTap = useCallback(
    (action: 'jump' | 'dash' | 'light' | 'heavy' | 'gravity' | 'blast' | 'crescent') => {
      queuedActionsRef.current[action] = true;
    },
    []
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070711]">
      {screen === 'TITLE' ? (
        <TitleScreen
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onPlay={startIntro}
        />
      ) : screen === 'INTRO' ? (
        <ComicIntro onComplete={startNewGame} />
      ) : (
        <>
          <canvas ref={canvasRef} className="block w-full h-full" />

          {hud && <GameHUD hud={hud} onPause={handlePause} />}

          {/* Subtle bottom-left control strip on desktop */}
          {screen === 'PLAYING' && !settings.showTouchControls && (
            <div className="pointer-events-none fixed bottom-3 left-4 z-10 hidden sm:flex items-center gap-2.5 bg-[#0c091a]/85 px-3 py-1.5 text-[11px] font-mono-num text-slate-300 border border-white/10">
              <span>A/D Move</span>
              <span>·</span>
              <span>SPACE Jump x2</span>
              <span>·</span>
              <span>SHIFT Dash</span>
              <span>·</span>
              <span>J / K / W+J / S+K Attacks</span>
              <span>·</span>
              <span className="text-[#f43f8e] font-bold">L Slash</span>
              <span>·</span>
              <span className="text-[#22d3ee] font-bold">E Flip</span>
              <span>·</span>
              <span className="text-[#f43f8e] font-bold">F Blast</span>
            </div>
          )}

          {screen === 'PLAYING' && settings.showTouchControls && (
            <TouchControls onKeyHold={handleTouchHold} onActionTap={handleTouchTap} />
          )}

          {screen === 'PAUSED' && (
            <PauseModal
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResume={handleResume}
              onRestartCheckpoint={handleRetryCheckpoint}
              onRestartLevel={startNewGame}
              onMainMenu={handleMainMenu}
            />
          )}

          {screen === 'GAME_OVER' && (
            <DeathModal
              onRetryCheckpoint={handleRetryCheckpoint}
              onRestartLevel={startNewGame}
              onMainMenu={handleMainMenu}
            />
          )}

          {screen === 'VICTORY' && hud && (
            <VictoryModal hud={hud} onPlayAgain={startNewGame} onMainMenu={handleMainMenu} />
          )}
        </>
      )}
    </main>
  );
}
