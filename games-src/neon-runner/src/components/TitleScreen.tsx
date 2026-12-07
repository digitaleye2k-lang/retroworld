import { Volume2, VolumeX, Gamepad2, Play, Info, SlidersHorizontal, X, Zap, Lock } from 'lucide-react';
import { UNLOCKS, loadProgress, progressText } from '../game/unlocks';
import { useState } from 'react';
import { GameSettings } from '../game/types';

interface TitleScreenProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onPlay: () => void;
}

type SubPanel = 'none' | 'controls' | 'settings' | 'credits' | 'unlocks';

export function TitleScreen({ settings, onUpdateSettings, onPlay }: TitleScreenProps) {
  const [panel, setPanel] = useState<SubPanel>('none');
  const [bgFailed, setBgFailed] = useState(false);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070711] flex items-center justify-center p-6">
      {/* Concept artwork atmospheric backdrop with protective comic scrim */}
      {!bgFailed && (
        <img
          src="./comic/fracture.jpg"
          alt="NEON//RUNNER concept skyline"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105"
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 28%, rgba(244,63,142,0.22), transparent 52%), linear-gradient(105deg, rgba(7,7,17,0.94) 38%, rgba(16,12,38,0.72) 100%)',
        }}
      />
      <div className="absolute inset-0 halftone-bg pointer-events-none" />

      {/* Main Title Content */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-block bg-[#f43f8e] text-[#070711] px-3 py-1 font-display text-sm tracking-wider uppercase comic-panel">
            LEVEL 01 · THE NEON DISTRICT
          </div>

          <div>
            <h1 className="font-display text-6xl sm:text-7xl lg:text-8xl font-bold tracking-tight leading-none text-white drop-shadow-[5px_5px_0px_#07070e]">
              <span className="text-[#f43f8e]">NEON</span>
              <span className="text-white">//</span>
              <span className="text-[#22d3ee]">RUNNER</span>
            </h1>
            <p className="mt-3 font-display text-2xl sm:text-3xl tracking-wide text-slate-200">
              RUN. FLIP. FIGHT. SURVIVE.
            </p>
          </div>

          <p className="max-w-xl text-base text-slate-300 leading-relaxed">
            Race across fractured rooftops as Kai, a teenage courier armed with a dimensional gravity core.
            Reverse gravity mid-stride, wall-run across neon skyscrapers, and dismantle VANTEX before reality tears apart.
          </p>

          {/* Primary Menu Buttons */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              onClick={onPlay}
              className="inline-flex items-center gap-2.5 px-8 py-4 bg-[#22d3ee] hover:bg-[#67e8f9] text-[#070711] font-display text-2xl tracking-wide comic-panel transition-transform active:translate-x-0.5 active:translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-6 h-6 fill-current" />
              PLAY GAME
            </button>

            <button
              onClick={() => setPanel('unlocks')}
              className="inline-flex items-center gap-2 px-5 py-4 bg-[#16122e] hover:bg-[#221c47] text-white font-display text-xl tracking-wide comic-panel transition-colors cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-5 h-5 text-[#facc15]" />
              CORE UPGRADES
            </button>

            <button
              onClick={() => setPanel('controls')}
              className="inline-flex items-center gap-2 px-5 py-4 bg-[#16122e] hover:bg-[#221c47] text-white font-display text-xl tracking-wide comic-panel transition-colors cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-5 h-5 text-[#22d3ee]" />
              CONTROLS
            </button>

            <button
              onClick={() => setPanel('settings')}
              className="inline-flex items-center gap-2 px-5 py-4 bg-[#16122e] hover:bg-[#221c47] text-white font-display text-xl tracking-wide comic-panel transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-5 h-5 text-[#f43f8e]" />
              SETTINGS
            </button>

            <button
              onClick={() => setPanel('credits')}
              className="inline-flex items-center gap-2 px-5 py-4 bg-[#16122e] hover:bg-[#221c47] text-white font-display text-xl tracking-wide comic-panel transition-colors cursor-pointer whitespace-nowrap"
            >
              <Info className="w-5 h-5 text-[#a855f7]" />
              CREDITS
            </button>
          </div>
        </div>

        {/* Right Comic Key-Art Preview Card */}
        <div className="hidden lg:block lg:col-span-5">
          <div className="bg-[#120e29] p-3 comic-panel-cyan">
            {!bgFailed ? (
              <img
                src="./comic/leap.jpg"
                alt="Kai leaping across the Neon District"
                style={{ objectPosition: '50% 30%' }}
                referrerPolicy="no-referrer"
                className="w-full aspect-video object-cover border-2 border-[#07070e]"
              />
            ) : (
              <div className="w-full aspect-video bg-[#19123a] flex items-center justify-center font-display text-2xl text-[#22d3ee]">
                NEON//RUNNER
              </div>
            )}
            <div className="mt-3 flex items-center justify-between text-xs text-slate-300 font-mono-num px-1">
              <span>PROTAGONIST: KAI</span>
              <span>BOSS: THE SENTINEL</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-panel Modal (Controls / Settings / Credits) */}
      {panel !== 'none' && (
        <div
          className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPanel('none')}
        >
          <div
            className="w-full max-w-lg bg-[#120f26] p-6 comic-panel-pink text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h2 className="font-display text-3xl tracking-wide text-[#22d3ee]">
                {panel === 'controls' && 'CONTROLS'}
                {panel === 'settings' && 'SETTINGS'}
                {panel === 'credits' && 'CREDITS'}
                {panel === 'unlocks' && 'CORE UPGRADES'}
              </h2>
              <button
                onClick={() => setPanel('none')}
                className="p-2 bg-[#1e1840] hover:bg-[#2a2257] comic-panel cursor-pointer"
                aria-label="Close panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {panel === 'controls' && (
              <div className="mt-4 space-y-2 text-sm">
                {[
                  ['Move Left / Right', 'A / D or Arrow Keys'],
                  ['Jump / Double Jump', 'SPACE (tap twice in air)'],
                  ['Wall Run & Wall Jump', 'Hold toward cyan wall + SPACE'],
                  ['Dash / Slide', 'SHIFT (Dash) · S / Down (Slide)'],
                  ['Light Combo / Air Strike', 'J (3-hit combo / mid-air slash)'],
                  ['Heavy Kick / Uppercut', 'K (Heavy) · W + J or K (Uppercut)'],
                  ['Spin Kick / Meteor Slam', 'S + J (Spin Parry) · Air S + K (Slam)'],
                  ['Crescent Rift Slash', 'L (Ranged neon wave · 14 Energy)'],
                  ['Reverse Gravity', 'E (Walk on ceilings)'],
                  ['Gravity Blast Wave', 'F (Heavy AoE · 32 Energy)'],
                  ['Pause Game', 'ESC'],
                ].map(([action, keys]) => (
                  <div key={action} className="flex items-center justify-between py-1 border-b border-white/5">
                    <span className="text-slate-300 font-medium">{action}</span>
                    <span className="font-mono-num text-xs bg-[#1d183b] text-[#22d3ee] px-2.5 py-1 border border-[#07070e]">
                      {keys}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {panel === 'settings' && (
              <div className="mt-5 space-y-4">
                <label className="flex items-center justify-between p-3 bg-[#191436] border-2 border-[#07070e] cursor-pointer">
                  <span className="flex items-center gap-3 font-medium">
                    {settings.sfxEnabled ? (
                      <Volume2 className="w-5 h-5 text-[#22d3ee]" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-slate-400" />
                    )}
                    Sound Effects
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.sfxEnabled}
                    onChange={(e) => onUpdateSettings({ ...settings, sfxEnabled: e.target.checked })}
                    className="w-5 h-5 accent-[#22d3ee]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 bg-[#191436] border-2 border-[#07070e] cursor-pointer">
                  <span className="flex items-center gap-3 font-medium">
                    <Volume2 className="w-5 h-5 text-[#f43f8e]" />
                    Synthwave Music
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.musicEnabled}
                    onChange={(e) => onUpdateSettings({ ...settings, musicEnabled: e.target.checked })}
                    className="w-5 h-5 accent-[#f43f8e]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 bg-[#191436] border-2 border-[#07070e] cursor-pointer">
                  <span className="font-medium">Combat Screen Shake</span>
                  <input
                    type="checkbox"
                    checked={settings.screenShake}
                    onChange={(e) => onUpdateSettings({ ...settings, screenShake: e.target.checked })}
                    className="w-5 h-5 accent-[#22d3ee]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 bg-[#191436] border-2 border-[#07070e] cursor-pointer">
                  <span className="font-medium">On-Screen Touch Buttons</span>
                  <input
                    type="checkbox"
                    checked={settings.showTouchControls}
                    onChange={(e) => onUpdateSettings({ ...settings, showTouchControls: e.target.checked })}
                    className="w-5 h-5 accent-[#22d3ee]"
                  />
                </label>
              </div>
            )}

            {panel === 'unlocks' && (() => {
              const prog = loadProgress();
              return (
                <div className="mt-4 space-y-2 text-sm max-h-[60vh] overflow-y-auto pr-1">
                  <p className="text-slate-300 text-xs leading-relaxed pb-1">
                    Kai's wrist bonded with a stolen VANTEX gravity core. Every core shard you collect, in any run, makes it stronger.
                    <span className="block mt-1 font-mono-num text-[#22d3ee]">{prog.totalShards} SHARDS COLLECTED · {prog.bossDefeats} SENTINEL{prog.bossDefeats === 1 ? '' : 'S'} DOWN</span>
                  </p>
                  {UNLOCKS.map((u) => {
                    const on = prog.unlocked.includes(u.id);
                    return (
                      <div key={u.id} className={`p-3 border-2 border-[#07070e] ${on ? 'bg-[#2a2310]' : 'bg-[#1a1535]'}`} style={{ boxShadow: on ? '3px 3px 0 #facc15' : '3px 3px 0 #07070e' }}>
                        <div className="flex items-center justify-between gap-2">
                          <strong className={`font-display text-lg tracking-wide ${on ? 'text-[#facc15]' : 'text-slate-200'}`}>{u.name}</strong>
                          {on ? <Zap className="w-4 h-4 text-[#facc15] shrink-0" /> : <Lock className="w-4 h-4 text-slate-500 shrink-0" />}
                        </div>
                        <div className="text-[#22d3ee] text-xs font-semibold mt-0.5">{u.effect}</div>
                        <div className="text-slate-400 text-xs italic mt-1">{u.origin}</div>
                        {!on && <div className="text-slate-300 text-[11px] font-mono-num mt-1">{progressText(u, prog)}</div>}
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {panel === 'credits' && (
              <div className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-white">NEON//RUNNER</strong> — Level 01: The Neon District Vertical Slice.
                </p>
                <p>
                  Built with HTML5 Canvas 2D, procedural comic-book animation, real-time gravity physics, and Web Audio API synthesis.
                </p>
                <div className="pt-2 text-xs text-slate-400 font-mono-num">
                  ENGINE: CANVAS 60FPS · AUDIO: PROCEDURAL WEB AUDIO
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
