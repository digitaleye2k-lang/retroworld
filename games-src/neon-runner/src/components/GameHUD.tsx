import { Pause, RotateCw, Zap } from 'lucide-react';
import { HudSnapshot } from '../game/types';
import { KaiPortrait } from './KaiPortrait';

interface GameHUDProps {
  hud: HudSnapshot;
  onPause: () => void;
}

export function GameHUD({ hud, onPause }: GameHUDProps) {
  const hpRatio = Math.max(0, Math.min(1, hud.hp / hud.maxHp));
  const gravRatio = Math.max(0, Math.min(1, hud.gravityEnergy / hud.maxGravityEnergy));
  const isInverted = hud.gravityDir === -1;

  // 4 skewed parallelogram HP segments matching IN-GAME LOOK concept art
  const segments = [0, 1, 2, 3];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Diamond Comic Portrait + Skewed Segmented Health + Core Energy */}
        <div className="flex items-center gap-3">
          <KaiPortrait hpRatio={hpRatio} inverted={isInverted} />

          <div className="flex flex-col gap-1.5">
            {/* 4 Skewed Parallelogram Health Segments + Numeric Readout */}
            <div className="flex items-center gap-1.5">
              {segments.map((seg) => {
                const segStart = seg * 0.25;
                const segFill = Math.max(0, Math.min(1, (hpRatio - segStart) / 0.25));
                return (
                  <div
                    key={seg}
                    className="w-11 sm:w-14 h-5 bg-[#120d26] border-2 border-[#07070e] skew-comic overflow-hidden shadow-[3px_3px_0px_#07070e]"
                  >
                    <div
                      className="h-full transition-all duration-100"
                      style={{
                        width: `${segFill * 100}%`,
                        background:
                          hpRatio < 0.35
                            ? 'linear-gradient(90deg, #e11d48, #fb7185)'
                            : 'linear-gradient(90deg, #db2777, #f43f8e)',
                      }}
                    />
                  </div>
                );
              })}
              <span className="ml-1.5 font-mono-num text-xs font-bold text-white bg-[#0e0b1f]/90 px-2 py-0.5 border border-[#07070e]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* Compact Circular Core Nodes + Gravity Energy Bar */}
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full border-2 border-[#07070e] flex items-center justify-center ${
                  isInverted ? 'bg-[#22d3ee] text-[#070711]' : 'bg-[#1a1436] text-[#22d3ee]'
                }`}
              >
                <RotateCw className={`w-3.5 h-3.5 ${isInverted ? 'rotate-180' : ''}`} />
              </div>

              <div className="w-36 sm:w-44 h-3 bg-[#120d26] border-2 border-[#07070e] skew-comic overflow-hidden shadow-[2px_2px_0px_#07070e]">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${gravRatio * 100}%`,
                    background: isInverted
                      ? 'linear-gradient(90deg, #a855f7, #22d3ee)'
                      : 'linear-gradient(90deg, #06b6d4, #67e8f9)',
                  }}
                />
              </div>

              <span className="font-mono-num text-[11px] font-bold text-[#22d3ee] bg-[#0e0b1f]/90 px-1.5 py-0.5 border border-[#07070e]">
                {isInverted ? 'INVERTED' : `GRAV ${hud.gravityEnergy}%`}
              </span>
            </div>
          </div>
        </div>

        {/* Center Top: Zone & Score + Boss Health Bar */}
        <div className="hidden md:flex flex-col items-center gap-2">
          <div className="bg-[#0e0b1f]/95 px-4 py-1.5 comic-panel flex items-center gap-4 text-xs font-mono-num">
            <span className="text-[#22d3ee] font-bold">{hud.zoneTitle}</span>
            <span className="text-slate-500">|</span>
            <span className="text-white font-bold">SCORE {hud.score.toLocaleString()}</span>
            <span className="text-slate-500">|</span>
            <span className="text-[#f43f8e] font-bold">
              SHARDS {hud.shardsCollected}/{hud.totalShards}
            </span>
          </div>

          {hud.boss && hud.boss.active && !hud.boss.defeated && (
            <div className="w-[420px] bg-[#0e0b1f]/95 p-2 comic-panel-pink">
              <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                <span className="font-display text-base tracking-wider text-[#f43f8e]">
                  {hud.boss.name} · PHASE {hud.boss.phase === 2 ? 'II (OVERDRIVE)' : 'I'}
                </span>
                <span className="text-white font-bold">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-4 w-full bg-[#1f1333] border-2 border-[#07070e] overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%`,
                    background:
                      hud.boss.phase === 2
                        ? 'linear-gradient(90deg, #9333ea, #22d3ee)'
                        : 'linear-gradient(90deg, #be123c, #f43f8e)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Combo Counter & Pause Button */}
        <div className="flex items-start gap-3">
          {hud.comboCount > 1 && (
            <div className="bg-[#f43f8e] text-[#070711] px-3.5 py-1.5 comic-panel skew-comic">
              <div className="unskew-comic flex items-center gap-1.5 font-display text-2xl leading-none">
                <Zap className="w-5 h-5 fill-current" />
                <span>{hud.comboCount}x COMBO</span>
              </div>
            </div>
          )}

          <button
            onClick={onPause}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16122e]/95 hover:bg-[#241d4a] text-white font-display text-lg comic-panel cursor-pointer whitespace-nowrap"
            aria-label="Pause game"
          >
            <Pause className="w-4 h-4 text-[#22d3ee]" />
            <span className="hidden sm:inline">PAUSE</span>
          </button>
        </div>
      </div>

      {/* Mobile Boss Bar */}
      {hud.boss && hud.boss.active && !hud.boss.defeated && (
        <div className="md:hidden w-full max-w-md mx-auto bg-[#0e0b1f]/95 p-2 comic-panel-pink">
          <div className="flex items-center justify-between text-xs font-mono-num mb-1">
            <span className="font-display text-sm text-[#f43f8e]">{hud.boss.name}</span>
            <span className="text-white">
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <div className="h-3 w-full bg-[#1f1333] border border-[#07070e]">
            <div
              className="h-full bg-[#f43f8e]"
              style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Checkpoint Sync Banner */}
      {hud.checkpointNotice && (
        <div className="self-center mt-2 bg-[#22d3ee] text-[#070711] px-5 py-1.5 font-display text-xl tracking-wide comic-panel">
          {hud.checkpointNotice}
        </div>
      )}
    </div>
  );
}
