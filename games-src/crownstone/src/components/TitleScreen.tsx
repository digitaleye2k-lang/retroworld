import React, { useEffect, useRef } from 'react';
import { GameMode, MODE_DEFINITIONS, TITLE_BACKDROP_URL } from '../game/types';
import { CrownstoneEmblem } from './CrownstoneLogo';

interface TitleScreenProps {
  selectedMode: GameMode;
  bestScores: Record<GameMode, number>;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
}

const MODES: GameMode[] = ['classic', 'blitz', 'zen'];

export function TitleScreen({
  selectedMode,
  bestScores,
  onSelectMode,
  onStart,
}: TitleScreenProps) {
  const dustCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Subtle ambient drifting golden dust motes over the vaulted archway
  useEffect(() => {
    const canvas = dustCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let raf = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const motes = Array.from({ length: 42 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.9 + Math.random() * 2.1,
      vy: -(6 + Math.random() * 14),
      vx: (Math.random() - 0.5) * 8,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.25 ? '#f5df9f' : '#bae6fd',
    }));

    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const m of motes) {
        m.y += m.vy * dt;
        m.x += m.vx * dt + Math.sin(now * 0.0007 + m.phase) * 0.14;
        if (m.y < -12) {
          m.y = canvas.height + 12;
          m.x = Math.random() * canvas.width;
        }
        if (m.x < -12) m.x = canvas.width + 12;
        if (m.x > canvas.width + 12) m.x = -12;

        const twinkle = 0.28 + Math.sin(now * 0.0024 + m.phase) * 0.26;
        ctx.globalAlpha = Math.max(0.08, twinkle);
        ctx.fillStyle = m.hue;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const currentDef = MODE_DEFINITIONS[selectedMode];
  const hasAnyBest = bestScores.classic > 0 || bestScores.blitz > 0 || bestScores.zen > 0;

  return (
    <main
      className="fixed inset-0 z-20 flex flex-col items-center justify-between overflow-hidden px-5 py-6 sm:py-10"
      style={{
        background: 'radial-gradient(circle at 50% 42%, #131829 0%, #070910 72%, #04050a 100%)',
      }}
    >
      {/* Bespoke generated key-art vault backdrop */}
      <img
        src={TITLE_BACKDROP_URL}
        alt="Grand nocturnal celestial jewel vault framed by antique brass astrolabe arches"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center opacity-95 select-none"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />

      {/* Measured contrast scrim protecting the calm central archway */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 48% 68% at 50% 50%, rgba(7, 9, 16, 0.72) 0%, rgba(7, 9, 16, 0.34) 62%, rgba(5, 6, 11, 0.62) 100%)',
        }}
      />

      {/* Ambient floating golden dust motes */}
      <canvas
        ref={dustCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
      />

      {/* Top breathing spacer */}
      <div className="relative z-10 h-4 shrink-0" aria-hidden="true" />

      {/* Center focal lockup positioned cleanly inside the arch's negative space */}
      <section className="relative z-10 flex w-full max-w-[540px] flex-col items-center text-center">
        <CrownstoneEmblem className="w-full max-w-[460px] sm:max-w-[520px] h-auto" />

        {/* Clean segmented mode selector (interactive tabs) */}
        <div
          role="tablist"
          aria-label="Game Mode"
          className="mt-7 inline-flex items-center gap-1 rounded-lg border border-[#d4a84f]/35 bg-[#0c0f18]/92 p-1 shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
        >
          {MODES.map((modeId) => {
            const active = selectedMode === modeId;
            return (
              <button
                key={modeId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectMode(modeId)}
                className={`min-h-[42px] px-5 sm:px-6 rounded-md text-sm font-semibold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2a2216] text-[#fff6da] border border-[#dfb867]/75 shadow-[inset_0_1px_0_rgba(245,223,159,0.28)]'
                    : 'text-[#bfb195] border border-transparent hover:text-[#f4ead5]'
                }`}
              >
                {MODE_DEFINITIONS[modeId].label}
              </button>
            );
          })}
        </div>

        {/* Single-line mode descriptor */}
        <p className="mt-3.5 text-sm sm:text-[15px] text-[#d9ccb2] tracking-[0.01em] max-w-[38ch]">
          {currentDef.summary}
        </p>

        {/* Primary Play CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="cta-royal mt-7 min-h-[54px] min-w-[228px] px-12 py-3.5 rounded-md font-display text-lg font-bold tracking-[0.18em] whitespace-nowrap shrink-0 cursor-pointer"
        >
          PLAY {currentDef.label.toUpperCase()}
        </button>

        {/* Quiet unboxed inline best scores metadata (zero pills) */}
        <div
          className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-[13px] text-[#c2b291] tabular-nums"
          aria-label="Best scores"
        >
          {hasAnyBest ? (
            <>
              <span>Best {currentDef.label}: {bestScores[selectedMode].toLocaleString()}</span>
              <span aria-hidden="true" className="text-[#a67c33]">·</span>
              <span>Classic {bestScores.classic.toLocaleString()}</span>
              <span aria-hidden="true" className="text-[#a67c33]">·</span>
              <span>Blitz {bestScores.blitz.toLocaleString()}</span>
            </>
          ) : (
            <span>8×8 Faceted Vault · Adaptive Soundtrack · Special Jewel Combos</span>
          )}
        </div>
      </section>

      {/* Bottom flat borderless control hint */}
      <p className="relative z-10 text-center text-xs text-[#a8997a]/90 tracking-[0.03em]">
        Click or Drag to Swap · Arrows / WASD Move · H Hint · P Pause · M Mute
      </p>
    </main>
  );
}
