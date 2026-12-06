import { Play, RotateCcw, Home, Trophy, Skull } from 'lucide-react';
import { GameSettings, HudSnapshot } from '../game/types';

interface PauseModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onRestartLevel: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  settings,
  onUpdateSettings,
  onResume,
  onRestartCheckpoint,
  onRestartLevel,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#120f26] p-6 comic-panel-cyan text-slate-100 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-4xl tracking-wide text-[#22d3ee]">PAUSED</h2>
          <span className="text-xs font-mono-num text-slate-400">ESC TO RESUME</span>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={onResume}
            className="w-full py-3 px-4 bg-[#22d3ee] hover:bg-[#67e8f9] text-[#070711] font-display text-2xl comic-panel flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            RESUME
          </button>

          <button
            onClick={onRestartCheckpoint}
            className="w-full py-2.5 px-4 bg-[#1c163b] hover:bg-[#282054] text-white font-display text-xl comic-panel flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#22d3ee]" />
            RETRY CHECKPOINT
          </button>

          <button
            onClick={onRestartLevel}
            className="w-full py-2.5 px-4 bg-[#1c163b] hover:bg-[#282054] text-white font-display text-xl comic-panel flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#f43f8e]" />
            RESTART LEVEL
          </button>

          <button
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 bg-[#17122e] hover:bg-[#231b42] text-slate-300 font-display text-xl comic-panel flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            MAIN MENU
          </button>
        </div>

        <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between p-2.5 bg-[#191436] border border-[#07070e] cursor-pointer">
            <span>SFX</span>
            <input
              type="checkbox"
              checked={settings.sfxEnabled}
              onChange={(e) => onUpdateSettings({ ...settings, sfxEnabled: e.target.checked })}
              className="accent-[#22d3ee]"
            />
          </label>
          <label className="flex items-center justify-between p-2.5 bg-[#191436] border border-[#07070e] cursor-pointer">
            <span>Music</span>
            <input
              type="checkbox"
              checked={settings.musicEnabled}
              onChange={(e) => onUpdateSettings({ ...settings, musicEnabled: e.target.checked })}
              className="accent-[#f43f8e]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

interface DeathModalProps {
  onRetryCheckpoint: () => void;
  onRestartLevel: () => void;
  onMainMenu: () => void;
}

export function DeathModal({ onRetryCheckpoint, onRestartLevel, onMainMenu }: DeathModalProps) {
  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#170d24] p-7 comic-panel-pink text-center space-y-5">
        <div className="mx-auto w-14 h-14 bg-[#e11d48] text-white flex items-center justify-center comic-panel">
          <Skull className="w-8 h-8" />
        </div>
        <div>
          <h2 className="font-display text-5xl tracking-wide text-[#fb7185]">SIGNAL LOST</h2>
          <p className="mt-2 text-sm text-slate-300">
            Kai&apos;s energy core destabilized. Re-sync at your last checkpoint or run the district from the start.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <button
            onClick={onRetryCheckpoint}
            className="w-full py-3.5 px-4 bg-[#22d3ee] hover:bg-[#67e8f9] text-[#070711] font-display text-2xl comic-panel cursor-pointer"
          >
            RETRY CHECKPOINT
          </button>
          <button
            onClick={onRestartLevel}
            className="w-full py-3 px-4 bg-[#21173f] hover:bg-[#2d1f57] text-white font-display text-xl comic-panel cursor-pointer"
          >
            RESTART LEVEL
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 bg-[#140e29] hover:bg-[#1e153d] text-slate-300 font-display text-lg comic-panel cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function VictoryModal({ hud, onPlayAgain, onMainMenu }: VictoryModalProps) {
  const mins = Math.floor(hud.elapsedTime / 60);
  const secs = Math.floor(hud.elapsedTime % 60)
    .toString()
    .padStart(2, '0');

  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#110f28] p-7 comic-panel-cyan text-center space-y-5">
        <div className="mx-auto w-14 h-14 bg-[#22d3ee] text-[#070711] flex items-center justify-center comic-panel">
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <div className="text-xs font-mono-num text-[#f43f8e] font-bold tracking-widest">
            THE SENTINEL DEFEATED
          </div>
          <h2 className="font-display text-5xl tracking-wide text-white mt-1">
            DISTRICT CLEARED
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Kai breached VANTEX&apos;s spire and stabilized the dimensional rift in Sector 01.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div className="bg-[#191538] p-3 border-2 border-[#07070e]">
            <div className="text-[11px] font-mono-num text-slate-400">SCORE</div>
            <div className="font-display text-2xl text-[#22d3ee]">{hud.score.toLocaleString()}</div>
          </div>
          <div className="bg-[#191538] p-3 border-2 border-[#07070e]">
            <div className="text-[11px] font-mono-num text-slate-400">TIME</div>
            <div className="font-display text-2xl text-white">
              {mins}:{secs}
            </div>
          </div>
          <div className="bg-[#191538] p-3 border-2 border-[#07070e]">
            <div className="text-[11px] font-mono-num text-slate-400">MAX COMBO</div>
            <div className="font-display text-2xl text-[#f43f8e]">{hud.maxCombo}x</div>
          </div>
          <div className="bg-[#191538] p-3 border-2 border-[#07070e]">
            <div className="text-[11px] font-mono-num text-slate-400">SHARDS</div>
            <div className="font-display text-2xl text-white">
              {hud.shardsCollected}/{hud.totalShards}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={onPlayAgain}
            className="flex-1 py-3.5 px-5 bg-[#22d3ee] hover:bg-[#67e8f9] text-[#070711] font-display text-2xl comic-panel cursor-pointer"
          >
            PLAY AGAIN
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 py-3.5 px-5 bg-[#1d173d] hover:bg-[#2a2157] text-white font-display text-2xl comic-panel cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
