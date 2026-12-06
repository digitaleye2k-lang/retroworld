import React from 'react';
import { AudioState, HudSnapshot, MODE_DEFINITIONS } from '../game/types';
import {
  IconHint,
  IconMusic,
  IconPause,
  IconRestart,
  IconSfx,
  IconVolume,
  SpecialGemGlyph,
} from './CrownstoneLogo';

interface GameHudProps {
  hud: HudSnapshot;
  audio: AudioState;
  desktopBarRef: React.RefObject<HTMLDivElement | null>;
  desktopGhostRef: React.RefObject<HTMLDivElement | null>;
  mobileBarRef: React.RefObject<HTMLDivElement | null>;
  onHint: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  audio,
  desktopBarRef,
  desktopGhostRef,
  mobileBarRef,
  onHint,
  onToggleMusic,
  onToggleSfx,
  onToggleMute,
  onPause,
  onRestart,
}: GameHudProps) {
  const isBlitz = hud.mode === 'blitz';
  const sec = Math.ceil(hud.timeRemaining);
  const timeDisplay = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const isUrgent = isBlitz && hud.timeRemaining <= 12 && !hud.lastHurrah;
  const barLabel = isBlitz
    ? hud.lastHurrah
      ? 'LAST HURRAH'
      : 'TIME'
    : `LEVEL ${hud.level}`;

  return (
    <>
      {/* TOP-RIGHT COMPACT UTILITY ICON CLUSTER (Desktop) */}
      <div className="pointer-events-none fixed top-4 right-4 z-20 hidden lg:flex items-center gap-2">
        <button
          type="button"
          tabIndex={-1}
          aria-label={audio.musicEnabled && !audio.muted ? 'Mute music' : 'Enable music'}
          title="Toggle Music"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMusic();
          }}
          className={`pointer-events-auto btn-vault flex h-10 w-10 items-center justify-center rounded-md cursor-pointer ${
            audio.musicEnabled && !audio.muted ? 'text-[#f5df9f]' : 'text-[#8c7f67]'
          }`}
        >
          <IconMusic active={audio.musicEnabled && !audio.muted} />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={audio.sfxEnabled && !audio.muted ? 'Mute sound effects' : 'Enable sound effects'}
          title="Toggle Sound Effects"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleSfx();
          }}
          className={`pointer-events-auto btn-vault flex h-10 w-10 items-center justify-center rounded-md cursor-pointer ${
            audio.sfxEnabled && !audio.muted ? 'text-[#f5df9f]' : 'text-[#8c7f67]'
          }`}
        >
          <IconSfx active={audio.sfxEnabled && !audio.muted} />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={audio.muted ? 'Unmute audio (M)' : 'Mute all audio (M)'}
          title="Mute All [M]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className={`pointer-events-auto btn-vault flex h-10 w-10 items-center justify-center rounded-md cursor-pointer ${
            audio.muted ? 'text-[#f87171]' : 'text-[#f5df9f]'
          }`}
        >
          <IconVolume muted={audio.muted} />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart game (R)"
          title="Restart [R]"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="pointer-events-auto btn-vault flex h-10 w-10 items-center justify-center rounded-md text-[#f4ead5] cursor-pointer"
        >
          <IconRestart />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game (P)"
          title="Pause [P]"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="pointer-events-auto btn-vault flex h-10 w-10 items-center justify-center rounded-md text-[#f5df9f] cursor-pointer"
        >
          <IconPause />
        </button>
      </div>

      {/* UNIFIED MOBILE TOP STRIP (< lg) */}
      <div className="lg:hidden w-full max-w-[540px] shrink-0 px-2.5 pt-2 pb-1.5 z-20">
        <div className="brass-panel rounded-lg px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[#b8a580]">
                SCORE
              </div>
              <div
                data-testid="hud-score-mobile"
                className="hud-numeral font-display text-2xl font-bold leading-none text-[#fff6da]"
              >
                {hud.score.toLocaleString()}
              </div>
            </div>

            <div className="text-center shrink-0">
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[#b8a580]">
                {isBlitz ? 'TIME' : 'LEVEL'}
              </div>
              <div
                className={`hud-numeral font-display text-2xl font-bold leading-none ${
                  isUrgent ? 'text-[#f87171]' : 'text-[#f5df9f]'
                }`}
              >
                {isBlitz ? timeDisplay : hud.level}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                disabled={!hud.hintAvailable}
                aria-label="Show hint (H)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onHint();
                }}
                className="btn-vault flex h-10 min-w-[44px] items-center justify-center gap-1 rounded-md px-2.5 text-xs font-semibold text-[#f5df9f] disabled:opacity-45 cursor-pointer"
              >
                <IconHint className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="btn-vault flex h-10 w-10 items-center justify-center rounded-md text-[#f5df9f] cursor-pointer"
              >
                <IconVolume muted={audio.muted} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause game"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="btn-vault flex h-10 w-10 items-center justify-center rounded-md text-[#f5df9f] cursor-pointer"
              >
                <IconPause />
              </button>
            </div>
          </div>

          {/* Sleek continuous progress / timer bar */}
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#07090f] border border-[#d4a84f]/25">
            <div
              ref={mobileBarRef}
              className={`h-full w-full origin-left ${
                isUrgent ? 'bg-[#ef4444]' : hud.blazingActive ? 'bg-[#fb923c]' : 'bg-[#dfb867]'
              }`}
              style={{
                transform: `scaleX(${isBlitz ? Math.max(0, hud.timeRemaining / 60) : hud.levelProgress})`,
              }}
            />
          </div>
        </div>
      </div>

      {/* UNIFIED DESKTOP LEFT ANTIQUE-BRASS PERIMETER DOCK (>= lg) */}
      <aside
        aria-label="Game status and actions"
        className="hidden lg:flex w-[256px] shrink-0 flex-col gap-5 brass-panel rounded-lg p-5 z-10"
      >
        {/* Brand & mode header */}
        <div className="border-b border-[#d4a84f]/22 pb-3.5">
          <div className="font-display text-lg font-bold tracking-[0.16em] text-[#f5df9f] leading-tight">
            CROWNSTONE
          </div>
          <div className="mt-1 text-xs text-[#b8a580] tracking-[0.02em]">
            {MODE_DEFINITIONS[hud.mode].label} · {hud.realmName}
          </div>
        </div>

        {/* Hero Score Readout (~3:1 hierarchy over kicker) */}
        <div>
          <div className="text-[11px] font-semibold tracking-[0.16em] text-[#b8a580]">
            SCORE
          </div>
          <div
            data-testid="hud-score"
            className="hud-numeral mt-1 font-display text-[36px] font-bold leading-none text-[#fff6da] truncate"
          >
            {hud.score.toLocaleString()}
          </div>
          <div className="mt-2 text-xs text-[#a89777] tabular-nums">
            Best {hud.bestScore.toLocaleString()}
          </div>
        </div>

        {/* Level / Blitz Timer Meter with trailing ghost bar */}
        <div className="border-t border-[#d4a84f]/22 pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#b8a580]">
              {barLabel}
            </span>
            <span
              data-testid="hud-timer-or-level"
              className={`hud-numeral font-display text-[26px] font-bold leading-none ${
                isUrgent ? 'text-[#f87171]' : 'text-[#f5df9f]'
              }`}
            >
              {isBlitz ? timeDisplay : `${Math.round(hud.levelProgress * 100)}%`}
            </span>
          </div>

          <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-sm bg-[#07090f] border border-[#d4a84f]/32">
            {/* Trailing ghost bar */}
            <div
              ref={desktopGhostRef}
              className="absolute inset-0 origin-left bg-[#f5df9f]/30 transition-transform duration-500 ease-out"
              style={{
                transform: `scaleX(${isBlitz ? Math.max(0, hud.timeRemaining / 60) : hud.levelProgress})`,
              }}
            />
            {/* Active live bar */}
            <div
              ref={desktopBarRef}
              className={`relative h-full w-full origin-left ${
                isUrgent
                  ? 'bg-[#ef4444]'
                  : hud.blazingActive
                    ? 'bg-[#fb923c]'
                    : 'bg-[#dfb867]'
              }`}
              style={{
                transform: `scaleX(${isBlitz ? Math.max(0, hud.timeRemaining / 60) : hud.levelProgress})`,
              }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-[#a89777] tabular-nums">
            {isBlitz ? (
              <>
                <span>Multiplier ×{hud.multiplier}</span>
                <span>{hud.blazingActive ? 'Blazing active' : `Streak ${hud.speedStreak}/5`}</span>
              </>
            ) : (
              <>
                <span>{hud.levelScore.toLocaleString()}</span>
                <span>Goal {hud.levelTarget.toLocaleString()}</span>
              </>
            )}
          </div>
        </div>

        {/* Live run metrics (clean unboxed grid, no nested cards) */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#d4a84f]/22 pt-4 tabular-nums">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">
              MAX CHAIN
            </div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#f4ead5]">
              ×{Math.max(1, hud.maxCascade)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.14em] text-[#a89777]">
              GEMS
            </div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#f4ead5]">
              {hud.gemsCleared}
            </div>
          </div>
        </div>

        {/* Primary tactical action: Hint [H] */}
        <button
          type="button"
          tabIndex={-1}
          disabled={!hud.hintAvailable}
          onClick={(e) => {
            e.currentTarget.blur();
            onHint();
          }}
          className="btn-vault flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold tracking-[0.06em] text-[#f5df9f] disabled:opacity-45 cursor-pointer whitespace-nowrap"
        >
          <IconHint className="w-4 h-4 shrink-0" />
          <span>Hint</span>
          <span className="ml-auto text-[11px] font-medium text-[#9f8f70]">H</span>
        </button>

        {/* Compact special jewel crafting reference */}
        <div className="border-t border-[#d4a84f]/22 pt-3.5 space-y-2 text-xs text-[#bfb091]">
          <div className="flex items-center gap-2.5">
            <SpecialGemGlyph kind="flame" />
            <span className="text-[#f4ead5] font-medium">Flame</span>
            <span className="ml-auto text-[#9f8f70]">4 in row</span>
          </div>
          <div className="flex items-center gap-2.5">
            <SpecialGemGlyph kind="star" />
            <span className="text-[#f4ead5] font-medium">Star</span>
            <span className="ml-auto text-[#9f8f70]">L / T shape</span>
          </div>
          <div className="flex items-center gap-2.5">
            <SpecialGemGlyph kind="hypercube" />
            <span className="text-[#f4ead5] font-medium">Hypercube</span>
            <span className="ml-auto text-[#9f8f70]">5 in row</span>
          </div>
        </div>
      </aside>
    </>
  );
}
