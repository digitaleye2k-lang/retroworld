interface KaiPortraitProps {
  hpRatio: number;
  inverted: boolean;
}

export function KaiPortrait({ hpRatio, inverted }: KaiPortraitProps) {
  const accentColor = inverted ? '#22d3ee' : hpRatio < 0.35 ? '#fb7185' : '#f43f8e';

  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      {/* Angled diamond comic frame matching IN-GAME LOOK concept art */}
      <div
        className="w-13 h-13 rotate-45 overflow-hidden bg-[#16112d]"
        style={{
          border: '3px solid #07070e',
          boxShadow: `0 0 0 2px ${accentColor}, 4px 4px 0px #07070e`,
        }}
      >
        <div className="-rotate-45 w-16 h-16 -ml-1.5 -mt-1.5">
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-label="Kai portrait">
            <defs>
              <linearGradient id="kaiBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={inverted ? '#083344' : '#3b0764'} />
                <stop offset="100%" stopColor="#090717" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill="url(#kaiBg)" />
            {/* Dark bomber jacket + red hoodie */}
            <path
              d="M8 64 L14 42 L26 38 L38 38 L50 42 L56 64 Z"
              fill="#1e243d"
              stroke="#07070e"
              strokeWidth="2.5"
            />
            <path d="M22 40 L42 40 L38 64 L26 64 Z" fill="#e11d48" stroke="#07070e" strokeWidth="2" />
            <circle cx="32" cy="52" r="4.5" fill="#22d3ee" stroke="#ffffff" strokeWidth="1.2" />
            {/* Neck & Face */}
            <rect x="27" y="33" width="10" height="8" fill="#6b3f2b" stroke="#07070e" strokeWidth="2" />
            <circle cx="32" cy="25" r="11" fill="#7c4b34" stroke="#07070e" strokeWidth="2.5" />
            {/* Messy curly hair */}
            <path
              d="M19 24 L17 16 L22 13 L23 8 L29 10 L34 6 L39 10 L45 11 L46 17 L44 23 Q34 17 19 24 Z"
              fill="#12101b"
              stroke="#07070e"
              strokeWidth="2.4"
            />
            {/* Determined comic eyes */}
            <rect x="26" y="23" width="4" height="2.6" fill="#ffffff" />
            <rect x="27.5" y="23" width="2" height="2.6" fill="#07070e" />
            <rect x="35" y="23" width="4" height="2.6" fill="#ffffff" />
            <rect x="36.5" y="23" width="2" height="2.6" fill="#07070e" />
            <path d="M25 21 L30 22 M39 21 L34 22" stroke="#07070e" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
