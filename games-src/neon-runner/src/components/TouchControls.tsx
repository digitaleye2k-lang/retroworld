interface TouchControlsProps {
  onKeyHold: (action: 'left' | 'right' | 'down' | 'jump', held: boolean) => void;
  onActionTap: (action: 'jump' | 'dash' | 'light' | 'heavy' | 'gravity' | 'blast' | 'crescent') => void;
}

export function TouchControls({ onKeyHold, onActionTap }: TouchControlsProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 p-4 flex items-end justify-between pointer-events-none select-none">
      {/* Left D-Pad */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onPointerDown={() => onKeyHold('left', true)}
          onPointerUp={() => onKeyHold('left', false)}
          onPointerLeave={() => onKeyHold('left', false)}
          className="w-14 h-14 bg-[#14102b]/85 active:bg-[#22d3ee] active:text-[#070711] text-white font-display text-2xl comic-panel"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={() => onKeyHold('down', true)}
          onPointerUp={() => onKeyHold('down', false)}
          onPointerLeave={() => onKeyHold('down', false)}
          className="w-14 h-14 bg-[#14102b]/85 active:bg-[#f43f8e] text-white font-display text-sm comic-panel"
        >
          SLIDE
        </button>
        <button
          type="button"
          onPointerDown={() => onKeyHold('right', true)}
          onPointerUp={() => onKeyHold('right', false)}
          onPointerLeave={() => onKeyHold('right', false)}
          className="w-14 h-14 bg-[#14102b]/85 active:bg-[#22d3ee] active:text-[#070711] text-white font-display text-2xl comic-panel"
        >
          ▶
        </button>
      </div>

      {/* Right Action Cluster */}
      <div className="grid grid-cols-4 gap-2 pointer-events-auto">
        <button
          type="button"
          onPointerDown={() => onActionTap('gravity')}
          className="w-13 h-12 bg-[#083344]/90 active:bg-[#22d3ee] active:text-[#070711] text-[#22d3ee] font-display text-sm comic-panel"
        >
          FLIP
        </button>
        <button
          type="button"
          onPointerDown={() => onActionTap('blast')}
          className="w-13 h-12 bg-[#2e1065]/90 active:bg-[#a855f7] text-[#e879f9] font-display text-sm comic-panel"
        >
          BLAST
        </button>
        <button
          type="button"
          onPointerDown={() => onActionTap('crescent')}
          className="w-13 h-12 bg-[#3b0724]/90 active:bg-[#f43f8e] text-[#f43f8e] font-display text-sm comic-panel"
        >
          SLASH
        </button>
        <button
          type="button"
          onPointerDown={() => onActionTap('dash')}
          className="w-13 h-12 bg-[#14102b]/90 active:bg-[#22d3ee] text-white font-display text-sm comic-panel"
        >
          DASH
        </button>
        <button
          type="button"
          onPointerDown={() => onActionTap('light')}
          className="w-14 h-14 bg-[#14102b]/90 active:bg-[#22d3ee] text-[#22d3ee] font-display text-lg comic-panel"
        >
          ATK
        </button>
        <button
          type="button"
          onPointerDown={() => onActionTap('heavy')}
          className="w-14 h-14 bg-[#3b0724]/90 active:bg-[#f43f8e] text-[#f43f8e] font-display text-lg comic-panel"
        >
          HVY
        </button>
        <button
          type="button"
          onPointerDown={() => {
            onKeyHold('jump', true);
            onActionTap('jump');
          }}
          onPointerUp={() => onKeyHold('jump', false)}
          onPointerLeave={() => onKeyHold('jump', false)}
          className="w-14 h-14 bg-[#22d3ee] active:bg-[#67e8f9] text-[#070711] font-display text-lg comic-panel"
        >
          JUMP
        </button>
      </div>
    </div>
  );
}
