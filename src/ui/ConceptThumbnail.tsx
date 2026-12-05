import React from 'react';

interface ConceptThumbnailProps {
  conceptId: string;
  accent: string;
}

export const ConceptThumbnail: React.FC<ConceptThumbnailProps> = ({ conceptId, accent }) => {
  return (
    <div className="lesson-thumb" aria-hidden="true">
      {conceptId === 'coyote-time' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-coyote">
          {/* Ledge + right platform */}
          <rect x="0" y="50" width="84" height="22" fill="#18181f" />
          <rect x="0" y="50" width="84" height="4" fill="#34d399" />
          <rect x="150" y="50" width="70" height="22" fill="#18181f" />
          <rect x="150" y="50" width="70" height="4" fill="#34d399" />
          {/* Ghost coyote grace extension */}
          <rect
            x="84"
            y="50"
            width="28"
            height="4"
            fill={accent}
            opacity="0.7"
            strokeDasharray="4 3"
          />
          {/* Jump arc */}
          <path
            d="M 102 44 Q 134 10 166 44"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            strokeDasharray="4 4"
            className="thumb-arc"
          />
          {/* Hero past the ledge */}
          <g className="thumb-hero">
            <rect x="94" y="24" width="14" height="20" rx="3" fill="#f4f2ee" />
            <rect x="100" y="28" width="6" height="4" fill="#09090c" />
            <rect x="94" y="34" width="14" height="3" fill={accent} />
          </g>
        </svg>
      )}

      {conceptId === 'jump-buffering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-buffer">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Stepping stones */}
          <rect x="34" y="40" width="44" height="7" rx="2" fill="#2a2a36" />
          <rect x="34" y="40" width="44" height="2.5" fill={accent} />
          <rect x="92" y="26" width="44" height="7" rx="2" fill="#2a2a36" />
          <rect x="92" y="26" width="44" height="2.5" fill={accent} />
          <rect x="150" y="14" width="44" height="7" rx="2" fill="#2a2a36" />
          <rect x="150" y="14" width="44" height="2.5" fill={accent} />
          {/* Buffer ring under hero */}
          <circle
            cx="114"
            cy="25"
            r="9"
            fill="none"
            stroke="#f5b82e"
            strokeWidth="2"
            className="thumb-ring"
          />
          <rect x="108" y="4" width="12" height="17" rx="3" fill="#f4f2ee" className="thumb-hop" />
        </svg>
      )}

      {conceptId === 'squash-and-stretch' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-squash">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Tall stretched launch ghost */}
          <rect x="44" y="16" width="11" height="28" rx="3" fill="#f4f2ee" opacity="0.32" />
          {/* Normal mid */}
          <rect x="100" y="28" width="16" height="22" rx="3" fill="#f4f2ee" opacity="0.55" />
          {/* Squashed landing hero */}
          <g className="thumb-squash-hero">
            <rect x="152" y="40" width="26" height="16" rx="4" fill="#f4f2ee" />
            <rect x="165" y="44" width="7" height="4" fill="#09090c" />
            <rect x="152" y="49" width="26" height="3" fill={accent} />
          </g>
          {/* Motion curve */}
          <path d="M 60 28 Q 112 8 164 36" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      )}

      {conceptId === 'hitstop' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-hitstop">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Hero */}
          <rect x="64" y="32" width="16" height="24" rx="3" fill="#f4f2ee" />
          <rect x="72" y="36" width="6" height="4" fill="#09090c" />
          {/* Crate */}
          <rect x="128" y="30" width="26" height="26" rx="2" fill="#d97706" stroke="#050507" strokeWidth="2" />
          <path d="M 132 34 L 150 52 M 150 34 L 132 52" stroke="#ffd426" strokeWidth="1.8" />
          {/* Freeze impact ring */}
          <g className="thumb-burst">
            <circle cx="116" cy="42" r="14" fill="none" stroke="#f5b82e" strokeWidth="2" />
            <path d="M 90 28 A 22 22 0 0 1 90 56" fill="none" stroke="#f4f2ee" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {conceptId === 'screen-shake-trauma' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-shake">
          {/* Offset ghost frames */}
          <rect x="44" y="12" width="132" height="48" rx="4" fill="none" stroke={accent} strokeWidth="1.5" opacity="0.35" transform="rotate(-2.5 110 36)" />
          <rect x="44" y="12" width="132" height="48" rx="4" fill="none" stroke="#f5b82e" strokeWidth="1.5" opacity="0.45" transform="rotate(2.2 110 36)" />
          {/* Main camera frame */}
          <g className="thumb-shake-box">
            <rect x="46" y="14" width="128" height="44" rx="4" fill="#14141b" stroke="#f4f2ee" strokeWidth="1.8" />
            <rect x="60" y="42" width="100" height="3" fill="#34d399" />
            <rect x="102" y="24" width="16" height="18" rx="2" fill="#d97706" />
          </g>
        </svg>
      )}

      {conceptId === 'camera-lead-look-ahead' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-camera">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Hero on left third */}
          <rect x="48" y="34" width="15" height="22" rx="3" fill="#f4f2ee" />
          <rect x="55" y="38" width="6" height="4" fill="#09090c" />
          {/* Dotted lead line to reticle */}
          <line x1="66" y1="44" x2="146" y2="44" stroke={accent} strokeWidth="2" strokeDasharray="4 4" />
          <g className="thumb-reticle">
            <circle cx="154" cy="44" r="9" fill="none" stroke={accent} strokeWidth="2" />
            <line x1="154" y1="31" x2="154" y2="57" stroke={accent} strokeWidth="1.5" />
            <line x1="141" y1="44" x2="167" y2="44" stroke={accent} strokeWidth="1.5" />
          </g>
        </svg>
      )}

      {conceptId === 'randomized-variation-pitch-volume' && (
        <svg viewBox="0 0 220 72" className="thumb-svg thumb-audio">
          {[
            { x: 42, h: 20, c: '#f97316' },
            { x: 64, h: 38, c: '#f5b82e' },
            { x: 86, h: 28, c: '#f97316' },
            { x: 108, h: 46, c: '#ff6b4a' },
            { x: 130, h: 24, c: '#f5b82e' },
            { x: 152, h: 40, c: '#f97316' },
            { x: 174, h: 18, c: '#f5b82e' },
          ].map((b, i) => (
            <rect
              key={i}
              x={b.x}
              y={36 - b.h / 2}
              width="10"
              height={b.h}
              rx="3"
              fill={b.c}
              className={`thumb-bar thumb-bar--${i % 3}`}
            />
          ))}
        </svg>
      )}
    </div>
  );
};
