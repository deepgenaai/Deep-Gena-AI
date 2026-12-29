interface MascotProps {
  pose: 'floating' | 'typing' | 'watching' | 'waving' | 'coin' | 'pointing';
  className?: string;
}

export function AiMascot({ pose, className = 'w-28 h-28' }: MascotProps) {
  return (
    <div
      className={`select-none pointer-events-none ${
        pose === 'floating'
          ? 'animate-mascot-float'
          : pose === 'watching'
            ? 'animate-mascot-float-slow'
            : 'animate-mascot-bob'
      } ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-[0_12px_24px_rgba(148,163,184,0.28)]">
        <defs>
          <radialGradient id={`blobBody-${pose}`} cx="42%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#F5F8FF" />
            <stop offset="100%" stopColor="#DDE8FA" />
          </radialGradient>
          <radialGradient id={`eyeBlue-${pose}`} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </radialGradient>
          <linearGradient id={`goldCoin-${pose}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>

        {/* Ground soft shadow */}
        <ellipse cx="70" cy="122" rx="34" ry="7" fill="rgba(148,163,184,0.22)" />

        {/* Little waving or pointing arm (behind/side) */}
        {pose === 'waving' ? (
          <g className="animate-mascot-wave">
            <path
              d="M104 76 C120 66, 126 52, 118 44 C112 39, 102 47, 98 62 Z"
              fill={`url(#blobBody-${pose})`}
              stroke="#E2E8F0"
              strokeWidth="1.5"
            />
          </g>
        ) : null}

        {pose === 'pointing' ? (
          <g>
            <path
              d="M104 74 C118 68, 130 60, 132 54 C133 49, 124 47, 114 54 L99 64 Z"
              fill={`url(#blobBody-${pose})`}
              stroke="#E2E8F0"
              strokeWidth="1.5"
            />
            <circle cx="131" cy="52" r="3" fill="#FDE68A" opacity="0.9" />
          </g>
        ) : null}

        {/* Cute white blob body */}
        <path
          d="M32 82 C30 50, 48 30, 70 30 C92 30, 110 50, 108 82 C106 106, 92 116, 70 116 C48 116, 34 106, 32 82 Z"
          fill={`url(#blobBody-${pose})`}
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />

        {/* Little antenna tuft on floating / typing */}
        {(pose === 'floating' || pose === 'typing') ? (
          <g>
            <path d="M70 30 Q70 20 75 17" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="76" cy="15" r="4.5" fill="#93C5FD" />
            <circle cx="74.5" cy="13.5" r="1.5" fill="#FFFFFF" />
          </g>
        ) : null}

        {/* Pink rosy cheeks */}
        <ellipse cx="48" cy="80" rx="8" ry="5" fill="#F9A8D4" opacity="0.65" />
        <ellipse cx="92" cy="80" rx="8" ry="5" fill="#F9A8D4" opacity="0.65" />

        {/* Big expressive blue blinking eyes */}
        <g className="animate-mascot-blink">
          <ellipse cx="55" cy="68" rx="9" ry="11" fill={`url(#eyeBlue-${pose})`} />
          <ellipse cx="85" cy="68" rx="9" ry="11" fill={`url(#eyeBlue-${pose})`} />
          {/* Specular highlights */}
          <circle cx="52" cy="63" r="3.4" fill="#FFFFFF" />
          <circle cx="58" cy="72" r="1.6" fill="#DBEAFE" />
          <circle cx="82" cy="63" r="3.4" fill="#FFFFFF" />
          <circle cx="88" cy="72" r="1.6" fill="#DBEAFE" />
        </g>

        {/* Happy smiling mouth */}
        {pose === 'watching' ? (
          <path
            d="M64 81 Q70 86 76 81"
            stroke="#334155"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M62 79 Q70 88 78 79"
            stroke="#334155"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}

        {/* Pose: Holding gold coin */}
        {pose === 'coin' ? (
          <g>
            <circle cx="102" cy="82" r="14" fill={`url(#goldCoin-${pose})`} stroke="#FEF3C7" strokeWidth="2" />
            <text
              x="102"
              y="87"
              textAnchor="middle"
              fontSize="14"
              fontWeight="700"
              fill="#78350F"
              fontFamily="JetBrains Mono, monospace"
            >
              $
            </text>
            <circle cx="94" cy="88" r="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          </g>
        ) : null}

        {/* Pose: Typing on laptop computer */}
        {pose === 'typing' ? (
          <g>
            <ellipse cx="52" cy="96" rx="7" ry="5.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" className="animate-mascot-type-left" />
            <ellipse cx="88" cy="96" rx="7" ry="5.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" className="animate-mascot-type-right" />
            {/* Sleek white laptop */}
            <rect x="40" y="96" width="60" height="22" rx="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="44" y="99" width="52" height="16" rx="2.5" fill="#F8FAFC" />
            <rect x="33" y="117" width="74" height="5" rx="2.5" fill="#CBD5E1" />
            <circle cx="70" cy="107" r="2.8" fill="#60A5FA" />
          </g>
        ) : null}

        {/* Pose: Watching computer with tiny heart */}
        {pose === 'watching' ? (
          <g>
            <path
              d="M104 42 C104 37, 111 35, 114 40 C117 35, 124 37, 124 42 C124 48, 114 54, 114 54 C114 54, 104 48, 104 42 Z"
              fill="#FDA4AF"
              opacity="0.9"
            />
          </g>
        ) : null}

        {/* Pose: Floating soft side nubs */}
        {pose === 'floating' ? (
          <g>
            <ellipse cx="29" cy="82" rx="6" ry="9" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
            <ellipse cx="111" cy="82" rx="6" ry="9" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
            <circle cx="24" cy="48" r="3" fill="#BFDBFE" />
            <circle cx="116" cy="42" r="2.5" fill="#FBCFE8" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
