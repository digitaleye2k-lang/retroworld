import React from 'react';

/**
 * Bespoke inline SVG title emblem & faceted crest lockup for CROWNSTONE.
 */
export function CrownstoneEmblem({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 218"
      className={className}
      role="img"
      aria-label="Crownstone"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="cs-gold-metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="32%" stopColor="#e6c06c" />
          <stop offset="68%" stopColor="#a97b2c" />
          <stop offset="100%" stopColor="#6c4913" />
        </linearGradient>
        <linearGradient id="cs-gold-text" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff9e2" />
          <stop offset="44%" stopColor="#f0cf82" />
          <stop offset="82%" stopColor="#ba8a37" />
          <stop offset="100%" stopColor="#845a1a" />
        </linearGradient>
        <linearGradient id="cs-ruby-body" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#ff9db0" />
          <stop offset="30%" stopColor="#f43f5e" />
          <stop offset="72%" stopColor="#9f1239" />
          <stop offset="100%" stopColor="#4c0519" />
        </linearGradient>
        <linearGradient id="cs-sapphire" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="48%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
        <linearGradient id="cs-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="48%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <filter id="cs-shadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#04050a" floodOpacity="0.88" />
        </filter>
      </defs>

      {/* Ornate lapidary crest crown above title */}
      <g filter="url(#cs-shadow)" transform="translate(320, 56)">
        {/* Sweeping antique brass filigree wings */}
        <path
          d="M-148 22 L-64 22 L-50 14 L-38 22 L-148 22 Z"
          fill="url(#cs-gold-metal)"
          opacity="0.88"
        />
        <path
          d="M148 22 L64 22 L50 14 L38 22 L148 22 Z"
          fill="url(#cs-gold-metal)"
          opacity="0.88"
        />
        <path
          d="M-112 22 C-88 22 -74 2 -52 2 C-38 2 -32 12 -26 18"
          fill="none"
          stroke="url(#cs-gold-metal)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M112 22 C88 22 74 2 52 2 C38 2 32 12 26 18"
          fill="none"
          stroke="url(#cs-gold-metal)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Flanking Sapphire (left) & Emerald (right) marquise jewels */}
        <polygon
          points="-52,2 -41,12 -52,22 -63,12"
          fill="url(#cs-sapphire)"
          stroke="#f5df9f"
          strokeWidth="1.5"
        />
        <polygon points="-52,6 -46,12 -52,18 -58,12" fill="#e0f2fe" opacity="0.52" />

        <polygon
          points="52,2 63,12 52,22 41,12"
          fill="url(#cs-emerald)"
          stroke="#f5df9f"
          strokeWidth="1.5"
        />
        <polygon points="52,6 58,12 52,18 46,12" fill="#d1fae5" opacity="0.52" />

        {/* Central brass bezel */}
        <polygon
          points="0,-42 26,-16 32,12 0,36 -32,12 -26,-16"
          fill="#0b0d14"
          stroke="url(#cs-gold-metal)"
          strokeWidth="3.5"
        />
        {/* Faceted Royal Ruby Crownstone */}
        <polygon
          points="0,-35 20,-14 25,10 0,29 -25,10 -20,-14"
          fill="url(#cs-ruby-body)"
        />
        {/* Bevel facets */}
        <polygon points="0,-35 20,-14 10,-9 0,-20" fill="#fecdd3" opacity="0.72" />
        <polygon points="0,-35 -20,-14 -10,-9 0,-20" fill="#fb7185" opacity="0.88" />
        <polygon points="-20,-14 -25,10 -12,6 -10,-9" fill="#be123c" opacity="0.85" />
        <polygon points="20,-14 25,10 12,6 10,-9" fill="#f43f5e" opacity="0.65" />
        <polygon points="-25,10 0,29 0,14 -12,6" fill="#4c0519" opacity="0.82" />
        <polygon points="25,10 0,29 0,14 12,6" fill="#fb7185" opacity="0.55" />
        {/* Inner table */}
        <polygon
          points="0,-20 10,-9 12,6 0,14 -12,6 -10,-9"
          fill="#881337"
          stroke="#ffe4e6"
          strokeWidth="1"
          opacity="0.92"
        />
        <polygon points="0,-20 10,-9 -12,6 -10,-9" fill="#ffffff" opacity="0.34" />
        {/* Top specular star glint */}
        <path
          d="M-6,-15 L-4,-22 L-2,-15 L5,-13 L-2,-11 L-4,-4 L-6,-11 L-13,-13 Z"
          fill="#ffffff"
        />
      </g>

      {/* Main engraved gold lettering */}
      <g filter="url(#cs-shadow)">
        <text
          x="320"
          y="156"
          textAnchor="middle"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="800"
          fontSize="68"
          letterSpacing="9"
          fill="url(#cs-gold-text)"
          stroke="#130d05"
          strokeWidth="5"
          paintOrder="stroke fill"
        >
          CROWNSTONE
        </text>
      </g>

      {/* Lower tapered gold rule with diamond pip */}
      <g transform="translate(320, 182)">
        <polygon points="-222,0 -18,-1.5 -18,1.5" fill="url(#cs-gold-metal)" opacity="0.88" />
        <polygon points="222,0 18,-1.5 18,1.5" fill="url(#cs-gold-metal)" opacity="0.88" />
        <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="#f5df9f" stroke="#5c3d0e" strokeWidth="0.9" />
        <polygon points="-226,0 -221,-2.6 -216,0 -221,2.6" fill="#dfb867" />
        <polygon points="226,0 221,-2.6 216,0 221,2.6" fill="#dfb867" />
      </g>
    </svg>
  );
}

/**
 * Compact 1-to-1 inline SVG HUD icons matching the lapidary brass visual world.
 */
export function IconMusic({ active, className = 'w-4 h-4' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm11-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M9 17.5V6.5l11-2v11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {!active && (
        <line x1="3" y1="3" x2="21" y2="21" stroke="#f87171" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function IconSfx({ active, className = 'w-4 h-4' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? '0.25' : '0'}
      />
      <path d="M18.5 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" fill="currentColor" />
      {!active && (
        <line x1="3" y1="3" x2="21" y2="21" stroke="#f87171" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function IconVolume({ muted, className = 'w-4 h-4' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M11 5L6 9H3v6h3l5 4V5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.18"
      />
      {muted ? (
        <path d="M16 9l5 6m0-6l-5 6" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18.5 5.8a9 9 0 0 1 0 12.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function IconPause({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="6" y="4.5" width="4.2" height="15" rx="1" fill="currentColor" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="1" fill="currentColor" />
    </svg>
  );
}

export function IconRestart({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 12a7.5 7.5 0 1 0 2.1-5.2L4.5 9"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 4.5V9H9"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconHint({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <polygon
        points="12,2.5 19.5,12 12,21.5 4.5,12"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <polygon points="12,7 15.5,12 12,17 8.5,12" fill="currentColor" />
    </svg>
  );
}

export function SpecialGemGlyph({ kind }: { kind: 'flame' | 'star' | 'hypercube' }) {
  if (kind === 'flame') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
        <polygon points="6,4 18,4 20,6 20,18 18,20 6,20 4,18 4,6" fill="#dc2626" stroke="#14080a" strokeWidth="1.5" />
        <polygon points="8.5,8.5 15.5,8.5 15.5,15.5 8.5,15.5" fill="#fb923c" />
        <circle cx="12" cy="12" r="3" fill="#fef08a" />
      </svg>
    );
  }
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
        <polygon points="12,3 21,12 12,21 3,12" fill="#2563eb" stroke="#080d1a" strokeWidth="1.5" />
        <path d="M12 1v22M1 12h22" stroke="#fef9c3" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.6" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <polygon points="12,2.5 19.5,7.2 19.5,16.8 12,21.5 4.5,16.8 4.5,7.2" fill="#111827" stroke="#f5df9f" strokeWidth="1.6" />
      <rect x="7.5" y="7.5" width="9" height="9" transform="rotate(45 12 12)" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="3.2" fill="#ffffff" />
    </svg>
  );
}
