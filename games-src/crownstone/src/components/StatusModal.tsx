import React from 'react';
import { MODE_DEFINITIONS, RunSummary } from '../game/types';

interface PauseModalProps {
  mode: 'classic' | 'blitz' | 'zen';
  score: number;
  level: number;
  gemsCleared: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  mode,
  score,
  level,
  gemsCleared,
  onResume,
  onRestart,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060b]/82 px-4"
    >
      <div className="brass-panel w-full max-w-[400px] rounded-lg p-7 text-center">
        <div className="text-xs font-semibold tracking-[0.18em] text-[#b8a580]">
          {MODE_DEFINITIONS[mode].label.toUpperCase()} MODE
        </div>
        <h2
          id="pause-heading"
          className="mt-1.5 font-display text-3xl font-bold tracking-[0.12em] text-[#f5df9f]"
        >
          PAUSED
        </h2>

        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-[#d4a84f]/25 py-4 tabular-nums">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">SCORE</div>
            <div className="mt-1 font-display text-lg font-bold text-[#fff6da]">
              {score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">LEVEL</div>
            <div className="mt-1 font-display text-lg font-bold text-[#f5df9f]">{level}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">GEMS</div>
            <div className="mt-1 font-display text-lg font-bold text-[#f4ead5]">{gemsCleared}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="cta-royal min-h-[48px] w-full rounded-md px-6 py-3 font-display text-sm font-bold tracking-[0.16em] whitespace-nowrap cursor-pointer"
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="btn-vault min-h-[44px] w-full rounded-md px-6 py-2.5 text-sm font-semibold tracking-[0.06em] whitespace-nowrap cursor-pointer"
          >
            Restart Game
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="btn-vault min-h-[44px] w-full rounded-md px-6 py-2.5 text-sm font-semibold tracking-[0.06em] text-[#c7b899] whitespace-nowrap cursor-pointer"
          >
            Back to Title
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function GameOverModal({
  summary,
  onPlayAgain,
  onReturnTitle,
}: GameOverModalProps) {
  const headline = summary.reason === 'time-up' ? 'TIME COMPLETE' : 'NO MORE MOVES';
  const modeLabel = MODE_DEFINITIONS[summary.mode].label;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060b]/84 px-4"
    >
      <div className="brass-panel w-full max-w-[440px] rounded-lg p-7 sm:p-8 text-center">
        <div className="text-xs font-semibold tracking-[0.18em] text-[#dfb867]">
          {summary.isNewBest ? `NEW ${modeLabel.toUpperCase()} RECORD` : `${modeLabel.toUpperCase()} · ${summary.realmName.toUpperCase()}`}
        </div>
        <h2
          id="gameover-heading"
          className="mt-1.5 font-display text-3xl font-bold tracking-[0.1em] text-[#fff6da]"
        >
          {headline}
        </h2>

        <div className="mt-5">
          <div className="text-[11px] font-semibold tracking-[0.16em] text-[#a89777]">
            FINAL SCORE
          </div>
          <div className="hud-numeral mt-1 font-display text-5xl font-bold text-[#f5df9f]">
            {summary.score.toLocaleString()}
          </div>
          <div className="mt-1.5 text-xs text-[#b8a580] tabular-nums">
            Best {summary.bestScore.toLocaleString()}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-[#d4a84f]/25 py-4 tabular-nums">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">LEVEL</div>
            <div className="mt-1 font-display text-xl font-bold text-[#f4ead5]">
              {summary.level}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">MAX CHAIN</div>
            <div className="mt-1 font-display text-xl font-bold text-[#f4ead5]">
              ×{summary.maxCascade}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">GEMS</div>
            <div className="mt-1 font-display text-xl font-bold text-[#f4ead5]">
              {summary.gemsCleared}
            </div>
          </div>
        </div>

        <div className="mt-3 text-xs text-[#a89777] tabular-nums">
          {summary.specialsCreated} special jewels forged · {summary.movesMade} moves
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="cta-royal min-h-[50px] w-full rounded-md px-6 py-3 font-display text-sm font-bold tracking-[0.16em] whitespace-nowrap cursor-pointer"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="btn-vault min-h-[44px] w-full rounded-md px-6 py-2.5 text-sm font-semibold tracking-[0.06em] text-[#c7b899] whitespace-nowrap cursor-pointer"
          >
            Back to Title
          </button>
        </div>
      </div>
    </div>
  );
}
