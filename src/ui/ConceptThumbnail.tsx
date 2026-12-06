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

      {conceptId === 'client-side-prediction' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Ghosted server ship trailing behind */}
          <polygon points="88,36 66,26 70,36 66,46" fill="none" stroke="#f5b82e" strokeWidth="2" />
          <line x1="90" y1="36" x2="132" y2="36" stroke="#f5b82e" strokeWidth="1.8" strokeDasharray="4 4" />
          {/* Local predicted ship */}
          <polygon points="158,36 134,25 139,36 134,47" fill={accent} className="thumb-reticle" />
        </svg>
      )}

      {conceptId === 'entity-interpolation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 30 48 Q 76 14 110 38 T 190 26" fill="none" stroke="rgba(245,184,46,0.4)" strokeWidth="2" />
          <rect x="44" y="34" width="7" height="7" fill="#f5b82e" />
          <rect x="106" y="34" width="7" height="7" fill="#f5b82e" />
          <rect x="166" y="26" width="7" height="7" fill="#f5b82e" />
          <rect x="132" y="27" width="16" height="16" fill={accent} stroke="#050507" strokeWidth="2" className="thumb-reticle" />
        </svg>
      )}

      {conceptId === 'optimistic-ui' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="38" y="18" width="58" height="36" fill="#18181f" stroke={accent} strokeWidth="2" />
          <text x="51" y="40" fill={accent} fontSize="11" fontFamily="JetBrains Mono" fontWeight="700">BUY</text>
          <line x1="100" y1="36" x2="132" y2="36" stroke="#f5b82e" strokeWidth="2" strokeDasharray="3 3" />
          <rect x="136" y="18" width="46" height="36" fill="#18181f" stroke="#3a3a4a" strokeWidth="2" />
          <text x="148" y="40" fill="#f4f2ee" fontSize="11" fontFamily="JetBrains Mono" fontWeight="700">+1</text>
        </svg>
      )}

      {conceptId === 'fitts-s-law' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="28" width="16" height="16" fill="#2a2a36" stroke="#9896a0" strokeWidth="1.5" />
          <line x1="56" y1="36" x2="128" y2="36" stroke={accent} strokeWidth="1.8" strokeDasharray="4 4" />
          <rect x="134" y="14" width="44" height="44" fill={accent} stroke="#050507" strokeWidth="2" className="thumb-burst" />
        </svg>
      )}

      {conceptId === 'hick-s-law' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* 4 clean focused slots */}
          {[32, 74, 116, 158].map((x, i) => (
            <rect
              key={x}
              x={x}
              y="22"
              width="32"
              height="28"
              fill={i === 2 ? accent : '#1e1e27'}
              stroke={i === 2 ? '#050507' : '#3a3a4a'}
              strokeWidth="2"
            />
          ))}
        </svg>
      )}

      {conceptId === 'pbr-physically-based-rendering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <radialGradient id="pbrOrb" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#fff7d6" />
              <stop offset="45%" stopColor={accent} />
              <stop offset="100%" stopColor="#261d08" />
            </radialGradient>
          </defs>
          <ellipse cx="110" cy="58" rx="44" ry="5" fill="#18181f" />
          <circle cx="110" cy="34" r="22" fill="url(#pbrOrb)" stroke="#050507" strokeWidth="2" className="thumb-burst" />
        </svg>
      )}

      {conceptId === 'shadow-maps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="48" cy="18" r="7" fill="#f5b82e" />
          <rect x="0" y="54" width="220" height="18" fill="#18181f" />
          {/* Cast shadow */}
          <polygon points="108,54 176,54 162,64 108,64" fill="#050507" opacity="0.85" />
          {/* Monolith */}
          <rect x="86" y="22" width="22" height="32" fill="#d6d3dc" stroke="#050507" strokeWidth="2" />
          <line x1="56" y1="22" x2="174" y2="54" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" />
        </svg>
      )}

      {conceptId === 'fresnel' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill="#14111d" stroke={accent} strokeWidth="4" className="thumb-burst" />
          <circle cx="110" cy="36" r="17" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.45" />
        </svg>
      )}

      {conceptId === 'height-fog' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="16" width="18" height="44" fill="#2a3242" opacity="0.35" />
          <rect x="74" y="22" width="20" height="38" fill="#2a3242" opacity="0.58" />
          <rect x="118" y="14" width="22" height="46" fill="#2a3242" opacity="0.82" />
          <rect x="162" y="26" width="24" height="34" fill="#3a455c" />
          <rect x="0" y="46" width="220" height="26" fill={accent} opacity="0.22" />
        </svg>
      )}

      {conceptId === 'wind-animation-trunk-branch-leaf' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill={accent} />
          <g className="thumb-reticle">
            <rect x="106" y="42" width="8" height="14" fill="#6b4c35" />
            <polygon points="110,12 88,44 132,44" fill={accent} stroke="#050507" strokeWidth="1.8" />
          </g>
          <path d="M 30 24 Q 52 18 74 24" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M 146 34 Q 168 28 190 34" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'spatial-audio-hrtf' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="96" cy="36" r="10" fill="#1c1c24" stroke="#f4f2ee" strokeWidth="1.8" />
          <circle cx="96" cy="36" r="24" fill="none" stroke="rgba(249,115,22,0.35)" strokeWidth="1.2" />
          <line x1="106" y1="36" x2="150" y2="36" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="150" y="28" width="16" height="16" fill={accent} className="thumb-burst" />
        </svg>
      )}

      {conceptId === 'occlusion-obstruction' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="54" cy="36" r="9" fill="#1c1c24" stroke="#34d399" strokeWidth="1.8" />
          <rect x="104" y="14" width="12" height="44" fill="#2b2b38" stroke="#f45b7a" strokeWidth="1.8" />
          <line x1="64" y1="36" x2="156" y2="36" stroke="#f45b7a" strokeWidth="1.8" strokeDasharray="4 3" />
          <rect x="156" y="28" width="16" height="16" fill={accent} />
        </svg>
      )}

      {conceptId === 'reverb-zones-convolution-reverb' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="18" width="44" height="36" fill="#18181f" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="88" y="14" width="44" height="44" fill="#18181f" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="142" y="10" width="44" height="52" fill="#18181f" stroke={accent} strokeWidth="2" />
          <circle cx="164" cy="36" r="10" fill="none" stroke={accent} strokeWidth="1.8" className="thumb-burst" />
        </svg>
      )}

      {conceptId === 'doppler-effect' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="122" cy="36" r="10" fill="none" stroke={accent} strokeWidth="1.5" opacity="0.9" />
          <circle cx="110" cy="36" r="18" fill="none" stroke={accent} strokeWidth="1.5" opacity="0.6" />
          <circle cx="94" cy="36" r="26" fill="none" stroke={accent} strokeWidth="1.5" opacity="0.35" />
          <polygon points="146,36 122,27 126,36 122,45" fill={accent} className="thumb-reticle" />
        </svg>
      )}

      {conceptId === 'adaptive-dynamic-music' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="36" y="16" width="148" height="7" fill="#34d399" />
          <rect x="36" y="28" width="118" height="7" fill="#38bdf8" />
          <rect x="36" y="40" width="84" height="7" fill="#f5b82e" />
          <rect x="36" y="52" width="52" height="7" fill={accent} />
        </svg>
      )}

      {conceptId === 'culling-frustum-occlusion-distance-small-object' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="54,36 174,10 174,62" fill="rgba(59,130,246,0.16)" stroke={accent} strokeWidth="1.5" />
          <rect x="48" y="30" width="12" height="12" fill="#f4f2ee" />
          <rect x="116" y="28" width="8" height="8" fill="#34d399" />
          <rect x="144" y="38" width="8" height="8" fill="#34d399" />
          <rect x="92" y="10" width="8" height="8" fill="#3a3a4a" />
          <rect x="112" y="58" width="8" height="8" fill="#3a3a4a" />
        </svg>
      )}

      {conceptId === 'lod-level-of-detail' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="56" cy="36" r="18" fill="none" stroke="#34d399" strokeWidth="2" />
          <polygon points="118,18 134,27 134,45 118,54 102,45 102,27" fill="none" stroke="#f5b82e" strokeWidth="2" />
          <polygon points="172,22 184,48 160,48" fill="none" stroke="#f45b7a" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'frame-budget' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="28" x2="196" y2="28" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 3" />
          {[32, 52, 72, 92, 112, 132, 152, 172].map((x, i) => {
            const h = i === 4 ? 48 : 22 + (i % 3) * 6;
            return (
              <rect
                key={x}
                x={x}
                y={60 - h}
                width="12"
                height={h}
                fill={i === 4 ? '#f45b7a' : accent}
              />
            );
          })}
        </svg>
      )}

      {conceptId === 'overdraw' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="64" y="16" width="52" height="40" fill="rgba(59,130,246,0.28)" stroke={accent} strokeWidth="1.2" />
          <rect x="84" y="20" width="52" height="40" fill="rgba(245,184,46,0.28)" stroke="#f5b82e" strokeWidth="1.2" />
          <rect x="104" y="14" width="52" height="40" fill="rgba(244,63,94,0.35)" stroke="#f43f5e" strokeWidth="1.2" />
        </svg>
      )}

      {conceptId === 'telemetry-heatmaps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="16" width="152" height="40" fill="#15151d" stroke="#3a3a4a" strokeWidth="1.5" />
          <circle cx="96" cy="36" r="16" fill="rgba(244,63,94,0.32)" className="thumb-burst" />
          <circle cx="96" cy="36" r="7" fill="#f43f5e" />
          <circle cx="152" cy="34" r="10" fill="rgba(245,184,46,0.28)" />
        </svg>
      )}

      {conceptId === 'instancing-batching' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2].map((row) => (
              <rect
                key={`${col}-${row}`}
                x={46 + col * 26}
                y={16 + row * 15}
                width="16"
                height="10"
                fill={accent}
                opacity="0.82"
              />
            ))
          )}
          <rect x="40" y="11" width="140" height="50" fill="none" stroke="#34d399" strokeWidth="1.8" strokeDasharray="5 3" />
        </svg>
      )}

      {conceptId === 'frame-pacing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="36" x2="196" y2="36" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 3" />
          {[32, 52, 72, 92, 112, 132, 152, 172].map((x, i) => {
            const jitter = i < 4 ? (i % 2 === 0 ? 18 : 48) : 34;
            return (
              <rect
                key={x}
                x={x}
                y={64 - jitter}
                width="12"
                height={jitter}
                fill={i < 4 ? '#f45b7a' : '#34d399'}
              />
            );
          })}
        </svg>
      )}

      {conceptId === 'cpu-bound-vs-gpu-bound' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <text x="34" y="28" fill="#34d399" fontSize="9" fontFamily="JetBrains Mono" fontWeight="700">CPU</text>
          <rect x="64" y="18" width="58" height="13" fill="#34d399" />
          <text x="34" y="50" fill="#f45b7a" fontSize="9" fontFamily="JetBrains Mono" fontWeight="700">GPU</text>
          <rect x="64" y="40" width="122" height="13" fill="#f45b7a" />
          <line x1="138" y1="10" x2="138" y2="62" stroke="#f5b82e" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      )}

      {conceptId === 'linear-colour-space' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <linearGradient id="linGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#141418" />
              <stop offset="50%" stopColor="#f5b82e" />
              <stop offset="100%" stopColor="#fff7e0" />
            </linearGradient>
          </defs>
          <rect x="30" y="18" width="160" height="16" fill="url(#linGrad)" stroke="#050507" strokeWidth="1.5" />
          <path d="M 30 56 Q 110 54 190 40" fill="none" stroke="#facc15" strokeWidth="2" />
          <line x1="30" y1="56" x2="190" y2="40" stroke="#9896a0" strokeWidth="1.2" strokeDasharray="3 3" />
        </svg>
      )}

      {conceptId === 'tone-mapping-aces-agx' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="34" y1="56" x2="186" y2="56" stroke="#3a3a4a" strokeWidth="1.5" />
          <line x1="34" y1="16" x2="186" y2="16" stroke="#f45b7a" strokeWidth="1.2" strokeDasharray="4 3" />
          <polyline points="34,56 104,16 186,16" fill="none" stroke="#9896a0" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M 34 56 C 84 54 114 20 186 18" fill="none" stroke={accent} strokeWidth="2.5" />
        </svg>
      )}

      {conceptId === 'vignetting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <radialGradient id="vigGrad" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#f5b82e" stopOpacity="0.65" />
              <stop offset="60%" stopColor="#1c1c24" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#050507" stopOpacity="0.95" />
            </radialGradient>
          </defs>
          <rect x="30" y="10" width="160" height="52" fill="url(#vigGrad)" stroke={accent} strokeWidth="1.5" />
          <circle cx="110" cy="36" r="10" fill="#f5b82e" />
        </svg>
      )}

      {conceptId === 'debounce-throttle' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Rapid raw event ticks on top */}
          {[32, 42, 52, 62, 72, 82, 118, 128, 138, 148].map((x) => (
            <rect key={x} x={x} y="16" width="4" height="14" fill="#9896a0" />
          ))}
          <line x1="26" y1="36" x2="194" y2="36" stroke="#282834" strokeWidth="1.5" />
          {/* Clean debounced/throttled fires below */}
          <rect x="86" y="42" width="10" height="16" fill={accent} />
          <rect x="154" y="42" width="10" height="16" fill={accent} />
        </svg>
      )}

      {conceptId === 'progressive-disclosure' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="42" y="12" width="136" height="12" fill={accent} />
          <rect x="42" y="28" width="136" height="12" fill="#252530" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="42" y="44" width="136" height="16" fill="#131318" stroke={accent} strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="72" y="55" fill="#9896a0" fontSize="8" fontFamily="JetBrains Mono">ADVANCED ▾</text>
        </svg>
      )}

      {conceptId === 'skeleton-screens-placeholders' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="152" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="44" y="22" width="24" height="24" fill="#2a2a36" />
          <rect x="76" y="24" width="82" height="8" fill={accent} opacity="0.55" />
          <rect x="76" y="36" width="54" height="7" fill="#2a2a36" />
        </svg>
      )}

      {conceptId === 'ambience-beds' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 24 22 Q 70 14 116 22 T 196 22" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <path d="M 24 38 Q 70 32 116 38 T 196 38" fill="none" stroke={accent} strokeWidth="2" />
          <path d="M 24 54 Q 70 48 116 54 T 196 54" fill="none" stroke="#34d399" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'audio-lod' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="88" cy="36" r="10" fill="none" stroke="#34d399" strokeWidth="1.5" />
          <circle cx="88" cy="36" r="22" fill="none" stroke="#f5b82e" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="88" cy="36" r="32" fill="none" stroke="#f45b7a" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="88" cy="36" r="4" fill="#f4f2ee" />
          <rect x="136" y="30" width="12" height="12" fill={accent} className="thumb-reticle" />
        </svg>
      )}

      {conceptId === 'sound-priority-voice-limiting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[32, 62, 92, 122].map((x, i) => (
            <rect
              key={x}
              x={x}
              y="22"
              width="22"
              height="28"
              fill={i === 0 ? '#f45b7a' : i < 3 ? '#f5b82e' : '#34d399'}
              stroke="#050507"
              strokeWidth="1.5"
            />
          ))}
          <rect x="152" y="22" width="22" height="28" fill="none" stroke="#3a3a4a" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="182" y="22" width="12" height="28" fill="none" stroke="#3a3a4a" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      )}

      {conceptId === 'variable-jump-height' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Short tap hop */}
          <path d="M 38 54 Q 68 28 98 54" fill="none" stroke="#f5b82e" strokeWidth="2" />
          {/* Full held jump */}
          <path d="M 106 54 Q 146 6 186 54" fill="none" stroke={accent} strokeWidth="2.2" />
          <rect x="64" y="34" width="10" height="14" rx="2" fill="#f4f2ee" opacity="0.55" />
          <rect x="142" y="14" width="10" height="14" rx="2" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'apex-hang-gravity-modulation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="0" y="56" width="60" height="16" fill="#18181f" />
          <rect x="160" y="56" width="60" height="16" fill="#18181f" />
          {/* Apex float band */}
          <rect x="70" y="14" width="80" height="16" fill="rgba(245,184,46,0.16)" stroke="#f5b82e" strokeWidth="1.2" strokeDasharray="4 3" />
          <path d="M 42 54 Q 110 6 178 54" fill="none" stroke={accent} strokeWidth="2.2" />
          <rect x="104" y="15" width="12" height="16" rx="2" fill="#f4f2ee" className="thumb-reticle" />
        </svg>
      )}

      {conceptId === 'fast-fall' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="0" y="56" width="220" height="16" fill="#18181f" />
          <rect x="0" y="56" width="220" height="3" fill="#34d399" />
          {/* Floaty 1x baseline arc */}
          <path d="M 44 54 Q 108 4 172 54" fill="none" stroke="#9896a0" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Snappy fast-fall drop */}
          <path d="M 44 54 Q 88 4 114 54" fill="none" stroke={accent} strokeWidth="2.4" />
          <polygon points="114,50 108,38 120,38" fill={accent} />
        </svg>
      )}

      {conceptId === 'corner-correction' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Overhead ceiling with tight chimney */}
          <rect x="24" y="14" width="64" height="16" fill="#25252e" stroke="#050507" strokeWidth="1.5" />
          <rect x="132" y="14" width="64" height="16" fill="#25252e" stroke="#050507" strokeWidth="1.5" />
          {/* Cyan forgiveness strips */}
          <rect x="80" y="26" width="8" height="4" fill="#06b6d4" />
          <rect x="132" y="26" width="8" height="4" fill="#06b6d4" />
          {/* Player nudging cleanly past edge */}
          <path d="M 86 56 L 86 38 Q 92 30 104 28 L 104 12" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="3 3" />
          <rect x="98" y="34" width="14" height="20" rx="2" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'percentile-frame-times-p99-1-lows' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="34" width="16" height="24" fill="#34d399" />
          <rect x="54" y="20" width="16" height="38" fill="#34d399" />
          <rect x="74" y="30" width="16" height="28" fill="#3b82f6" />
          <rect x="94" y="44" width="16" height="14" fill="#3b82f6" />
          <rect x="114" y="50" width="16" height="8" fill="#f5b82e" />
          <rect x="158" y="42" width="18" height="16" fill="#f45b7a" />
          <line x1="152" y1="12" x2="152" y2="60" stroke="#f45b7a" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="156" y="22" fill="#f45b7a" fontSize="8" fontFamily="JetBrains Mono" fontWeight="700">p99</text>
        </svg>
      )}

      {conceptId === 'hitches-stutter' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[28, 46, 64, 82, 134, 152, 170].map((x) => (
            <rect key={x} x={x} y="34" width="12" height="22" fill="#34d399" />
          ))}
          <rect x="100" y="14" width="28" height="42" fill="#f45b7a" stroke="#050507" strokeWidth="1.5" />
          <text x="103" y="39" fill="#050507" fontSize="7.5" fontFamily="JetBrains Mono" fontWeight="700">WAIT</text>
        </svg>
      )}

      {conceptId === 'impostors' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Near full pine */}
          <polygon points="62,14 44,54 80,54" fill="#22c55e" stroke="#050507" strokeWidth="1.5" />
          {/* Far 2-tri billboard quad */}
          <rect x="136" y="20" width="32" height="34" fill="rgba(245,184,46,0.14)" stroke="#f5b82e" strokeWidth="1.5" />
          <line x1="136" y1="20" x2="168" y2="54" stroke="#f5b82e" strokeWidth="1.2" strokeDasharray="3 3" />
          <polygon points="152,24 142,50 162,50" fill="#34d399" opacity="0.7" />
        </svg>
      )}

      {conceptId === 'lag-compensation-rewind' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Rewound ghost hitbox */}
          <rect x="64" y="24" width="24" height="24" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 3" />
          {/* Arrow showing server rewind */}
          <line x1="138" y1="36" x2="94" y2="36" stroke="#f5b82e" strokeWidth="1.8" strokeDasharray="3 3" />
          {/* Current server hitbox */}
          <rect x="142" y="24" width="24" height="24" fill="rgba(245,184,46,0.2)" stroke="#f5b82e" strokeWidth="2" />
          {/* Crosshair on rewound hitbox */}
          <circle cx="76" cy="36" r="5" fill="#f45b7a" />
        </svg>
      )}

      {conceptId === 'rollback-netcode' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[32, 54, 76, 98, 120, 142, 164].map((x, i) => (
            <rect
              key={x}
              x={x}
              y="26"
              width="16"
              height="20"
              fill={i < 3 ? '#34d399' : i < 5 ? '#f5b82e' : '#f45b7a'}
              stroke="#050507"
              strokeWidth="1.5"
            />
          ))}
          <path d="M 172 20 Q 130 4 86 20" fill="none" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'rubber-banding-network' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 30 44 L 96 44 L 78 24 L 146 24 L 128 46 L 190 46" fill="none" stroke="#f45b7a" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M 30 44 Q 110 34 190 46" fill="none" stroke={accent} strokeWidth="2.2" />
          <circle cx="146" cy="24" r="4" fill="#f45b7a" />
        </svg>
      )}

      {conceptId === 'acceleration-curves' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="34" y1="56" x2="186" y2="56" stroke="#3a3a4a" strokeWidth="1.5" />
          {/* Raw instant step */}
          <polyline points="34,56 34,18 186,18" fill="none" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="3 3" />
          {/* Smooth S-curve acceleration */}
          <path d="M 34 56 C 84 56 96 18 186 18" fill="none" stroke={accent} strokeWidth="2.5" />
        </svg>
      )}

      {conceptId === 'deceleration-friction-curves' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="0" y="54" width="220" height="18" fill="#18181f" />
          <rect x="0" y="54" width="220" height="3" fill="#34d399" />
          <path d="M 36 46 L 136 46" stroke={accent} strokeWidth="2" strokeDasharray="5 3" />
          <rect x="136" y="32" width="14" height="22" rx="2" fill="#f4f2ee" />
          <line x1="158" y1="24" x2="158" y2="54" stroke="#f5b82e" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'air-control' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="52" width="52" height="8" fill="#25252e" />
          <rect x="30" y="16" width="52" height="8" fill="#25252e" />
          {/* Locked ballistic arc */}
          <path d="M 56 50 Q 112 10 168 50" fill="none" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="4 4" />
          {/* Steered mid-air U-turn */}
          <path d="M 56 50 Q 124 30 62 24" fill="none" stroke={accent} strokeWidth="2.4" />
          <rect x="92" y="28" width="12" height="16" rx="2" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'camera-damping-smoothing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {/* Rigid jagged camera path */}
          <polyline points="28,50 64,50 64,34 108,34 108,20 152,20 152,38 192,38" fill="none" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="3 3" />
          {/* Smooth damped curve */}
          <path d="M 28 50 C 60 50 74 34 108 30 C 136 26 154 34 192 38" fill="none" stroke={accent} strokeWidth="2.5" />
        </svg>
      )}

      {conceptId === 'bloom-glare' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <radialGradient id="bloomGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="35%" stopColor={accent} stopOpacity="0.8" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="36" r="30" fill="url(#bloomGlow)" className="thumb-burst" />
          <circle cx="110" cy="36" r="9" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'chromatic-aberration' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="104,14 78,56 130,56" fill="none" stroke="#ff3366" strokeWidth="2" opacity="0.85" />
          <polygon points="110,14 84,56 136,56" fill="none" stroke="#34d399" strokeWidth="2" opacity="0.9" />
          <polygon points="116,14 90,56 142,56" fill="none" stroke="#06b6d4" strokeWidth="2" opacity="0.85" />
        </svg>
      )}

      {conceptId === 'depth-of-field-bokeh' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="54" cy="36" r="14" fill="rgba(236,72,153,0.28)" stroke="#ec4899" strokeWidth="1" />
          <circle cx="110" cy="36" r="12" fill="#34d399" stroke="#ffffff" strokeWidth="2" />
          <circle cx="166" cy="36" r="16" fill="rgba(6,182,212,0.28)" stroke="#06b6d4" strokeWidth="1" />
        </svg>
      )}

      {/* Wave 3 · World 01 */}
      {conceptId === 'impact-frame' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="64" y="10" width="92" height="52" fill="#ffffff" opacity="0.14" />
          <polygon points="110,10 119,30 142,26 124,40 138,58 114,47 96,60 100,40 80,32 102,29" fill="#ffffff" stroke={accent} strokeWidth="2" className="thumb-burst" />
          <rect x="34" y="28" width="16" height="20" fill="#131318" stroke="#ffffff" strokeWidth="2" />
          <rect x="170" y="24" width="16" height="24" fill="#ffffff" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'ledge-forgiveness' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="108" y="34" width="84" height="26" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="102" y="34" width="10" height="10" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.2" strokeDasharray="2 2" />
          <path d="M 48 56 Q 82 28 104 38 L 116 26" fill="none" stroke={accent} strokeWidth="2.2" />
          <rect x="114" y="16" width="14" height="18" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'step-up-step-offset' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="24,56 76,56 76,48 118,48 118,40 160,40 160,32 198,32" fill="none" stroke="#3a3a4a" strokeWidth="2" />
          <path d="M 38 46 L 74 46 L 78 38 L 116 38 L 120 30 L 166 30" fill="none" stroke={accent} strokeWidth="2.2" />
          <rect x="164" y="14" width="14" height="16" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'easing-curves' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="36" y1="56" x2="184" y2="16" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="4 3" />
          <path d="M 36 56 C 98 56 122 16 184 16" fill="none" stroke={accent} strokeWidth="2.6" />
          <circle cx="110" cy="36" r="4.5" fill="#f4f2ee" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {/* Wave 3 · World 02 */}
      {conceptId === 'perceived-latency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="18" width="164" height="12" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="28" y="18" width="130" height="12" fill="#9896a0" opacity="0.35" />
          <rect x="28" y="40" width="164" height="12" fill="#1c1c24" stroke={accent} strokeWidth="1.4" />
          <rect x="28" y="40" width="130" height="12" fill={accent} opacity="0.85" />
          <circle cx="34" cy="46" r="3" fill="#09090c" />
        </svg>
      )}

      {conceptId === 'prefetching' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="20" width="44" height="32" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="88" y="20" width="44" height="32" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <rect x="146" y="20" width="44" height="32" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <path d="M 110 10 L 110 18 M 106 14 L 110 18 L 114 14" stroke={accent} strokeWidth="2" fill="none" />
          <rect x="95" y="38" width="30" height="6" fill={accent} opacity="0.8" />
        </svg>
      )}

      {conceptId === 'visual-hierarchy' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="96" height="12" fill="#f4f2ee" />
          <rect x="34" y="31" width="140" height="6" fill="#9896a0" opacity="0.55" />
          <rect x="34" y="41" width="110" height="5" fill="#9896a0" opacity="0.35" />
          <rect x="34" y="51" width="64" height="12" fill={accent} />
          <rect x="106" y="51" width="44" height="12" fill="none" stroke="#3a3a4a" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'focus-states-controller-navigation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="16" width="38" height="18" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="91" y="16" width="38" height="18" fill="#1c1c24" stroke={accent} strokeWidth="2.4" />
          <rect x="138" y="16" width="38" height="18" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="44" y="40" width="38" height="18" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="91" y="40" width="38" height="18" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="138" y="40" width="38" height="18" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <path d="M 110 34 L 110 40" stroke={accent} strokeWidth="1.8" strokeDasharray="2 2" />
        </svg>
      )}

      {/* Wave 3 · World 03 */}
      {conceptId === 'hdr-rendering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="32" y="16" width="74" height="40" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="44" y="26" width="50" height="20" fill="#ffffff" opacity="0.9" />
          <rect x="114" y="16" width="74" height="40" fill="#1c1c24" stroke={accent} strokeWidth="1.4" />
          <rect x="126" y="24" width="50" height="24" fill={accent} opacity="0.45" />
          <rect x="134" y="29" width="34" height="14" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'image-based-lighting-ibl' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <radialGradient id="iblSphere" cx="38%" cy="32%" r="60%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor={accent} />
              <stop offset="100%" stopColor="#131318" />
            </radialGradient>
          </defs>
          <ellipse cx="110" cy="36" rx="74" ry="24" fill="none" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="4 3" />
          <circle cx="110" cy="36" r="18" fill="url(#iblSphere)" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      )}

      {conceptId === 'area-lights' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="64" y="10" width="92" height="10" fill="#ffffff" stroke={accent} strokeWidth="1.6" />
          <polygon points="64,20 156,20 186,58 34,58" fill={accent} opacity="0.18" />
          <rect x="60" y="54" width="100" height="6" fill={accent} opacity="0.7" />
        </svg>
      )}

      {/* Wave 3 · World 05 */}
      {conceptId === 'draw-calls' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={26 + i * 13} y={20 + (i % 2) * 14} width="9" height="14" fill="#9896a0" opacity="0.7" />
          ))}
          <path d="M 110 36 L 130 36" stroke={accent} strokeWidth="2" />
          <rect x="136" y="18" width="56" height="36" fill={accent} opacity="0.28" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'time-slicing-amortization' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="32" y="12" width="16" height="46" fill="#ef4444" opacity="0.8" />
          <line x1="22" y1="36" x2="198" y2="36" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 3" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={74 + i * 24} y={40} width="16" height="18" fill={accent} opacity="0.9" />
          ))}
        </svg>
      )}

      {conceptId === 'memory-pools-allocation-free-frames' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect
              key={i}
              x={30 + (i % 4) * 42}
              y={16 + Math.floor(i / 4) * 24}
              width="34"
              height="16"
              fill={i % 3 === 0 ? accent : '#1c1c24'}
              stroke={accent}
              strokeWidth="1.4"
              opacity={i % 3 === 0 ? 0.9 : 0.45}
            />
          ))}
        </svg>
      )}

      {/* Wave 4 · World 01 */}
      {conceptId === 'input-buffering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="28" width="66" height="16" fill="#23222b" stroke="#9896a0" strokeWidth="1.2" />
          <rect x="92" y="28" width="42" height="16" fill={accent} opacity="0.28" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2" />
          <rect x="134" y="24" width="58" height="24" fill={accent} opacity="0.88" />
          <circle cx="114" cy="36" r="4" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'animation-cancelling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="30" width="38" height="14" fill="#f59e0b" opacity="0.85" />
          <rect x="66" y="30" width="34" height="14" fill="#ef4444" opacity="0.9" />
          <rect x="102" y="30" width="56" height="14" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 2" />
          <path d="M 110 30 L 138 14 L 184 14" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="110" cy="30" r="4" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'slope-handling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="24,58 106,58 196,24 196,58" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.6" />
          <line x1="106" y1="54" x2="188" y2="22" stroke={accent} strokeWidth="2.4" />
          <rect x="142" y="20" width="14" height="16" fill="#f4f2ee" transform="rotate(-20 149 28)" />
        </svg>
      )}

      {conceptId === 'affordance' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="38" width="34" height="18" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <path d="M 47 32 L 47 16 M 41 22 L 47 16 L 53 22" stroke={accent} strokeWidth="2" fill="none" />
          <rect x="93" y="20" width="34" height="36" fill="#23222b" stroke="#f59e0b" strokeWidth="1.8" />
          <polyline points="104,22 112,34 102,42 114,54" fill="none" stroke="#f59e0b" strokeWidth="1.8" />
          <polygon points="154,56 164,34 174,56 184,34 194,56" fill="#ef4444" opacity="0.85" />
        </svg>
      )}

      {/* Wave 4 · World 02 */}
      {conceptId === 'tick-rate' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <line key={i} x1={26 + i * 21} y1="16" x2={26 + i * 21} y2="56" stroke={i % 2 === 0 ? accent : '#3a3a4a'} strokeWidth={i % 2 === 0 ? 2 : 1.2} />
          ))}
          <path d="M 26 42 Q 110 18 194 42" fill="none" stroke="#f4f2ee" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'extrapolation-dead-reckoning' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 28 48 Q 84 42 120 32" fill="none" stroke="#f4f2ee" strokeWidth="2.4" />
          <line x1="120" y1="32" x2="188" y2="16" stroke={accent} strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="120" cy="32" r="4.5" fill="#f4f2ee" />
          <circle cx="188" cy="16" r="4.5" fill="none" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'instant-feedback' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="82" y="22" width="56" height="28" fill={accent} opacity="0.22" stroke={accent} strokeWidth="2" />
          <rect x="70" y="14" width="80" height="44" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.55" className="thumb-burst" />
          <circle cx="110" cy="36" r="5" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'loading-masking-corridors-elevators-fades' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="14" width="54" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="86" y="22" width="48" height="28" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.8" />
          <rect x="140" y="14" width="54" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.5" />
          <path d="M 94 36 L 126 36 M 120 31 L 126 36 L 120 41" stroke={accent} strokeWidth="2" fill="none" />
        </svg>
      )}

      {/* Wave 4 · World 03 */}
      {conceptId === 'shadow-bias-acne-peter-panning' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="48" width="152" height="10" fill="#23222b" />
          <rect x="64" y="20" width="30" height="28" fill="#f4f2ee" />
          <line x1="68" y1="24" x2="90" y2="24" stroke="#131318" strokeWidth="2" />
          <line x1="68" y1="30" x2="90" y2="30" stroke="#131318" strokeWidth="2" />
          <line x1="68" y1="36" x2="90" y2="36" stroke="#131318" strokeWidth="2" />
          <rect x="128" y="18" width="30" height="26" fill={accent} />
          <ellipse cx="152" cy="52" rx="18" ry="4" fill="#09090c" stroke={accent} strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      )}

      {conceptId === 'clear-coat' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill={accent} opacity="0.55" stroke={accent} strokeWidth="1.5" />
          <circle cx="110" cy="36" r="22" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeDasharray="24 90" />
          <path d="M 96 24 Q 110 18 124 26" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="square" />
        </svg>
      )}

      {conceptId === 'pcf-pcss-soft-shadows' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="52" y="14" width="14" height="44" fill="#f4f2ee" />
          <polygon points="66,58 178,44 184,58" fill={accent} opacity="0.22" />
          <polygon points="66,58 148,50 152,58" fill={accent} opacity="0.52" />
          <polygon points="66,58 112,54 114,58" fill="#09090c" opacity="0.9" />
        </svg>
      )}

      {/* Wave 4 · World 05 */}
      {conceptId === 'state-changes' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={28 + i * 18} y="18" width="12" height="14" fill={['#3b82f6', '#f59e0b', '#ec4899', '#22c55e'][i]} />
          ))}
          <path d="M 106 25 L 122 25" stroke="#9896a0" strokeWidth="1.8" />
          <rect x="130" y="16" width="28" height="18" fill="#3b82f6" />
          <rect x="162" y="16" width="28" height="18" fill="#f59e0b" />
          <rect x="130" y="38" width="28" height="18" fill="#ec4899" />
          <rect x="162" y="38" width="28" height="18" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'data-oriented-design-cache-locality' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={28 + i * 28} y="16" width="12" height="14" fill={i % 2 === 0 ? '#ef4444' : '#23222b'} stroke="#3a3a4a" strokeWidth="1" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect key={i} x={28 + i * 21} y="42" width="19" height="14" fill={accent} opacity="0.9" />
          ))}
        </svg>
      )}

      {conceptId === 'kill-switches-feature-flags' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="20" width="66" height="32" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.6" />
          <rect x="40" y="26" width="24" height="20" fill="#22c55e" />
          <rect x="120" y="20" width="66" height="32" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <rect x="156" y="26" width="24" height="20" fill={accent} />
        </svg>
      )}

      {/* Wave 5 · World 01 */}
      {conceptId === 'juice' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="14" fill={accent} className="thumb-burst" />
          <polygon points="110,8 115,20 105,20" fill="#facc15" />
          <polygon points="110,64 115,52 105,52" fill="#facc15" />
          <polygon points="74,36 86,31 86,41" fill="#ffffff" />
          <polygon points="146,36 134,31 134,41" fill="#ffffff" />
          <circle cx="84" cy="18" r="3" fill="#facc15" />
          <circle cx="140" cy="54" r="3.5" fill={accent} />
          <circle cx="144" cy="18" r="2.5" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'animation-principles-anticipation-follow-through-overshoot' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 32 48 Q 52 56 68 44 T 142 22 Q 164 14 176 28 Q 184 36 190 34" fill="none" stroke={accent} strokeWidth="2.4" />
          <rect x="44" y="42" width="16" height="10" fill="#9896a0" opacity="0.6" />
          <rect x="136" y="14" width="12" height="20" fill="#f4f2ee" transform="skewX(-14)" />
          <rect x="178" y="24" width="14" height="16" fill={accent} opacity="0.85" />
        </svg>
      )}

      {conceptId === 'inverse-kinematics-ik-foot-planting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="24,58 106,58 106,42 196,42" fill="none" stroke="#3a3a4a" strokeWidth="2" />
          <circle cx="106" cy="22" r="5" fill="#f4f2ee" />
          <polyline points="102,26 88,42 90,56" fill="none" stroke={accent} strokeWidth="2.4" />
          <polyline points="110,26 124,32 122,41" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="90" cy="56" r="3" fill="#22c55e" />
          <circle cx="122" cy="41" r="3" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'signifiers' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="44" width="28" height="10" fill={accent} />
          <polyline points="62,49 116,49 116,36 160,36" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 3" />
          <rect x="162" y="16" width="14" height="40" fill="#1c1c24" stroke="#22c55e" strokeWidth="2" />
          <circle cx="169" cy="24" r="3" fill="#22c55e" />
        </svg>
      )}

      {/* Wave 5 · World 02 */}
      {conceptId === 'graceful-degradation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="38" height="44" fill={accent} opacity="0.9" />
          <rect x="76" y="22" width="38" height="36" fill={accent} opacity="0.65" />
          <rect x="124" y="32" width="38" height="26" fill={accent} opacity="0.4" />
          <rect x="172" y="42" width="22" height="16" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'progressive-enhancement' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="32" y="46" width="156" height="12" fill={accent} opacity="0.95" />
          <rect x="48" y="30" width="124" height="12" fill={accent} opacity="0.6" />
          <rect x="68" y="14" width="84" height="12" fill={accent} opacity="0.32" stroke={accent} strokeWidth="1.2" />
        </svg>
      )}

      {conceptId === 'gestalt-principles' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="16" width="76" height="40" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2" />
          <rect x="36" y="24" width="24" height="10" fill={accent} />
          <rect x="66" y="24" width="26" height="10" fill={accent} opacity="0.7" />
          <rect x="36" y="38" width="56" height="10" fill="#23222b" />
          <rect x="118" y="16" width="76" height="40" fill="none" stroke="#9896a0" strokeWidth="1.2" strokeDasharray="3 2" />
          <circle cx="140" cy="36" r="8" fill="#f4f2ee" />
          <circle cx="168" cy="36" r="8" fill="#f4f2ee" opacity="0.55" />
        </svg>
      )}

      {conceptId === 'jitter-buffer' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[30, 38, 62, 69, 96].map((x, i) => (
            <rect key={i} x={x} y="16" width="5" height="14" fill="#ef4444" opacity="0.85" />
          ))}
          <rect x="108" y="14" width="14" height="44" fill={accent} opacity="0.25" stroke={accent} strokeWidth="1.6" />
          {[134, 150, 166, 182, 198].map((x, i) => (
            <rect key={i} x={x} y="42" width="5" height="14" fill={accent} />
          ))}
        </svg>
      )}

      {/* Wave 5 · World 03 */}
      {conceptId === 'ambient-occlusion-ssao-gtao-rtao' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="40" y="14" width="140" height="44" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="70" y="22" width="80" height="36" fill="#09090c" opacity="0.75" />
          <rect x="82" y="28" width="56" height="30" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.5" />
        </svg>
      )}

      {conceptId === 'planar-reflections' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="38" x2="196" y2="38" stroke={accent} strokeWidth="1.8" />
          <polygon points="110,12 90,34 130,34" fill="#f4f2ee" />
          <polygon points="110,64 90,42 130,42" fill={accent} opacity="0.4" />
        </svg>
      )}

      {conceptId === 'film-grain-sensor-noise' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="160" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.2" />
          {[42, 58, 72, 86, 98, 114, 128, 144, 158, 174].map((x, i) => (
            <g key={i}>
              <rect x={x} y={20 + (i * 13) % 28} width="3" height="3" fill={accent} opacity={0.35 + (i % 3) * 0.25} />
              <rect x={x + 6} y={24 + (i * 19) % 24} width="2" height="2" fill="#f4f2ee" opacity="0.5" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'thin-film-interference' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <linearGradient id="thinFilmGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="45%" stopColor="#ec4899" />
              <stop offset="80%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
          </defs>
          <circle cx="110" cy="36" r="22" fill="url(#thinFilmGrad)" opacity="0.82" stroke="#ffffff" strokeWidth="1.6" />
          <ellipse cx="102" cy="28" rx="6" ry="3" fill="#ffffff" opacity="0.7" transform="rotate(-25 102 28)" />
        </svg>
      )}

      {/* Wave 5 · World 05 */}
      {conceptId === 'hlod' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={28 + (i % 3) * 18} y={20 + Math.floor(i / 3) * 18} width="12" height="12" fill="#9896a0" />
          ))}
          <path d="M 94 36 L 118 36 M 112 31 L 118 36 L 112 41" stroke={accent} strokeWidth="2" fill="none" />
          <rect x="128" y="18" width="60" height="36" fill={accent} opacity="0.3" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'shader-precompilation-pipeline-cache' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={32 + i * 32} y="24" width="24" height="24" fill={i < 4 ? '#22c55e' : accent} opacity={i < 4 ? 0.35 : 0.85} stroke={i < 4 ? '#22c55e' : accent} strokeWidth="1.6" />
          ))}
        </svg>
      )}

      {conceptId === 'bandwidth-bound-fill-rate-bound' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="18" width="52" height="10" fill="#22c55e" />
          <rect x="28" y="32" width="136" height="10" fill={accent} />
          <rect x="28" y="46" width="164" height="10" fill="#ef4444" />
        </svg>
      )}

      {conceptId === 'a-b-captures' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="32" y="14" width="76" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="112" y="14" width="76" height="44" fill={accent} opacity="0.28" stroke={accent} strokeWidth="1.4" />
          <line x1="110" y1="8" x2="110" y2="64" stroke="#ffffff" strokeWidth="2" />
        </svg>
      )}

      {/* Wave 6 · World 01 */}
      {conceptId === 'aim-assist-magnetism' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="34,42 184,14 184,58" fill={accent} opacity="0.14" stroke={accent} strokeWidth="1" strokeDasharray="3 2" />
          <line x1="34" y1="42" x2="176" y2="42" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="4 3" />
          <path d="M 34 42 Q 112 42 164 26" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="164" cy="26" r="8" fill="none" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="164" cy="26" r="3" fill={accent} />
        </svg>
      )}

      {conceptId === 'procedural-animation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 28 52 Q 70 28 110 42 T 192 26" fill="none" stroke="#3a3a4a" strokeWidth="1.4" strokeDasharray="3 3" />
          <g transform="translate(110, 36) rotate(14)">
            <rect x="-7" y="-14" width="14" height="20" fill="#f4f2ee" />
            <circle cx="0" cy="-20" r="5" fill={accent} />
            <line x1="-4" y1="6" x2="-12" y2="18" stroke={accent} strokeWidth="2.2" />
            <line x1="4" y1="6" x2="14" y2="16" stroke={accent} strokeWidth="2.2" />
            <path d="M -7 -10 Q -24 -6 -34 -14" fill="none" stroke={accent} strokeWidth="2" />
          </g>
        </svg>
      )}

      {conceptId === 'core-loop' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill="none" stroke={accent} strokeWidth="2.2" strokeDasharray="24 10" />
          <rect x="104" y="10" width="12" height="8" fill="#f4f2ee" />
          <rect x="128" y="32" width="12" height="8" fill={accent} />
          <rect x="104" y="54" width="12" height="8" fill="#22c55e" />
          <rect x="80" y="32" width="12" height="8" fill="#38bdf8" />
        </svg>
      )}

      {conceptId === 'discoverability-secrets' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="84" height="44" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.5" />
          <rect x="118" y="14" width="68" height="44" fill="#131318" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <polyline points="118,18 112,30 120,40 114,54" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="142" y="30" width="22" height="16" fill={accent} opacity="0.85" />
          <circle cx="104" cy="34" r="2.2" fill={accent} />
          <circle cx="96" cy="26" r="1.8" fill={accent} opacity="0.7" />
        </svg>
      )}

      {/* Wave 6 · World 02 */}
      {conceptId === 'server-reconciliation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="38" y="30" width="16" height="16" fill="none" stroke="#9896a0" strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M 54 38 Q 108 12 162 34" fill="none" stroke={accent} strokeWidth="2.4" />
          <rect x="162" y="26" width="16" height="16" fill={accent} />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={72 + i * 20} y="50" width="14" height="6" fill={accent} opacity={0.35 + i * 0.2} />
          ))}
        </svg>
      )}

      {conceptId === 'snapshot-compression-delta-encoding' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="18" width="168" height="12" fill="#ef4444" opacity="0.75" />
          <rect x="26" y="40" width="38" height="12" fill={accent} />
          <rect x="64" y="40" width="130" height="12" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'interest-management-relevancy' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="24" fill={accent} opacity="0.14" stroke={accent} strokeWidth="1.8" />
          <circle cx="110" cy="36" r="4.5" fill="#ffffff" />
          <circle cx="98" cy="28" r="3" fill={accent} />
          <circle cx="122" cy="42" r="3" fill={accent} />
          <circle cx="48" cy="24" r="3" fill="#3a3a4a" />
          <circle cx="174" cy="48" r="3" fill="#3a3a4a" />
          <circle cx="60" cy="52" r="3" fill="#3a3a4a" />
        </svg>
      )}

      {conceptId === 'minimap-compass' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="10" width="152" height="12" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="106" y="10" width="8" height="12" fill={accent} />
          <rect x="136" y="28" width="48" height="34" fill="#131318" stroke={accent} strokeWidth="1.6" />
          <polygon points="160,40 155,50 165,50" fill={accent} />
          <circle cx="148" cy="36" r="2.5" fill="#facc15" />
        </svg>
      )}

      {/* Wave 6 · World 03 */}
      {conceptId === 'god-rays-light-shafts' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="14" r="9" fill="#ffffff" />
          <polygon points="104,18 42,64 68,64 108,20" fill={accent} opacity="0.4" />
          <polygon points="110,20 94,64 126,64 112,20" fill={accent} opacity="0.55" />
          <polygon points="116,18 152,64 178,64 112,20" fill={accent} opacity="0.4" />
          <rect x="74" y="26" width="12" height="38" fill="#131318" />
          <rect x="134" y="26" width="12" height="38" fill="#131318" />
        </svg>
      )}

      {conceptId === 'exposure-eye-adaptation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="14" width="84" height="44" fill="#09090c" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="110" y="14" width="84" height="44" fill="#f4f2ee" opacity="0.85" />
          <circle cx="110" cy="36" r="14" fill="#131318" stroke={accent} strokeWidth="2.2" />
          <circle cx="110" cy="36" r="5" fill={accent} />
        </svg>
      )}

      {conceptId === 'colour-grading-lut' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="16" width="76" height="40" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="110" y="16" width="76" height="40" fill="#0e7490" opacity="0.7" />
          <circle cx="148" cy="36" r="12" fill="#f59e0b" opacity="0.9" />
          <line x1="110" y1="10" x2="110" y2="62" stroke="#ffffff" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'subsurface-scattering-sss' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <radialGradient id="sssGlow" cx="62%" cy="46%" r="55%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor={accent} />
              <stop offset="100%" stopColor="#1c1c24" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="36" r="22" fill="url(#sssGlow)" stroke={accent} strokeWidth="1.4" />
        </svg>
      )}

      {/* Wave 6 · World 05 */}
      {conceptId === 'hierarchical-z-buffer-hzb' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="14" width="60" height="44" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <rect x="96" y="20" width="42" height="32" fill="#1c1c24" stroke={accent} strokeWidth="1.6" opacity="0.8" />
          <rect x="148" y="26" width="26" height="20" fill="#1c1c24" stroke={accent} strokeWidth="1.6" opacity="0.65" />
          <rect x="182" y="31" width="14" height="10" fill={accent} />
        </svg>
      )}

      {conceptId === 'gpu-driven-rendering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="24" y="26" width="34" height="20" fill="#1c1c24" stroke="#9896a0" strokeWidth="1.4" />
          <path d="M 60 36 L 82 36" stroke={accent} strokeWidth="2" />
          <rect x="84" y="16" width="52" height="40" fill={accent} opacity="0.25" stroke={accent} strokeWidth="2" />
          <path d="M 138 36 L 158 36" stroke={accent} strokeWidth="2" />
          <rect x="160" y="20" width="36" height="32" fill={accent} opacity="0.85" />
        </svg>
      )}

      {conceptId === 'streaming' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4].map((c) =>
            [0, 1, 2].map((r) => {
              const hot = c >= 1 && c <= 3 && r === 1;
              return (
                <rect
                  key={`${c}-${r}`}
                  x={44 + c * 26}
                  y={14 + r * 16}
                  width="22"
                  height="12"
                  fill={hot ? accent : '#1c1c24'}
                  stroke={hot ? '#ffffff' : '#3a3a4a'}
                  strokeWidth="1"
                  opacity={hot ? 0.9 : 0.45}
                />
              );
            })
          )}
        </svg>
      )}

      {conceptId === 'bisecting-regressions' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="26" y1="36" x2="194" y2="36" stroke="#3a3a4a" strokeWidth="3" />
          <line x1="26" y1="36" x2="110" y2="36" stroke="#22c55e" strokeWidth="3" />
          <line x1="110" y1="36" x2="194" y2="36" stroke={accent} strokeWidth="3" />
          <line x1="110" y1="16" x2="110" y2="56" stroke="#ffffff" strokeWidth="2" />
          <circle cx="110" cy="36" r="5" fill={accent} stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      )}

      {/* Wave 7 · World 01 */}
      {conceptId === 'ragdoll-active-ragdoll' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="24,58 96,58 96,46 136,46 136,34 196,34" fill="none" stroke="#3a3a4a" strokeWidth="1.6" />
          <circle cx="116" cy="22" r="5" fill="#f4f2ee" />
          <line x1="114" y1="27" x2="100" y2="40" stroke={accent} strokeWidth="2.4" />
          <line x1="108" y1="32" x2="128" y2="28" stroke={accent} strokeWidth="2" />
          <line x1="100" y1="40" x2="82" y2="52" stroke={accent} strokeWidth="2" />
          <line x1="100" y1="40" x2="116" y2="54" stroke={accent} strokeWidth="2" />
          <circle cx="100" cy="40" r="2.5" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'input-dead-zones-response-curves' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="64" cy="36" r="22" fill="#131318" stroke="#3a3a4a" strokeWidth="1.4" />
          <circle cx="64" cy="36" r="8" fill={accent} opacity="0.25" stroke={accent} strokeWidth="1.2" strokeDasharray="2 2" />
          <circle cx="76" cy="28" r="3.5" fill={accent} />
          <line x1="116" y1="56" x2="188" y2="16" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M 116 56 L 130 56 Q 162 56 188 16" fill="none" stroke={accent} strokeWidth="2.4" />
        </svg>
      )}

      {conceptId === 'variable-reward' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="42" width="18" height="14" fill="#9896a0" opacity="0.7" />
          <rect x="98" y="32" width="24" height="24" fill={accent} opacity="0.85" stroke="#ffffff" strokeWidth="1.4" />
          <polygon points="110,10 114,22 106,22" fill="#facc15" />
          <circle cx="92" cy="18" r="3" fill="#facc15" />
          <circle cx="128" cy="18" r="3" fill="#facc15" />
          <rect x="158" y="42" width="18" height="14" fill="#38bdf8" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'flow' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="36,58 148,12 186,12 74,58" fill={accent} opacity="0.22" />
          <line x1="36" y1="58" x2="148" y2="12" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="74" y1="58" x2="186" y2="12" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M 52 54 Q 90 42 110 35 T 166 16" fill="none" stroke="#ffffff" strokeWidth="2.2" />
          <circle cx="110" cy="35" r="4" fill={accent} />
        </svg>
      )}

      {/* Wave 7 · World 02 */}
      {conceptId === 'authoritative-server' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="104" y="12" width="12" height="48" fill="#3a3a4a" />
          <rect x="52" y="28" width="16" height="16" fill={accent} />
          <rect x="152" y="28" width="16" height="16" fill="none" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M 150 36 L 74 36 M 80 31 L 74 36 L 80 41" stroke="#ef4444" strokeWidth="2" fill="none" />
        </svg>
      )}

      {conceptId === 'clock-synchronization' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="34" y1="20" x2="186" y2="20" stroke="#9896a0" strokeWidth="1.8" />
          <line x1="34" y1="52" x2="186" y2="52" stroke={accent} strokeWidth="1.8" />
          <line x1="60" y1="52" x2="96" y2="20" stroke={accent} strokeWidth="1.8" />
          <line x1="112" y1="20" x2="148" y2="52" stroke="#22c55e" strokeWidth="1.8" />
          <circle cx="60" cy="52" r="3" fill="#ffffff" />
          <circle cx="96" cy="20" r="3" fill="#ffffff" />
          <circle cx="112" cy="20" r="3" fill="#ffffff" />
          <circle cx="148" cy="52" r="3" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'input-to-photon-latency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="18" width="24" height="12" fill="#9896a0" />
          <rect x="52" y="18" width="84" height="12" fill="#ef4444" opacity="0.85" />
          <rect x="138" y="18" width="46" height="12" fill="#f59e0b" />
          <rect x="26" y="42" width="10" height="12" fill={accent} />
          <rect x="38" y="42" width="26" height="12" fill="#22c55e" />
          <rect x="66" y="42" width="14" height="12" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'contextual-prompts' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="40" r="24" fill={accent} opacity="0.14" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="94" y="12" width="32" height="16" fill="#131318" stroke={accent} strokeWidth="1.8" />
          <rect x="104" y="17" width="12" height="6" fill={accent} />
          <circle cx="110" cy="42" r="6" fill="#f4f2ee" />
        </svg>
      )}

      {/* Wave 7 · World 03 */}
      {conceptId === 'physically-based-sky-atmospheric-scattering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <defs>
            <linearGradient id="skyAtmos" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>
          <rect x="26" y="10" width="168" height="40" fill="url(#skyAtmos)" />
          <circle cx="110" cy="44" r="9" fill="#ffffff" />
          <polygon points="26,50 68,36 106,50 152,32 194,50 194,62 26,62" fill="#131318" />
        </svg>
      )}

      {conceptId === 'motion-blur' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="62" cy="36" r="14" fill={accent} opacity="0.15" />
          <circle cx="82" cy="36" r="14" fill={accent} opacity="0.3" />
          <circle cx="104" cy="36" r="14" fill={accent} opacity="0.55" />
          <circle cx="130" cy="36" r="14" fill={accent} opacity="0.85" />
          <circle cx="152" cy="36" r="14" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'anisotropy' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.6" />
          <polygon points="110,36 86,16 134,16" fill={accent} opacity="0.7" />
          <polygon points="110,36 86,56 134,56" fill={accent} opacity="0.7" />
          <circle cx="110" cy="36" r="5" fill="#131318" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'normal-mapping' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="52" y="14" width="116" height="44" fill="#8080ff" opacity="0.8" stroke="#ffffff" strokeWidth="1.4" />
          <rect x="64" y="22" width="40" height="12" fill="#9c7aff" stroke="#5ce1e6" strokeWidth="1.2" />
          <rect x="114" y="22" width="42" height="12" fill="#9c7aff" stroke="#5ce1e6" strokeWidth="1.2" />
          <rect x="64" y="40" width="92" height="10" fill="#6a75ff" stroke="#ff79c6" strokeWidth="1.2" />
        </svg>
      )}

      {/* Wave 7 · World 05 */}
      {conceptId === 'job-system-multithreading' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((row) => (
            <g key={row}>
              <rect x="28" y={14 + row * 12} width={38 + (row % 2) * 14} height="8" fill={accent} />
              <rect x={72 + (row % 2) * 14} y={14 + row * 12} width="36" height="8" fill="#22c55e" />
              <rect x={114 + (row % 2) * 14} y={14 + row * 12} width="40" height="8" fill="#f59e0b" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'dynamic-resolution-upscaling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="18" width="60" height="36" fill={accent} opacity="0.3" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M 96 36 L 116 36 M 110 31 L 116 36 L 110 41" stroke="#ffffff" strokeWidth="2" fill="none" />
          <rect x="122" y="12" width="68" height="48" fill={accent} opacity="0.85" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'variable-rate-shading-vrs' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="12" width="160" height="48" fill="#06b6d4" opacity="0.22" stroke="#06b6d4" strokeWidth="1.4" />
          <rect x="58" y="20" width="104" height="32" fill="#f59e0b" opacity="0.32" stroke="#f59e0b" strokeWidth="1.4" />
          <rect x="86" y="27" width="48" height="18" fill="#ef4444" opacity="0.7" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'visual-regression-testing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={34 + (i % 3) * 54}
              y={14 + Math.floor(i / 3) * 24}
              width="44"
              height="18"
              fill={i === 4 ? accent : '#1c1c24'}
              stroke={i === 4 ? '#ffffff' : '#22c55e'}
              strokeWidth="1.6"
            />
          ))}
        </svg>
      )}

      {/* Wave 8 · World 01 */}
      {conceptId === 'readability-telegraphing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="24" width="24" height="24" fill="#23222b" stroke={accent} strokeWidth="1.8" />
          <line x1="54" y1="36" x2="188" y2="36" stroke="#ef4444" strokeWidth="1.8" strokeDasharray="6 3" />
          <rect x="54" y="28" width="134" height="16" fill="#ef4444" opacity="0.16" />
          <polygon points="154,18 164,34 144,34" fill={accent} />
        </svg>
      )}

      {conceptId === 'weight-heft' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="88" y="18" width="44" height="34" fill="#f4f2ee" stroke={accent} strokeWidth="2" />
          <line x1="34" y1="54" x2="186" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <path d="M 88 54 L 68 46 M 132 54 L 152 46 M 78 58 L 58 58 M 142 58 L 162 58" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'risk-vs-reward' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="54" x2="192" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <circle cx="96" cy="46" r="4" fill="#9896a0" />
          <circle cx="124" cy="46" r="4" fill="#9896a0" />
          <line x1="60" y1="26" x2="160" y2="26" stroke={accent} strokeWidth="1.8" strokeDasharray="4 2" />
          <polygon points="110,8 118,18 110,24 102,18" fill="#facc15" />
          <polygon points="68,36 74,26 80,36" fill="#ef4444" />
          <polygon points="140,36 146,26 152,36" fill="#ef4444" />
        </svg>
      )}

      {conceptId === 'rubber-banding-difficulty' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="54" x2="196" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <rect x="64" y="34" width="16" height="18" fill="#f4f2ee" />
          <rect x="142" y="34" width="16" height="18" fill={accent} />
          <path d="M 82 42 Q 110 24 140 42" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 2" />
        </svg>
      )}

      {/* Wave 8 · World 02 */}
      {conceptId === 'waypoints-markers' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="12" width="152" height="48" fill="#131318" stroke="#3a3a4a" strokeWidth="1.4" />
          <circle cx="110" cy="36" r="5" fill="#f4f2ee" />
          <polygon points="182,36 172,30 172,42" fill={accent} />
          <polygon points="38,24 48,18 48,30" fill="#f59e0b" />
          <line x1="115" y1="36" x2="170" y2="36" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
        </svg>
      )}

      {conceptId === 'safe-area-overscan' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="10" width="168" height="52" fill="#131318" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="40" y="18" width="140" height="36" fill="none" stroke={accent} strokeWidth="1.8" />
          <rect x="46" y="24" width="26" height="8" fill={accent} opacity="0.85" />
          <rect x="148" y="24" width="26" height="8" fill={accent} opacity="0.85" />
        </svg>
      )}

      {conceptId === 'deadlock-freedom' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="62" cy="36" r="14" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <circle cx="158" cy="36" r="14" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <path d="M 78 28 Q 110 12 142 28" fill="none" stroke="#ef4444" strokeWidth="2" />
          <path d="M 142 44 Q 110 60 78 44" fill="none" stroke="#22c55e" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'race-conditions' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="18" width="66" height="12" fill={accent} opacity="0.8" />
          <rect x="74" y="42" width="66" height="12" fill="#f59e0b" opacity="0.8" />
          <rect x="74" y="14" width="22" height="44" fill="#ef4444" opacity="0.28" stroke="#ef4444" strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      )}

      {/* Wave 8 · World 03 */}
      {conceptId === 'cascaded-shadow-maps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="28,58 76,58 76,20 28,32" fill="#ef4444" opacity="0.35" stroke="#ef4444" strokeWidth="1.4" />
          <polygon points="78,58 134,58 134,14 78,20" fill="#22c55e" opacity="0.32" stroke="#22c55e" strokeWidth="1.4" />
          <polygon points="136,58 194,58 194,10 136,14" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'screen-space-reflections-ssr' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="58" y="10" width="14" height="24" fill="#ec4899" />
          <rect x="148" y="10" width="14" height="24" fill={accent} />
          <line x1="24" y1="38" x2="196" y2="38" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" />
          <rect x="58" y="42" width="14" height="22" fill="#ec4899" opacity="0.38" />
          <rect x="148" y="42" width="14" height="22" fill={accent} opacity="0.38" />
        </svg>
      )}

      {conceptId === 'lens-flare' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="36" x2="196" y2="36" stroke={accent} strokeWidth="2.4" opacity="0.7" />
          <circle cx="66" cy="36" r="10" fill="#ffffff" />
          <circle cx="116" cy="36" r="7" fill={accent} opacity="0.45" />
          <circle cx="148" cy="36" r="11" fill="#ec4899" opacity="0.32" stroke="#ec4899" strokeWidth="1.2" />
          <circle cx="174" cy="36" r="5" fill="#22c55e" opacity="0.55" />
        </svg>
      )}

      {conceptId === 'cloth-simulation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="56" y1="14" x2="164" y2="14" stroke="#f4f2ee" strokeWidth="2.4" />
          <path d="M 56 14 Q 68 38 60 58 Q 110 50 156 58 Q 170 36 164 14 Z" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.8" />
          <line x1="84" y1="14" x2="88" y2="55" stroke={accent} strokeWidth="1" opacity="0.7" />
          <line x1="112" y1="14" x2="116" y2="54" stroke={accent} strokeWidth="1" opacity="0.7" />
          <line x1="140" y1="14" x2="138" y2="56" stroke={accent} strokeWidth="1" opacity="0.7" />
        </svg>
      )}

      {/* Wave 8 · World 05 */}
      {conceptId === 'indirect-draws' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="24" width="38" height="24" fill={accent} />
          <path d="M 66 36 L 90 36 M 84 31 L 90 36 L 84 41" stroke="#ffffff" strokeWidth="2" fill="none" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x="96" y={12 + i * 13} width="96" height="9" fill="#1c1c24" stroke={accent} strokeWidth="1.2" />
          ))}
        </svg>
      )}

      {conceptId === 'async-compute' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="52" height="14" fill={accent} />
          <rect x="84" y="16" width="46" height="14" fill="#38bdf8" />
          <rect x="134" y="16" width="56" height="14" fill="#22c55e" />
          <rect x="44" y="42" width="66" height="14" fill="#f59e0b" />
          <rect x="114" y="42" width="52" height="14" fill="#ec4899" />
          <line x1="110" y1="42" x2="134" y2="30" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="2 2" />
        </svg>
      )}

      {conceptId === 'profiling-gpu-timers' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="24" width="32" height="24" fill="#22c55e" />
          <rect x="64" y="24" width="76" height="24" fill="#ef4444" />
          <rect x="144" y="24" width="24" height="24" fill={accent} />
          <rect x="172" y="24" width="20" height="24" fill="#f59e0b" />
        </svg>
      )}

      {conceptId === 'thermal-throttling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="26" y1="24" x2="194" y2="24" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 2" />
          <path d="M 28 54 Q 88 26 126 22 L 192 22" fill="none" stroke="#ef4444" strokeWidth="2.2" />
          <path d="M 28 20 L 112 20 L 126 48 L 192 48" fill="none" stroke={accent} strokeWidth="2.2" />
        </svg>
      )}

      {/* Wave 9 · World 01 */}
      {conceptId === 'momentum-preservation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="48" width="46" height="8" fill={accent} />
          <path d="M 68 46 Q 116 12 184 36" fill="none" stroke={accent} strokeWidth="2.4" />
          <rect x="148" y="24" width="14" height="16" fill="#f4f2ee" opacity="0.35" />
          <rect x="164" y="27" width="14" height="16" fill="#f4f2ee" opacity="0.65" />
          <rect x="178" y="30" width="14" height="16" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'feedback-layering-sound-visual-haptic' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="26,20 74,20 84,10 92,28 100,20 194,20" fill="none" stroke="#facc15" strokeWidth="2" />
          <polyline points="26,36 74,36 84,24 94,48 104,36 194,36" fill="none" stroke={accent} strokeWidth="2" />
          <polyline points="26,52 74,52 84,44 92,60 100,52 194,52" fill="none" stroke="#38bdf8" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'emergence' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="48" cy="36" r="10" fill="#f59e0b" />
          <path d="M 62 36 L 92 36 M 86 31 L 92 36 L 86 41" stroke="#38bdf8" strokeWidth="2" fill="none" />
          <rect x="98" y="26" width="20" height="20" fill={accent} opacity="0.85" />
          <path d="M 122 36 L 150 36 M 144 31 L 150 36 L 144 41" stroke="#ef4444" strokeWidth="2" fill="none" />
          <polygon points="172,18 180,32 194,36 180,40 172,54 164,40 150,36 164,32" fill="#ef4444" />
        </svg>
      )}

      {conceptId === 'meaningful-choice' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="20" width="38" height="32" fill="#1c1c24" stroke="#ef4444" strokeWidth="1.8" />
          <rect x="91" y="14" width="38" height="44" fill={accent} opacity="0.25" stroke={accent} strokeWidth="2" />
          <rect x="148" y="20" width="38" height="32" fill="#1c1c24" stroke="#38bdf8" strokeWidth="1.8" />
          <rect x="44" y="34" width="18" height="8" fill="#ef4444" />
          <polygon points="110,24 120,44 100,44" fill={accent} />
          <circle cx="167" cy="36" r="7" fill="#38bdf8" />
        </svg>
      )}

      {/* Wave 9 · World 02 */}
      {conceptId === 'accessibility-remapping-subtitles-colour-blind-modes-motion-comfort' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="58" cy="28" r="10" fill={accent} />
          <polygon points="110,16 122,38 98,38" fill="#f59e0b" />
          <rect x="150" y="18" width="20" height="20" fill="#38bdf8" />
          <rect x="38" y="48" width="144" height="12" fill="#131318" stroke="#ffffff" strokeWidth="1.4" />
          <rect x="52" y="52" width="116" height="4" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'readable-text-at-distance-legibility' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="164" height="44" fill="#131318" stroke={accent} strokeWidth="1.6" />
          <rect x="42" y="22" width="104" height="12" fill="#ffffff" />
          <rect x="42" y="40" width="136" height="7" fill={accent} opacity="0.85" />
        </svg>
      )}

      {conceptId === 'bandwidth-budget' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="146" y1="10" x2="146" y2="62" stroke="#ef4444" strokeWidth="2" strokeDasharray="3 2" />
          <rect x="26" y="18" width="46" height="14" fill="#22c55e" />
          <rect x="74" y="18" width="40" height="14" fill={accent} />
          <rect x="116" y="18" width="26" height="14" fill="#f59e0b" />
          <rect x="26" y="40" width="160" height="14" fill="#ef4444" opacity="0.45" />
        </svg>
      )}

      {conceptId === 'starvation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={28 + i * 34} y="16" width="26" height="14" fill={accent} />
          ))}
          <rect x="28" y="42" width="26" height="14" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.4" />
          <path d="M 60 49 L 176 49 M 170 44 L 176 49 L 170 54" stroke="#f59e0b" strokeWidth="2" fill="none" strokeDasharray="4 3" />
        </svg>
      )}

      {/* Wave 9 · World 03 */}
      {conceptId === 'parallax-occlusion-mapping-pom' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="34,54 74,20 186,20 146,54" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <polyline points="60,46 88,28 112,44 138,26 160,42" fill="none" stroke={accent} strokeWidth="2.2" />
          <line x1="36" y1="14" x2="112" y2="44" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'fft-ocean' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 20 44 Q 48 20 76 40 T 132 36 T 188 32 L 204 44 L 204 60 L 20 60 Z" fill={accent} opacity="0.38" stroke={accent} strokeWidth="2" />
          <path d="M 40 28 Q 52 22 64 29" fill="none" stroke="#ffffff" strokeWidth="2" />
          <path d="M 118 28 Q 130 22 142 29" fill="none" stroke="#ffffff" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'white-balance' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="54" height="40" fill="#f59e0b" opacity="0.6" />
          <rect x="83" y="16" width="54" height="40" fill="#f4f2ee" />
          <rect x="138" y="16" width="54" height="40" fill="#38bdf8" opacity="0.6" />
          <rect x="83" y="16" width="54" height="40" fill="none" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'grass-blades' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="58" x2="196" y2="58" stroke="#3a3a4a" strokeWidth="2" />
          {[36, 54, 72, 90, 108, 126, 144, 162, 180].map((x, i) => (
            <path
              key={i}
              d={`M ${x} 58 Q ${x + 6} ${36 - (i % 3) * 6} ${x + 14} ${18 + (i % 2) * 10}`}
              fill="none"
              stroke={accent}
              strokeWidth="2.4"
            />
          ))}
        </svg>
      )}

      {/* Wave 9 · World 05 */}
      {conceptId === 'asset-compression-texture-mesh' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="68" height="44" fill="#ef4444" opacity="0.35" stroke="#ef4444" strokeWidth="1.6" />
          <path d="M 102 36 L 128 36 M 122 31 L 128 36 L 122 41" stroke="#ffffff" strokeWidth="2" fill="none" />
          <rect x="136" y="24" width="54" height="24" fill={accent} opacity="0.85" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'shader-permutations' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((c) =>
            [0, 1, 2].map((r) => {
              const keep = (c + r) % 4 === 0;
              return (
                <rect
                  key={`${c}-${r}`}
                  x={36 + c * 25}
                  y={14 + r * 16}
                  width="19"
                  height="12"
                  fill={keep ? accent : '#1c1c24'}
                  stroke={keep ? '#ffffff' : '#3a3a4a'}
                  strokeWidth="1"
                  opacity={keep ? 0.95 : 0.4}
                />
              );
            })
          )}
        </svg>
      )}

      {conceptId === 'register-pressure-occupancy' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="164" height="16" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="28" y="16" width="44" height="16" fill="#ef4444" />
          <rect x="28" y="40" width="164" height="16" fill="#1c1c24" stroke={accent} strokeWidth="1.4" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={30 + i * 26} y="42" width="23" height="12" fill={accent} opacity="0.9" />
          ))}
        </svg>
      )}

      {conceptId === 'crash-reporting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="160" height="44" fill="#131318" stroke={accent} strokeWidth="1.6" />
          <rect x="42" y="22" width="18" height="8" fill={accent} />
          <rect x="66" y="22" width="96" height="8" fill="#f4f2ee" />
          <rect x="42" y="36" width="128" height="5" fill="#9896a0" opacity="0.7" />
          <rect x="42" y="46" width="94" height="5" fill="#22c55e" opacity="0.85" />
        </svg>
      )}

      {/* Wave 10 · World 01 */}
      {conceptId === 'root-motion' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="54" x2="196" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          {[48, 88, 128, 168].map((x) => (
            <line key={x} x1={x} y1="50" x2={x} y2="58" stroke="#9896a0" strokeWidth="1.4" />
          ))}
          <circle cx="110" cy="20" r="5" fill="#f4f2ee" />
          <polyline points="110,25 104,40 88,54" fill="none" stroke={accent} strokeWidth="2.4" />
          <polyline points="110,25 122,40 134,50" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="88" cy="54" r="3.5" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'haptics-rumble' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="42" y="20" width="52" height="32" fill="#1c1c24" stroke="#f59e0b" strokeWidth="1.8" />
          <path d="M 48 36 Q 58 24 68 36 T 88 36" fill="none" stroke="#f59e0b" strokeWidth="2.2" />
          <rect x="126" y="20" width="52" height="32" fill="#1c1c24" stroke="#38bdf8" strokeWidth="1.8" />
          <polyline points="132,36 138,26 144,46 150,26 156,46 162,26 168,46 174,36" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'mastery-curve' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="54" x2="192" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <path d="M 28 54 Q 90 50 134 34 T 192 14" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="72" cy="49" r="3.5" fill="#9896a0" />
          <circle cx="134" cy="34" r="4" fill="#f59e0b" />
          <circle cx="192" cy="14" r="4.5" fill="#facc15" />
        </svg>
      )}

      {conceptId === 'meta-loop' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="26" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="18 8" />
          <circle cx="110" cy="36" r="13" fill="none" stroke="#f4f2ee" strokeWidth="2" strokeDasharray="10 5" />
          <circle cx="136" cy="36" r="4" fill={accent} />
          <circle cx="110" cy="23" r="3" fill="#22c55e" />
        </svg>
      )}

      {/* Wave 10 · World 02 */}
      {conceptId === 'information-scent' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="24" width="42" height="24" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="89" y="16" width="42" height="40" fill={accent} opacity="0.22" stroke={accent} strokeWidth="2" />
          <rect x="152" y="24" width="42" height="24" fill={accent} opacity="0.85" />
          <path d="M 68 36 L 87 36 M 131 36 L 150 36" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'recognition-over-recall' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={32 + i * 42} y="18" width="32" height="36" fill={i === 1 ? accent : '#1c1c24'} opacity={i === 1 ? 0.35 : 1} stroke={i === 1 ? accent : '#3a3a4a'} strokeWidth="1.6" />
              <circle cx={48 + i * 42} cy="32" r="6" fill={i === 1 ? accent : '#9896a0'} />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'wayfinding' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 32 54 L 96 54 L 96 24 L 178 24" fill="none" stroke={accent} strokeWidth="2.4" strokeDasharray="6 3" />
          <circle cx="178" cy="24" r="9" fill="#facc15" opacity="0.35" stroke="#facc15" strokeWidth="1.8" />
          <circle cx="178" cy="24" r="3.5" fill="#facc15" />
          <circle cx="32" cy="54" r="4" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'idempotency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="16" width="52" height="12" fill={accent} />
          <rect x="26" y="32" width="52" height="12" fill={accent} opacity="0.55" strokeDasharray="3 2" />
          <rect x="26" y="48" width="52" height="12" fill={accent} opacity="0.35" />
          <path d="M 84 22 L 130 36 M 84 38 L 130 36 M 84 54 L 130 36" stroke={accent} strokeWidth="1.6" />
          <rect x="134" y="22" width="58" height="28" fill="#22c55e" opacity="0.25" stroke="#22c55e" strokeWidth="2" />
          <circle cx="163" cy="36" r="5" fill="#22c55e" />
        </svg>
      )}

      {/* Wave 10 · World 03 */}
      {conceptId === 'brdf' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="34" y1="56" x2="186" y2="56" stroke="#3a3a4a" strokeWidth="2" />
          <line x1="110" y1="56" x2="110" y2="12" stroke="#9896a0" strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="62" y1="22" x2="110" y2="56" stroke="#facc15" strokeWidth="2" />
          <path d="M 110 56 Q 158 10 168 34 Q 148 56 110 56 Z" fill={accent} opacity="0.45" stroke={accent} strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'reflection-probes-box-projection' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="42" y="14" width="136" height="44" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="4 3" />
          <circle cx="110" cy="36" r="10" fill={accent} opacity="0.8" stroke="#ffffff" strokeWidth="1.4" />
          <line x1="110" y1="36" x2="178" y2="20" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="178" cy="20" r="3" fill="#facc15" />
        </svg>
      )}

      {conceptId === 'lens-distortion' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 46 12 Q 110 4 174 12 Q 186 36 174 60 Q 110 68 46 60 Q 34 36 46 12 Z" fill={accent} opacity="0.18" stroke={accent} strokeWidth="2" />
          <path d="M 84 10 Q 76 36 84 62" fill="none" stroke={accent} strokeWidth="1.2" />
          <path d="M 136 10 Q 144 36 136 62" fill="none" stroke={accent} strokeWidth="1.2" />
          <path d="M 40 36 Q 110 36 180 36" fill="none" stroke="#9896a0" strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'alpha-testing-vs-alpha-blending' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="16" width="44" height="40" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.2" />
          <rect x="64" y="24" width="44" height="34" fill="#38bdf8" opacity="0.35" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="132" y="16" width="44" height="40" fill={accent} stroke="#ffffff" strokeWidth="1.6" />
          <rect x="144" y="26" width="20" height="20" fill="#131318" />
        </svg>
      )}

      {/* Wave 10 · World 05 */}
      {conceptId === 'blind-review' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="72" height="44" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <rect x="118" y="14" width="72" height="44" fill="#1c1c24" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="66" cy="36" r="10" fill={accent} opacity="0.8" />
          <circle cx="154" cy="36" r="10" fill="#38bdf8" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'reference-matching-photo-targets' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="64" cy="36" r="18" fill="#808080" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="116" cy="36" r="18" fill="#f4f2ee" stroke={accent} strokeWidth="1.8" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x="150" y={16 + i * 11} width="38" height="8" fill={['#ef4444', '#22c55e', '#3b82f6', '#facc15'][i]} />
          ))}
        </svg>
      )}

      {conceptId === 'look-development' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="16" fill="#f4f2ee" stroke={accent} strokeWidth="2" />
          <circle cx="48" cy="20" r="6" fill="#facc15" />
          <circle cx="172" cy="20" r="6" fill="#38bdf8" />
          <circle cx="48" cy="52" r="6" fill="#ec4899" />
          <circle cx="172" cy="52" r="6" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'playtesting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="164" height="10" fill={accent} opacity="0.95" />
          <rect x="28" y="31" width="128" height="10" fill={accent} opacity="0.7" />
          <rect x="28" y="46" width="96" height="10" fill={accent} opacity="0.45" />
        </svg>
      )}

      {/* Wave 11 · World 01 */}
      {conceptId === 'motion-matching' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 36 48 Q 92 46 132 34 T 188 22" fill="none" stroke={accent} strokeWidth="2.2" strokeDasharray="4 3" />
          <circle cx="96" cy="42" r="4" fill="#9896a0" />
          <circle cx="136" cy="33" r="4.5" fill={accent} />
          <circle cx="176" cy="24" r="5" fill="#ffffff" />
          <rect x="44" y="30" width="14" height="18" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'adaptive-triggers' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="116" y="14" width="24" height="44" fill={accent} opacity="0.24" />
          <polyline points="26,56 116,40 128,16 140,46 194,46" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="128" cy="16" r="4" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'turn-rate-sensitivity-curves' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="30" y1="56" x2="190" y2="14" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M 30 56 L 130 42 Q 168 36 190 14" fill="none" stroke={accent} strokeWidth="2.5" />
          <circle cx="130" cy="42" r="4" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'difficulty-curve-pacing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="24,56 68,36 96,46 140,24 162,38 196,12" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="140" cy="24" r="4" fill="#facc15" />
          <circle cx="196" cy="12" r="4.5" fill="#ef4444" />
        </svg>
      )}

      {/* Wave 11 · World 02 */}
      {conceptId === 'consistency-standards' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={26 + i * 60} y="16" width="50" height="40" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
              <rect x={54 + i * 60} y="42" width="16" height="8" fill={accent} />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'mental-model' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x="34" y={16 + i * 16} width="24" height="10" fill={accent} />
              <line x1="60" y1={21 + i * 16} x2="160" y2={21 + i * 16} stroke={accent} strokeWidth="1.8" />
              <rect x="162" y={16 + i * 16} width="24" height="10" fill="#f4f2ee" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'localization' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="76" height="16" fill="#1c1c24" stroke={accent} strokeWidth="1.4" />
          <rect x="36" y="22" width="44" height="4" fill="#f4f2ee" />
          <rect x="28" y="40" width="118" height="16" fill="#1c1c24" stroke="#f59e0b" strokeWidth="1.4" />
          <rect x="36" y="46" width="96" height="4" fill="#f59e0b" />
          <rect x="156" y="16" width="36" height="40" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'cheat-resistance' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="110,12 142,24 136,50 110,62 84,50 78,24" fill={accent} opacity="0.22" stroke={accent} strokeWidth="2" />
          <polyline points="98,36 107,45 124,28" fill="none" stroke="#22c55e" strokeWidth="2.6" />
        </svg>
      )}

      {/* Wave 11 · World 03 */}
      {conceptId === 'sheen' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill="#4c1d3d" stroke={accent} strokeWidth="3.5" />
          <circle cx="110" cy="36" r="18" fill="none" stroke="#fbcfe8" strokeWidth="1.2" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'triplanar-mapping' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="110,12 152,28 110,44 68,28" fill="#22c55e" opacity="0.7" />
          <polygon points="68,28 110,44 110,62 68,46" fill="#ef4444" opacity="0.7" />
          <polygon points="152,28 110,44 110,62 152,46" fill="#3b82f6" opacity="0.75" />
        </svg>
      )}

      {conceptId === 'rain-rain-streaks-splashes' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[42, 70, 98, 126, 154, 182].map((x, i) => (
            <line key={i} x1={x} y1={10 + (i % 2) * 8} x2={x - 8} y2={38 + (i % 2) * 8} stroke={accent} strokeWidth="1.6" />
          ))}
          <ellipse cx="76" cy="56" rx="18" ry="5" fill="none" stroke={accent} strokeWidth="1.4" />
          <ellipse cx="144" cy="54" rx="14" ry="4" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
        </svg>
      )}

      {conceptId === 'halation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="26" fill="#ef4444" opacity="0.28" />
          <circle cx="110" cy="36" r="17" fill="#f97316" opacity="0.55" />
          <circle cx="110" cy="36" r="8" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'silhouette-detail' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="10" width="164" height="52" fill="#f4f2ee" />
          <polygon points="110,14 122,26 144,24 132,38 140,56 116,48 110,58 104,48 80,56 88,38 76,24 98,26" fill="#09090c" />
        </svg>
      )}

      {/* Wave 12 · World 01 */}
      {conceptId === 'systemic-design' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="26" width="24" height="24" fill="#facc15" opacity="0.85" />
          <polyline points="56,38 72,30 82,42 96,34" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
          <rect x="98" y="28" width="24" height="22" fill="#9896a0" stroke="#38bdf8" strokeWidth="1.8" />
          <rect x="122" y="44" width="44" height="8" fill="#0ea5e9" opacity="0.8" />
          <rect x="168" y="18" width="14" height="36" fill="#22c55e" opacity="0.85" />
        </svg>
      )}

      {conceptId === 'sandbox-toybox' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="36" y="46" width="40" height="10" fill={accent} />
          <path d="M 56 44 Q 98 8 146 32" fill="none" stroke="#f4f2ee" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="138" y="34" width="16" height="16" fill="#38bdf8" transform="rotate(14 146 42)" />
          <rect x="158" y="26" width="16" height="16" fill="#facc15" transform="rotate(-12 166 34)" />
          <circle cx="104" cy="20" r="7" fill={accent} />
        </svg>
      )}

      {conceptId === 'environmental-storytelling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="56" x2="196" y2="56" stroke="#3a3a4a" strokeWidth="2" />
          <polygon points="44,56 54,24 64,28 58,56" fill="#23222b" stroke="#9896a0" strokeWidth="1.4" />
          <circle cx="110" cy="42" r="10" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
          <line x1="166" y1="16" x2="166" y2="56" stroke="#f4f2ee" strokeWidth="2" />
          <polygon points="166,18 190,24 166,34" fill={accent} />
        </svg>
      )}

      {conceptId === 'ambient-life' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 52 32 Q 62 22 72 32 Q 82 22 92 32" fill="none" stroke="#f4f2ee" strokeWidth="2" />
          <path d="M 124 22 Q 132 14 140 22 Q 148 14 156 22" fill="none" stroke="#f4f2ee" strokeWidth="1.6" />
          <circle cx="62" cy="48" r="3" fill={accent} />
          <circle cx="114" cy="42" r="2.5" fill="#facc15" />
          <circle cx="164" cy="46" r="3" fill={accent} />
          <circle cx="142" cy="52" r="2" fill="#facc15" opacity="0.7" />
        </svg>
      )}

      {/* Wave 12 · World 02 */}
      {conceptId === 'fixed-timestep' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={28 + i * 28} y="24" width="22" height="24" fill={accent} opacity={0.35 + (i % 2) * 0.45} stroke={accent} strokeWidth="1.5" />
          ))}
        </svg>
      )}

      {conceptId === 'determinism' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="76" height="44" fill="#131318" stroke={accent} strokeWidth="1.6" />
          <rect x="116" y="14" width="76" height="44" fill="#131318" stroke={accent} strokeWidth="1.6" />
          <circle cx="66" cy="36" r="10" fill={accent} />
          <circle cx="154" cy="36" r="10" fill={accent} />
          <line x1="104" y1="36" x2="116" y2="36" stroke="#22c55e" strokeWidth="2.4" />
        </svg>
      )}

      {conceptId === 'eventual-consistency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="52" cy="48" r="12" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <circle cx="110" cy="20" r="12" fill="#1c1c24" stroke="#22c55e" strokeWidth="2" />
          <circle cx="168" cy="48" r="12" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <line x1="62" y1="42" x2="98" y2="25" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
          <line x1="122" y1="25" x2="158" y2="42" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
          <line x1="64" y1="48" x2="156" y2="48" stroke="#22c55e" strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'livelock' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="64" cy="36" r="12" fill={accent} opacity="0.85" />
          <circle cx="156" cy="36" r="12" fill="#f59e0b" opacity="0.85" />
          <path d="M 80 28 L 140 28 M 140 44 L 80 44" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      )}

      {conceptId === 'atomicity' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="164" height="40" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="38" y="24" width="42" height="24" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.2" />
          <rect x="89" y="24" width="42" height="24" fill={accent} opacity="0.6" stroke={accent} strokeWidth="1.2" />
          <rect x="140" y="24" width="42" height="24" fill="#22c55e" opacity="0.85" />
        </svg>
      )}

      {/* Wave 12 · World 03 */}
      {conceptId === 'translucency-transmission' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={32 + i * 26} y="14" width="13" height="44" fill="#23222b" />
          ))}
          <circle cx="110" cy="36" r="22" fill={accent} opacity="0.28" stroke="#ffffff" strokeWidth="2" />
          <path d="M 96 22 Q 110 36 124 50" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'texture-bombing-anti-tiling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="16" width="22" height="22" fill={accent} opacity="0.4" transform="rotate(12 45 27)" />
          <rect x="74" y="20" width="22" height="22" fill={accent} opacity="0.7" transform="rotate(-24 85 31)" />
          <rect x="116" y="14" width="22" height="22" fill={accent} opacity="0.55" transform="rotate(35 127 25)" />
          <rect x="156" y="24" width="22" height="22" fill={accent} opacity="0.85" transform="rotate(-14 167 35)" />
        </svg>
      )}

      {conceptId === 'wetness-puddles' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="14" width="168" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.2" />
          <ellipse cx="110" cy="38" rx="64" ry="16" fill="#0ea5e9" opacity="0.35" stroke="#38bdf8" strokeWidth="1.8" />
          <ellipse cx="104" cy="34" rx="28" ry="6" fill="#ffffff" opacity="0.4" />
        </svg>
      )}

      {conceptId === 'contact-shadows' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="48" width="168" height="10" fill="#23222b" />
          <circle cx="78" cy="34" r="14" fill="#f4f2ee" />
          <ellipse cx="78" cy="49" rx="16" ry="3.5" fill="#09090c" />
          <rect x="134" y="22" width="16" height="26" fill={accent} />
          <ellipse cx="142" cy="49" rx="14" ry="3.5" fill="#09090c" />
        </svg>
      )}

      {conceptId === 'bevelled-edges-edge-wear' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="74,14 146,14 158,26 158,46 146,58 74,58 62,46 62,26" fill="#1c1c24" stroke="#ffffff" strokeWidth="2.2" />
          <polygon points="78,20 142,20 150,28 150,44 142,52 78,52 70,44 70,28" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.4" />
        </svg>
      )}

      {/* Wave 13 · World 01 */}
      {conceptId === 'golden-path' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 26 54 L 84 54 L 106 38 L 194 38" fill="none" stroke={accent} strokeWidth="3" />
          <path d="M 84 54 L 116 58 L 154 58" fill="none" stroke="#3a3a4a" strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="194" cy="38" r="6" fill="#facc15" />
        </svg>
      )}

      {conceptId === 'breadcrumbing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="24" y="48" width="44" height="10" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="152" y="48" width="44" height="10" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.4" />
          {[0, 1, 2, 3, 4].map((i) => {
            const x = 68 + i * 21;
            const y = 42 - Math.sin((i / 4) * Math.PI) * 24;
            return <circle key={i} cx={x} cy={y} r="4" fill={accent} />;
          })}
        </svg>
      )}

      {conceptId === 'weenies-landmarks-navigation-magnets' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="24" y1="58" x2="196" y2="58" stroke="#3a3a4a" strokeWidth="2" />
          <polygon points="154,58 164,12 174,58" fill={accent} opacity="0.85" />
          <circle cx="164" cy="12" r="5" fill="#ffffff" />
          <line x1="44" y1="48" x2="160" y2="16" stroke={accent} strokeWidth="1.4" strokeDasharray="4 3" />
          <rect x="38" y="44" width="10" height="14" fill="#f4f2ee" />
        </svg>
      )}

      {conceptId === 'teach-by-doing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="42" width="44" height="16" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.4" />
          <rect x="88" y="32" width="44" height="26" fill={accent} opacity="0.6" stroke={accent} strokeWidth="1.4" />
          <rect x="150" y="20" width="44" height="38" fill={accent} opacity="0.9" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'diegetic-ui' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="94" y="18" width="24" height="36" fill="#f4f2ee" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x="122" y={20 + i * 8} width="6" height="5" fill={i < 3 ? '#22c55e' : '#3a3a4a'} />
          ))}
          <circle cx="106" cy="36" r="24" fill="none" stroke={accent} strokeWidth="1.4" strokeDasharray="4 3" />
        </svg>
      )}

      {/* Wave 13 · World 02 */}
      {conceptId === 'floating-point-determinism' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="18" width="164" height="14" fill="#1c1c24" stroke="#ef4444" strokeWidth="1.4" />
          <rect x="172" y="18" width="20" height="14" fill="#ef4444" />
          <rect x="28" y="40" width="164" height="14" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <rect x="28" y="40" width="164" height="14" fill={accent} opacity="0.3" />
        </svg>
      )}

      {conceptId === 'large-world-coordinates-origin-rebasing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="26" y1="36" x2="194" y2="36" stroke="#3a3a4a" strokeWidth="1.4" />
          <line x1="110" y1="10" x2="110" y2="62" stroke="#3a3a4a" strokeWidth="1.4" />
          <circle cx="110" cy="36" r="14" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.8" />
          <circle cx="110" cy="36" r="4" fill="#ffffff" />
          <circle cx="172" cy="24" r="3" fill="#9896a0" />
        </svg>
      )}

      {conceptId === 'linearizability' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="32" y1="20" x2="116" y2="20" stroke={accent} strokeWidth="3" />
          <circle cx="84" cy="20" r="4.5" fill="#22c55e" />
          <line x1="78" y1="36" x2="156" y2="36" stroke={accent} strokeWidth="3" />
          <circle cx="118" cy="36" r="4.5" fill="#22c55e" />
          <line x1="128" y1="52" x2="190" y2="52" stroke={accent} strokeWidth="3" />
          <circle cx="154" cy="52" r="4.5" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'fuzzing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((c) =>
            [0, 1, 2].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={30 + c * 20}
                y={14 + r * 16}
                width="16"
                height="12"
                fill={c === 5 && r === 1 ? '#ef4444' : (c + r) % 3 === 0 ? '#22c55e' : '#1c1c24'}
                stroke="#3a3a4a"
                strokeWidth="1"
              />
            ))
          )}
        </svg>
      )}

      {conceptId === 'property-based-testing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="26" y="16" width="168" height="10" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.2" />
          <rect x="54" y="31" width="112" height="10" fill={accent} opacity="0.6" stroke={accent} strokeWidth="1.2" />
          <rect x="88" y="46" width="44" height="10" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {/* Wave 13 · World 03 */}
      {conceptId === 'mip-mapping' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="12" width="48" height="48" fill="#ef4444" opacity="0.85" />
          <rect x="86" y="24" width="36" height="36" fill="#f59e0b" opacity="0.85" />
          <rect x="132" y="36" width="24" height="24" fill="#22c55e" opacity="0.85" />
          <rect x="166" y="44" width="16" height="16" fill="#38bdf8" opacity="0.85" />
        </svg>
      )}

      {conceptId === 'anisotropic-filtering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="28,58 92,14 128,14 192,58" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <line x1="60" y1="36" x2="160" y2="36" stroke={accent} strokeWidth="1.4" />
          <line x1="44" y1="47" x2="176" y2="47" stroke={accent} strokeWidth="1.4" />
          <line x1="78" y1="24" x2="142" y2="24" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'aerial-perspective' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="24,60 76,22 132,60" fill={accent} opacity="0.25" />
          <polygon points="68,60 134,18 196,60" fill={accent} opacity="0.5" />
          <polygon points="24,60 58,36 106,60 154,32 196,60" fill="#131318" stroke={accent} strokeWidth="1.2" />
        </svg>
      )}

      {conceptId === 'volumetric-clouds' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="84" cy="38" r="16" fill="#f4f2ee" opacity="0.85" />
          <circle cx="110" cy="32" r="20" fill="#ffffff" />
          <circle cx="138" cy="38" r="15" fill="#f4f2ee" opacity="0.85" />
          <rect x="76" y="38" width="70" height="16" fill={accent} opacity="0.35" />
        </svg>
      )}

      {conceptId === 'snow-dust-accumulation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="40,56 76,20 144,20 180,56" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.5" />
          <path d="M 70 26 Q 94 14 114 22 Q 134 14 150 26 L 144 30 L 76 30 Z" fill="#ffffff" />
        </svg>
      )}

      {/* Wave 14 · World 01 */}
      {conceptId === 'player-agency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="34" cy="36" r="6" fill="#f4f2ee" />
          <path d="M 40 36 Q 96 14 180 18" fill="none" stroke={accent} strokeWidth="2" />
          <path d="M 40 36 L 180 36" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <path d="M 40 36 Q 96 58 180 54" fill="none" stroke="#22c55e" strokeWidth="2" />
          <rect x="178" y="14" width="12" height="44" fill="#facc15" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'player-expression' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 28 52 Q 66 16 102 44 T 174 20" fill="none" stroke={accent} strokeWidth="2.6" />
          <circle cx="64" cy="28" r="5" fill="#facc15" />
          <circle cx="114" cy="40" r="5" fill="#ec4899" />
          <circle cx="168" cy="22" r="7" fill="#ffffff" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'points-of-interest-density' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="22" y1="54" x2="198" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          {[42, 86, 130, 174].map((x, i) => (
            <g key={i}>
              <polygon points={`${x},22 ${x + 7},34 ${x},42 ${x - 7},34`} fill={i % 2 === 0 ? accent : '#38bdf8'} />
              <line x1={x} y1="42" x2={x} y2="54" stroke="#9896a0" strokeWidth="1.2" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'collections-completionism' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect
              key={i}
              x={26 + i * 22}
              y="26"
              width="16"
              height="20"
              fill={i < 6 ? accent : '#1c1c24'}
              stroke={i < 6 ? '#ffffff' : '#3a3a4a'}
              strokeWidth="1.4"
            />
          ))}
        </svg>
      )}

      {conceptId === 'daily-rhythm-day-night-routines' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 32 54 A 78 44 0 0 1 188 54" fill="none" stroke="#3a3a4a" strokeWidth="1.6" strokeDasharray="4 3" />
          <circle cx="72" cy="24" r="9" fill="#facc15" />
          <circle cx="152" cy="26" r="8" fill="#38bdf8" />
          <line x1="24" y1="54" x2="196" y2="54" stroke="#9896a0" strokeWidth="1.4" />
        </svg>
      )}

      {/* Wave 14 · World 02 */}
      {conceptId === 'systems-correctness' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="16" width="72" height="40" fill="#22c55e" opacity="0.22" stroke="#22c55e" strokeWidth="1.8" />
          <rect x="118" y="16" width="72" height="40" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.8" />
          <polyline points="54,36 62,44 78,28" fill="none" stroke="#22c55e" strokeWidth="2.4" />
          <path d="M 140 36 L 168 36 M 162 30 L 168 36 L 162 42" stroke={accent} strokeWidth="2.4" fill="none" />
        </svg>
      )}

      {conceptId === 'liveness' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="58" cy="36" r="14" fill="#1c1c24" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M 76 36 L 138 36 M 132 30 L 138 36 L 132 42" stroke={accent} strokeWidth="2.4" fill="none" />
          <circle cx="160" cy="36" r="14" fill="#22c55e" opacity="0.3" stroke="#22c55e" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'serializability' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="18" width="68" height="14" fill={accent} />
          <rect x="108" y="40" width="68" height="14" fill="#22c55e" />
          <line x1="96" y1="25" x2="108" y2="47" stroke="#ffffff" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'invariants' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="26" y1="18" x2="194" y2="18" stroke="#22c55e" strokeWidth="1.6" strokeDasharray="4 2" />
          <line x1="26" y1="54" x2="194" y2="54" stroke="#22c55e" strokeWidth="1.6" strokeDasharray="4 2" />
          <polyline points="28,38 64,26 100,44 136,24 172,42 192,32" fill="none" stroke={accent} strokeWidth="2.4" />
        </svg>
      )}

      {conceptId === 'vacuously-true' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="76" cy="36" r="18" fill="none" stroke="#f59e0b" strokeWidth="2.2" />
          <line x1="62" y1="50" x2="90" y2="22" stroke="#f59e0b" strokeWidth="2.2" />
          <path d="M 106 36 L 128 36" stroke="#9896a0" strokeWidth="2" />
          <rect x="136" y="22" width="54" height="28" fill="#ef4444" opacity="0.25" stroke="#ef4444" strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'golden-snapshot-tests' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="68" height="44" fill="#1c1c24" stroke="#facc15" strokeWidth="1.8" />
          <rect x="122" y="14" width="68" height="44" fill="#1c1c24" stroke={accent} strokeWidth="1.8" />
          <rect x="40" y="24" width="48" height="5" fill="#facc15" />
          <rect x="40" y="34" width="36" height="5" fill="#9896a0" />
          <rect x="132" y="24" width="48" height="5" fill={accent} />
          <rect x="132" y="34" width="42" height="5" fill="#ef4444" />
        </svg>
      )}

      {conceptId === 'regression-gates' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={24 + i * 46} y="22" width="34" height="28" fill={i === 2 ? '#ef4444' : '#22c55e'} opacity="0.28" stroke={i === 2 ? '#ef4444' : '#22c55e'} strokeWidth="1.8" />
              {i < 3 && <line x1={58 + i * 46} y1="36" x2={70 + i * 46} y2="36" stroke="#9896a0" strokeWidth="1.8" />}
            </g>
          ))}
        </svg>
      )}

      {/* Wave 14 · World 03 */}
      {conceptId === 'blue-noise-dithering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="164" height="44" fill="#131318" stroke={accent} strokeWidth="1.4" />
          {[38, 52, 66, 80, 94, 108, 122, 136, 150, 164, 178].map((x, i) => (
            <circle key={i} cx={x} cy={22 + ((i * 17) % 28)} r="2.2" fill={i % 2 === 0 ? accent : '#38bdf8'} />
          ))}
        </svg>
      )}

      {conceptId === 'msaa-fxaa-smaa' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="32,56 48,56 48,44 64,44 64,32 80,32 80,20 96,20" fill="none" stroke="#ef4444" strokeWidth="2.2" />
          <line x1="124" y1="56" x2="188" y2="16" stroke={accent} strokeWidth="3" />
        </svg>
      )}

      {conceptId === 'displacement-tessellation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="52" x2="192" y2="52" stroke="#3a3a4a" strokeWidth="1.4" strokeDasharray="3 2" />
          <polyline points="28,52 56,42 78,22 104,36 128,16 154,38 176,26 192,52" fill={accent} opacity="0.3" stroke={accent} strokeWidth="2.2" />
        </svg>
      )}

      {conceptId === 'decals' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="14" width="132" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="74" y="20" width="72" height="32" fill="none" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <polygon points="110,24 118,34 128,36 118,40 110,50 102,40 92,36 102,34" fill={accent} />
        </svg>
      )}

      {conceptId === 'foliage-translucency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 52 54 Q 68 12 168 18 Q 152 60 52 54 Z" fill={accent} opacity="0.55" stroke="#a3e635" strokeWidth="2" />
          <line x1="56" y1="52" x2="160" y2="20" stroke="#fef08a" strokeWidth="1.8" />
        </svg>
      )}

      {/* Wave 15 · World 01 */}
      {conceptId === 'intrinsic-vs-extrinsic-motivation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="66" height="40" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="36" y="24" width="44" height="5" fill="#9896a0" />
          <rect x="36" y="34" width="32" height="5" fill="#9896a0" />
          <rect x="36" y="44" width="50" height="5" fill="#3a3a4a" />
          <circle cx="152" cy="36" r="18" fill={accent} opacity="0.25" stroke={accent} strokeWidth="2" />
          <polygon points="152,22 156,32 166,36 156,40 152,50 148,40 138,36 148,32" fill={accent} />
        </svg>
      )}

      {conceptId === 'onboarding-first-time-user-experience-ftue' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={28 + i * 44} y="24" width="32" height="24" fill={accent} opacity={0.3 + i * 0.22} stroke={accent} strokeWidth="1.6" />
              {i < 3 && <path d={`M ${62 + i * 44} 36 L ${70 + i * 44} 36`} stroke="#ffffff" strokeWidth="2" />}
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'social-presence' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="64" y="24" width="16" height="28" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="102" y="20" width="18" height="32" fill="#f4f2ee" />
          <rect x="142" y="26" width="16" height="26" fill="#38bdf8" opacity="0.35" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="111" cy="36" r="28" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.6" />
        </svg>
      )}

      {conceptId === 'photo-mode' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="40" y="12" width="140" height="48" fill="#131318" stroke={accent} strokeWidth="1.8" />
          <line x1="86" y1="12" x2="86" y2="60" stroke="#3a3a4a" strokeWidth="1" />
          <line x1="134" y1="12" x2="134" y2="60" stroke="#3a3a4a" strokeWidth="1" />
          <line x1="40" y1="28" x2="180" y2="28" stroke="#3a3a4a" strokeWidth="1" />
          <line x1="40" y1="44" x2="180" y2="44" stroke="#3a3a4a" strokeWidth="1" />
          <circle cx="110" cy="36" r="9" fill={accent} />
        </svg>
      )}

      {conceptId === 'replayability' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="22" fill="none" stroke={accent} strokeWidth="2.2" strokeDasharray="30 12" />
          <rect x="98" y="24" width="24" height="24" fill="#1c1c24" stroke="#f4f2ee" strokeWidth="1.6" />
          <circle cx="105" cy="31" r="2.2" fill={accent} />
          <circle cx="115" cy="41" r="2.2" fill={accent} />
          <circle cx="110" cy="36" r="2.2" fill="#ffffff" />
        </svg>
      )}

      {/* Wave 15 · World 03 */}
      {conceptId === 'emissive-surfaces' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="12" width="152" height="48" fill="#131318" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="64" y="24" width="92" height="10" fill={accent} opacity="0.32" />
          <rect x="74" y="27" width="72" height="4" fill="#ffffff" />
          <rect x="52" y="48" width="116" height="8" fill={accent} opacity="0.24" />
        </svg>
      )}

      {conceptId === 'caustics' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="12" width="164" height="48" fill="#0c4a6e" opacity="0.6" />
          <path d="M 36 22 Q 66 44 96 24 T 156 26 T 186 42" fill="none" stroke="#fef08a" strokeWidth="2" />
          <path d="M 36 46 Q 76 18 116 44 T 184 22" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'refraction' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="24" y="36" width="172" height="26" fill={accent} opacity="0.28" />
          <line x1="24" y1="36" x2="196" y2="36" stroke={accent} strokeWidth="1.8" />
          <line x1="76" y1="12" x2="110" y2="36" stroke="#ffffff" strokeWidth="3" />
          <line x1="110" y1="36" x2="128" y2="62" stroke="#facc15" strokeWidth="3" />
        </svg>
      )}

      {conceptId === 'foam-whitecaps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 24 44 Q 68 20 110 40 T 196 36 L 196 60 L 24 60 Z" fill={accent} opacity="0.45" />
          <path d="M 54 30 Q 68 22 82 32" fill="none" stroke="#ffffff" strokeWidth="3" />
          <path d="M 140 34 Q 154 26 168 35" fill="none" stroke="#ffffff" strokeWidth="3" />
          <ellipse cx="110" cy="48" rx="30" ry="6" fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      )}

      {conceptId === 'underwater-scattering-absorption' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="18" width="24" height="40" fill="#ef4444" />
          <rect x="74" y="22" width="24" height="36" fill="#991b1b" opacity="0.7" />
          <rect x="114" y="26" width="24" height="32" fill="#0e7490" opacity="0.8" />
          <rect x="154" y="30" width="24" height="28" fill="#0369a1" opacity="0.55" />
        </svg>
      )}

      {conceptId === 'shoreline-wetness' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="24,58 196,58 196,18 24,50" fill="#a89070" opacity="0.45" />
          <polygon points="24,58 144,58 124,36 24,50" fill="#44382b" />
          <rect x="24" y="48" width="96" height="12" fill={accent} opacity="0.65" />
          <line x1="120" y1="48" x2="144" y2="58" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      )}

      {/* Wave 16 · World 03 (Light, Shadows, Materials, Camera) */}
      {conceptId === 'global-illumination-gi' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="12" width="14" height="48" fill="#ef4444" />
          <rect x="172" y="12" width="14" height="48" fill="#06b6d4" />
          <rect x="86" y="24" width="48" height="32" fill="#f4f2ee" />
          <rect x="86" y="24" width="14" height="32" fill="#ef4444" opacity="0.35" />
          <rect x="120" y="24" width="14" height="32" fill="#06b6d4" opacity="0.35" />
        </svg>
      )}

      {conceptId === 'multi-bounce-gi' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="32,16 86,54 138,18 188,52" fill="none" stroke={accent} strokeWidth="2.4" />
          <circle cx="86" cy="54" r="4" fill="#facc15" />
          <circle cx="138" cy="18" r="4" fill="#f59e0b" />
          <circle cx="188" cy="52" r="4" fill="#8b5cf6" />
        </svg>
      )}

      {conceptId === 'path-tracing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="110" cy="36" r="18" fill="#1c1c24" stroke={accent} strokeWidth="2" />
          <polyline points="26,20 92,36 128,22 194,48" fill="none" stroke="#ffffff" strokeWidth="1.8" />
          <polyline points="26,52 98,46 144,54 194,18" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'ray-tracing-hardware-ray-queries' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="44" cy="36" r="6" fill="#ffffff" />
          <rect x="116" y="18" width="16" height="36" fill="#3a3a4a" />
          <line x1="50" y1="36" x2="116" y2="36" stroke="#ef4444" strokeWidth="2" />
          <circle cx="116" cy="36" r="4" fill="#ef4444" />
          <line x1="50" y1="36" x2="184" y2="14" stroke="#22c55e" strokeWidth="2" />
          <line x1="50" y1="36" x2="184" y2="58" stroke="#22c55e" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'bvh-blas-tlas' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="10" width="164" height="52" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="4 2" />
          <rect x="38" y="18" width="66" height="36" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="116" y="18" width="66" height="36" fill="none" stroke="#3a3a4a" strokeWidth="1.2" />
          <rect x="48" y="26" width="22" height="20" fill="#ef4444" opacity="0.6" />
          <line x1="18" y1="54" x2="110" y2="16" stroke="#ffffff" strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'virtual-shadow-maps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((c) =>
            [0, 1, 2].map((r) => {
              const active = c >= 1 && c <= 4 && r <= 1;
              return (
                <rect
                  key={`${c}-${r}`}
                  x={34 + c * 26}
                  y={12 + r * 17}
                  width="22"
                  height="13"
                  fill={active ? accent : '#1c1c24'}
                  opacity={active ? 0.5 : 0.6}
                  stroke={active ? '#ffffff' : '#3a3a4a'}
                  strokeWidth="1"
                />
              );
            })
          )}
        </svg>
      )}

      {conceptId === 'ray-traced-shadows' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="52" cy="18" r="9" fill="#facc15" />
          <rect x="96" y="24" width="14" height="32" fill="#f4f2ee" />
          <polygon points="110,56 186,44 190,56" fill={accent} opacity="0.3" />
          <polygon points="110,56 154,50 156,56" fill="#09090c" />
        </svg>
      )}

      {conceptId === 'specular-occlusion' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="152" height="44" fill="#1c1c24" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="64" y="22" width="92" height="36" fill="#09090c" />
          <line x1="34" y1="14" x2="186" y2="14" stroke="#ffffff" strokeWidth="2.4" />
          <circle cx="110" cy="40" r="10" fill={accent} opacity="0.35" />
        </svg>
      )}

      {conceptId === 'bent-normals' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="20" height="44" fill="#3a3a4a" />
          <line x1="54" y1="54" x2="186" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <line x1="94" y1="54" x2="94" y2="18" stroke="#9896a0" strokeWidth="1.6" strokeDasharray="3 2" />
          <line x1="94" y1="54" x2="132" y2="22" stroke="#38bdf8" strokeWidth="2.6" />
          <circle cx="132" cy="22" r="3.5" fill="#38bdf8" />
        </svg>
      )}

      {conceptId === 'capsule-shadows-characters' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <ellipse cx="110" cy="56" rx="46" ry="7" fill={accent} opacity="0.45" />
          <circle cx="110" cy="18" r="6" fill="#f4f2ee" />
          <rect x="104" y="26" width="12" height="16" rx="5" fill="#f4f2ee" />
          <line x1="106" y1="42" x2="98" y2="54" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="114" y1="42" x2="122" y2="54" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )}

      {conceptId === 'ggx-microfacet-model' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 32 56 Q 82 54 110 14 Q 138 54 188 56" fill="none" stroke="#9896a0" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M 24 52 C 74 48 96 42 110 14 C 124 42 146 48 196 52" fill={accent} opacity="0.24" stroke={accent} strokeWidth="2.4" />
        </svg>
      )}

      {conceptId === 'multi-scatter-energy-compensation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={44 + i * 33} cy="36" r="12" fill="#f59e0b" opacity={0.95 - i * 0.08} stroke="#fef08a" strokeWidth="1.4" />
          ))}
        </svg>
      )}

      {conceptId === 'roughness-metalness-workflow' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <circle
                key={`${c}-${r}`}
                cx={54 + c * 38}
                cy={24 + r * 24}
                r="9"
                fill={r === 0 ? accent : '#f4f2ee'}
                opacity={0.35 + (3 - c) * 0.2}
                stroke="#ffffff"
                strokeWidth={r === 0 ? 1.4 : 0.8}
              />
            ))
          )}
        </svg>
      )}

      {conceptId === 'detail-maps' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="76" height="44" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.4" />
          <rect x="114" y="14" width="76" height="44" fill="#23222b" stroke={accent} strokeWidth="1.6" />
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1={122 + i * 14} y1="18" x2={122 + i * 14} y2="54" stroke={accent} strokeWidth="1" opacity="0.7" />
          ))}
        </svg>
      )}

      {conceptId === 'weathering-wear-masks' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="14" width="132" height="44" fill="#23222b" stroke="#f59e0b" strokeWidth="2" />
          <rect x="44" y="42" width="132" height="16" fill="#22c55e" opacity="0.4" />
          <rect x="64" y="24" width="28" height="10" fill="#ef4444" opacity="0.55" />
          <rect x="128" y="28" width="24" height="8" fill={accent} opacity="0.6" />
        </svg>
      )}

      {conceptId === 'physical-camera-aperture-shutter-iso' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="110,12 152,56 68,56" fill={accent} opacity="0.22" stroke={accent} strokeWidth="2" />
          <circle cx="110" cy="12" r="4.5" fill="#ffffff" />
          <circle cx="152" cy="56" r="4.5" fill="#facc15" />
          <circle cx="68" cy="56" r="4.5" fill="#38bdf8" />
        </svg>
      )}

      {conceptId === 'taa-temporal-anti-aliasing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="86" y="12" width="48" height="48" fill="#131318" stroke={accent} strokeWidth="1.8" />
          <circle cx="102" cy="28" r="3" fill="#facc15" />
          <circle cx="120" cy="24" r="3" fill="#38bdf8" />
          <circle cx="114" cy="44" r="3" fill="#ec4899" />
          <circle cx="98" cy="48" r="3" fill="#22c55e" />
        </svg>
      )}

      {conceptId === 'motion-vectors' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <line x1={38 + i * 40} y1="44" x2={64 + i * 40} y2="24" stroke={accent} strokeWidth="2.2" />
              <circle cx={64 + i * 40} cy="24" r="3.5" fill="#22c55e" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'specular-aliasing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="24" x2="100" y2="24" stroke="#ffffff" strokeWidth="2" strokeDasharray="3 5" />
          <line x1="28" y1="36" x2="100" y2="36" stroke="#ffffff" strokeWidth="2" strokeDasharray="2 6" />
          <line x1="28" y1="48" x2="100" y2="48" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 4" />
          <line x1="120" y1="24" x2="192" y2="24" stroke={accent} strokeWidth="2.6" />
          <line x1="120" y1="36" x2="192" y2="36" stroke={accent} strokeWidth="2.6" />
          <line x1="120" y1="48" x2="192" y2="48" stroke={accent} strokeWidth="2.6" />
        </svg>
      )}

      {conceptId === 'ghosting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="24" width="24" height="24" fill={accent} opacity="0.18" />
          <rect x="74" y="24" width="24" height="24" fill={accent} opacity="0.38" />
          <rect x="104" y="24" width="24" height="24" fill={accent} opacity="0.65" />
          <rect x="136" y="24" width="24" height="24" fill="#ffffff" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {/* Wave 17 · World 03 (GI, Reflections, Volumetrics, Camera, Materials, Meshlets) */}
      {conceptId === 'radiance-cache-irradiance-cache' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="14" width="152" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.2" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <g key={`${c}-${r}`}>
                <circle cx={56 + c * 36} cy={26 + r * 20} r="6.5" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.4" />
                <circle cx={56 + c * 36} cy={26 + r * 20} r="2.2" fill="#ffffff" />
              </g>
            ))
          )}
        </svg>
      )}

      {conceptId === 'ddgi-dynamic-diffuse-gi-probes' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => (
              <circle
                key={`${c}-${r}`}
                cx={46 + c * 42}
                cy={16 + r * 20}
                r="4.5"
                fill={(c + r) % 2 === 0 ? accent : '#38bdf8'}
                stroke="#ffffff"
                strokeWidth="1"
              />
            ))
          )}
          <line x1="46" y1="16" x2="172" y2="16" stroke={accent} strokeWidth="0.9" opacity="0.35" />
          <line x1="46" y1="36" x2="172" y2="36" stroke={accent} strokeWidth="0.9" opacity="0.35" />
          <line x1="46" y1="56" x2="172" y2="56" stroke={accent} strokeWidth="0.9" opacity="0.35" />
        </svg>
      )}

      {conceptId === 'surfels' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[
            [62, 46, 11, 5, -18],
            [86, 36, 12, 5.5, -10],
            [110, 28, 13, 6, 0],
            [134, 36, 12, 5.5, 10],
            [158, 46, 11, 5, 18],
            [98, 50, 10, 4.5, -6],
            [122, 50, 10, 4.5, 6],
          ].map(([cx, cy, rx, ry, rot], i) => (
            <ellipse
              key={i}
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              fill={accent}
              opacity={0.35 + (i % 3) * 0.2}
              stroke="#ffffff"
              strokeWidth="1.2"
              transform={`rotate(${rot} ${cx} ${cy})`}
            />
          ))}
        </svg>
      )}

      {conceptId === 'voxel-gi' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((c) =>
            [0, 1, 2].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={44 + c * 22}
                y={14 + r * 15}
                width="18"
                height="12"
                fill={c < 2 ? '#ef4444' : c > 3 ? '#38bdf8' : accent}
                opacity={0.22 + ((c + r) % 3) * 0.25}
                stroke={accent}
                strokeWidth="1"
              />
            ))
          )}
        </svg>
      )}

      {conceptId === 'screen-space-gi-ssgi' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="164" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.4" />
          <path d="M 52 50 Q 82 22 110 42 T 168 24" fill="none" stroke={accent} strokeWidth="2.2" />
          <circle cx="52" cy="50" r="3.5" fill="#ffffff" />
          <circle cx="110" cy="42" r="3.5" fill={accent} />
          <circle cx="168" cy="24" r="4" fill="#ef4444" />
        </svg>
      )}

      {conceptId === 'ray-traced-reflections' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="54" x2="192" y2="54" stroke="#ffffff" strokeWidth="2" />
          <polyline points="42,20 110,54 176,18" fill="none" stroke={accent} strokeWidth="2.2" />
          <circle cx="176" cy="18" r="6" fill="#facc15" />
          <circle cx="110" cy="54" r="3.5" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'glossy-reflections' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="54" x2="192" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          <polygon points="110,54 146,16 184,32" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1.4" />
          <line x1="46" y1="22" x2="110" y2="54" stroke="#ffffff" strokeWidth="2" />
          <line x1="110" y1="54" x2="166" y2="24" stroke={accent} strokeWidth="2" strokeDasharray="4 2" />
        </svg>
      )}

      {conceptId === 'hybrid-reflections-screen-space-ray-traced-probe-fallback' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="16" width="50" height="40" fill="#22c55e" opacity="0.28" stroke="#22c55e" strokeWidth="1.6" />
          <rect x="85" y="16" width="50" height="40" fill={accent} opacity="0.32" stroke={accent} strokeWidth="1.6" />
          <rect x="142" y="16" width="50" height="40" fill="#a855f7" opacity="0.28" stroke="#a855f7" strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'volumetric-fog-froxels' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="44,36 186,12 186,60" fill={accent} opacity="0.16" stroke={accent} strokeWidth="1.6" />
          {[78, 108, 142, 170].map((x, i) => (
            <line key={i} x1={x} y1={36 - (x - 44) * 0.16} x2={x} y2={36 + (x - 44) * 0.16} stroke={accent} strokeWidth="1.4" opacity={0.4 + i * 0.15} />
          ))}
          <circle cx="44" cy="36" r="4" fill="#ffffff" />
        </svg>
      )}

      {conceptId === 'participating-media' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="52" cy="36" r="9" fill="#facc15" />
          <polygon points="62,28 188,12 188,60 62,44" fill={accent} opacity="0.2" />
          {[88, 114, 138, 164].map((x, i) => (
            <circle key={i} cx={x} cy={26 + (i % 2) * 20} r="3" fill="#ffffff" opacity="0.75" />
          ))}
        </svg>
      )}

      {conceptId === 'image-stability' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="28,36 44,20 58,52 72,22 86,50 100,26 112,36" fill="none" stroke="#ef4444" strokeWidth="2" />
          <line x1="112" y1="36" x2="192" y2="36" stroke={accent} strokeWidth="2.6" />
          <line x1="112" y1="12" x2="112" y2="60" stroke="#3a3a4a" strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'taau-temporal-upscaling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="34" y="22" width="40" height="28" fill="#1c1c24" stroke="#9896a0" strokeWidth="1.6" />
          <path d="M 84 36 L 112 36 M 106 31 L 112 36 L 106 41" stroke={accent} strokeWidth="2" fill="none" />
          <rect x="122" y="12" width="64" height="48" fill={accent} opacity="0.22" stroke={accent} strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'disocclusion' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="50" y="16" width="54" height="40" fill="#23222b" stroke="#9896a0" strokeWidth="1.4" />
          <rect x="104" y="16" width="24" height="40" fill="#ef4444" opacity="0.55" stroke="#ef4444" strokeWidth="1.6" />
          <rect x="128" y="16" width="44" height="40" fill={accent} opacity="0.3" stroke={accent} strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'denoising-svgf-a-trous' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="72" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.2" />
          {[38, 50, 64, 76, 88].map((x, i) => (
            <rect key={i} x={x} y={20 + (i * 9) % 28} width="4" height="4" fill="#ffffff" opacity="0.7" />
          ))}
          <rect x="118" y="14" width="72" height="44" fill={accent} opacity="0.35" stroke={accent} strokeWidth="1.8" />
        </svg>
      )}

      {conceptId === 'temporal-stability-flicker' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={30 + i * 28}
              y={i % 2 === 0 ? 18 : 34}
              width="20"
              height={i % 2 === 0 ? 38 : 22}
              fill={i < 3 ? '#ef4444' : accent}
              opacity={i < 3 ? 0.75 : 0.85}
            />
          ))}
        </svg>
      )}

      {conceptId === 'texel-density' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <rect
                key={`a-${c}-${r}`}
                x={30 + c * 18}
                y={18 + r * 18}
                width="18"
                height="18"
                fill={(c + r) % 2 === 0 ? accent : '#1c1c24'}
                opacity="0.85"
              />
            ))
          )}
          {[0, 1].map((c) =>
            [0, 1].map((r) => (
              <rect
                key={`b-${c}-${r}`}
                x={122 + c * 34}
                y={18 + r * 18}
                width="34"
                height="18"
                fill={(c + r) % 2 === 0 ? '#ef4444' : '#1c1c24'}
                opacity="0.75"
              />
            ))
          )}
        </svg>
      )}

      {conceptId === 'virtual-texturing' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4].map((c) =>
            [0, 1, 2].map((r) => {
              const hot = (c === 2 && r === 1) || (c === 3 && r === 1) || (c === 2 && r === 0);
              return (
                <rect
                  key={`${c}-${r}`}
                  x={38 + c * 29}
                  y={14 + r * 15}
                  width="25"
                  height="12"
                  fill={hot ? accent : '#1c1c24'}
                  opacity={hot ? 0.85 : 0.5}
                  stroke={hot ? '#ffffff' : '#3a3a4a'}
                  strokeWidth="1.2"
                />
              );
            })
          )}
        </svg>
      )}

      {conceptId === 'scanned-photogrammetry-materials' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="44" y="14" width="132" height="44" fill="#1c1c24" stroke={accent} strokeWidth="1.6" />
          <line x1="44" y1="36" x2="176" y2="36" stroke={accent} strokeWidth="2" />
          <circle cx="88" cy="26" r="4" fill="#ffffff" />
          <circle cx="132" cy="46" r="5" fill={accent} opacity="0.75" />
        </svg>
      )}

      {conceptId === 'material-layering-blending' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="44,50 110,38 176,50 110,62" fill="#22c55e" opacity="0.65" />
          <polygon points="44,36 110,24 176,36 110,48" fill={accent} opacity="0.75" />
          <polygon points="44,22 110,10 176,22 110,34" fill="#f4f2ee" opacity="0.8" />
        </svg>
      )}

      {conceptId === 'virtualized-geometry-meshlets' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="62,56 96,16 116,56" fill={accent} opacity="0.75" stroke="#131318" strokeWidth="1.4" />
          <polygon points="96,16 142,20 116,56" fill="#38bdf8" opacity="0.75" stroke="#131318" strokeWidth="1.4" />
          <polygon points="142,20 166,56 116,56" fill="#f59e0b" opacity="0.75" stroke="#131318" strokeWidth="1.4" />
          <polygon points="46,34 96,16 62,56" fill="#22c55e" opacity="0.75" stroke="#131318" strokeWidth="1.4" />
        </svg>
      )}

      {/* Wave 18 · Final 19 World 03 Concepts (309/309 — 100%!) */}
      {conceptId === 'restir-di-gi' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[42, 68, 94, 120, 146, 172].map((x, i) => (
            <circle key={i} cx={x} cy={20 + (i % 2) * 10} r={i === 2 ? 6.5 : 3.5} fill={i === 2 ? accent : '#38bdf8'} opacity={i === 2 ? 1 : 0.45} />
          ))}
          <line x1="94" y1="20" x2="110" y2="54" stroke={accent} strokeWidth="2.2" />
          <circle cx="110" cy="54" r="5" fill="#ffffff" stroke={accent} strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'importance-sampling' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 52 54 A 58 44 0 0 1 168 54" fill="none" stroke="#3a3a4a" strokeWidth="1.4" strokeDasharray="3 3" />
          <polygon points="110,54 134,14 160,26" fill={accent} opacity="0.28" stroke={accent} strokeWidth="1.6" />
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1="110" y1="54" x2={132 + i * 6} y2={16 + i * 3} stroke={accent} strokeWidth="1.4" />
          ))}
        </svg>
      )}

      {conceptId === 'next-event-estimation' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="98" y="10" width="24" height="6" fill="#ffffff" />
          <line x1="56" y1="54" x2="110" y2="16" stroke={accent} strokeWidth="2" />
          <line x1="110" y1="54" x2="110" y2="16" stroke={accent} strokeWidth="2" />
          <line x1="164" y1="54" x2="110" y2="16" stroke={accent} strokeWidth="2" />
          <line x1="36" y1="54" x2="184" y2="54" stroke="#3a3a4a" strokeWidth="2" />
        </svg>
      )}

      {conceptId === 'russian-roulette' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polyline points="30,52 68,22 106,52 144,24" fill="none" stroke={accent} strokeWidth="2.2" />
          <line x1="144" y1="24" x2="184" y2="52" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="3 3" />
          <circle cx="144" cy="24" r="5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'light-probes-reflection-probes' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="30" y="14" width="76" height="44" fill="#f59e0b" opacity="0.16" stroke="#f59e0b" strokeWidth="1.4" />
          <rect x="114" y="14" width="76" height="44" fill="#38bdf8" opacity="0.16" stroke="#38bdf8" strokeWidth="1.4" />
          <circle cx="68" cy="36" r="10" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="152" cy="36" r="10" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
      )}

      {conceptId === 'photometric-lights-ies-profiles' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[58, 110, 162].map((x, i) => (
            <g key={i}>
              <rect x={x - 10} y="10" width="20" height="5" fill="#ffffff" />
              <path d={`M ${x} 16 C ${x - 24} 36, ${x - 18} 58, ${x} 52 C ${x + 18} 58, ${x + 24} 36, ${x} 16 Z`} fill={accent} opacity="0.32" stroke={accent} strokeWidth="1.4" />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'light-clustering-tiled-lighting' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5].map((c) =>
            [0, 1, 2].map((r) => {
              const heat = (c === 2 || c === 3) && r === 1 ? '#ef4444' : c === 1 || c === 4 ? '#f59e0b' : '#22c55e';
              return (
                <rect key={`${c}-${r}`} x={38 + c * 24} y={14 + r * 15} width="22" height="13" fill={heat} opacity="0.55" stroke="#131318" strokeWidth="1" />
              );
            })
          )}
        </svg>
      )}

      {conceptId === 'physically-based-sun-and-sky-intensity' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="14" width="84" height="44" fill={accent} opacity="0.28" stroke={accent} strokeWidth="1.4" />
          <circle cx="56" cy="28" r="9" fill="#ffffff" />
          <rect x="116" y="14" width="76" height="44" fill="#131318" stroke="#3a3a4a" strokeWidth="1.4" />
          <circle cx="154" cy="36" r="4" fill="#f59e0b" />
        </svg>
      )}

      {conceptId === 'mesh-shaders' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="40,52 76,16 112,52" fill={accent} opacity="0.7" stroke="#ffffff" strokeWidth="1.2" />
          <polygon points="76,16 144,16 112,52" fill="#38bdf8" opacity="0.7" stroke="#ffffff" strokeWidth="1.2" />
          <polygon points="144,16 180,52 112,52" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      )}

      {conceptId === 'alpha-to-coverage' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <rect key={`l-${c}-${r}`} x={34 + c * 18} y={18 + r * 18} width="16" height="16" fill={c + r < 3 ? '#9896a0' : '#131318'} stroke="#3a3a4a" strokeWidth="1" />
            ))
          )}
          {[0, 1, 2, 3].map((c) =>
            [0, 1].map((r) => (
              <rect key={`r-${c}-${r}`} x={118 + c * 18} y={18 + r * 18} width="16" height="16" fill={accent} opacity={Math.max(0.15, 1 - (c + r) * 0.22)} stroke={accent} strokeWidth="1" />
            ))
          )}
        </svg>
      )}

      {conceptId === 'order-independent-transparency' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <circle cx="88" cy="36" r="20" fill="#ec4899" opacity="0.48" stroke="#ec4899" strokeWidth="1.6" />
          <circle cx="110" cy="36" r="20" fill={accent} opacity="0.48" stroke={accent} strokeWidth="1.6" />
          <circle cx="132" cy="36" r="20" fill="#38bdf8" opacity="0.48" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'hair-and-fur-strands' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path key={i} d={`M ${44 + i * 20} 58 Q ${56 + i * 20} 34, ${68 + i * 20} 14`} fill="none" stroke={i % 2 === 0 ? accent : '#f4f2ee'} strokeWidth="2.2" opacity={0.55 + (i % 3) * 0.15} />
          ))}
        </svg>
      )}

      {conceptId === 'skinning-blend-shapes' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <path d="M 42 52 Q 96 52 118 32 T 174 18" fill="none" stroke={accent} strokeWidth="14" opacity="0.28" strokeLinecap="round" />
          <polyline points="42,52 108,42 174,18" fill="none" stroke="#ffffff" strokeWidth="2.4" />
          <circle cx="42" cy="52" r="4" fill={accent} />
          <circle cx="108" cy="42" r="4.5" fill="#22c55e" />
          <circle cx="174" cy="18" r="4" fill={accent} />
        </svg>
      )}

      {conceptId === 'procedural-scattering' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          {[
            [52, 26],
            [88, 44],
            [116, 22],
            [148, 46],
            [172, 24],
            [68, 52],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="11" fill="none" stroke={accent} strokeWidth="1" opacity="0.4" strokeDasharray="2 2" />
              <circle cx={cx} cy={cy} r="3.5" fill={accent} />
            </g>
          ))}
        </svg>
      )}

      {conceptId === 'biome-ecotope-rules' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="24,58 70,34 110,14 156,36 196,58" fill="#22c55e" opacity="0.55" />
          <polygon points="78,30 110,14 142,30" fill="#f4f2ee" opacity="0.88" />
          <rect x="24" y="50" width="172" height="8" fill="#f59e0b" opacity="0.65" />
        </svg>
      )}

      {conceptId === 'tree-growth-models-space-colonization-l-systems' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="110" y1="60" x2="110" y2="34" stroke="#a16207" strokeWidth="4" />
          <line x1="110" y1="36" x2="84" y2="20" stroke={accent} strokeWidth="2.4" />
          <line x1="110" y1="36" x2="136" y2="20" stroke={accent} strokeWidth="2.4" />
          <line x1="84" y1="20" x2="68" y2="12" stroke={accent} strokeWidth="1.6" />
          <line x1="84" y1="20" x2="94" y2="10" stroke={accent} strokeWidth="1.6" />
          <line x1="136" y1="20" x2="126" y2="10" stroke={accent} strokeWidth="1.6" />
          <line x1="136" y1="20" x2="152" y2="12" stroke={accent} strokeWidth="1.6" />
        </svg>
      )}

      {conceptId === 'leaf-litter' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <line x1="28" y1="54" x2="192" y2="54" stroke="#3a3a4a" strokeWidth="2" />
          {[46, 62, 78, 94, 112, 126, 144, 162, 176].map((x, i) => (
            <ellipse key={i} cx={x} cy={46 - (i % 3) * 5} rx="7" ry="3" fill={i % 2 === 0 ? '#f59e0b' : accent} opacity="0.82" transform={`rotate(${(i - 4) * 14} ${x} ${46 - (i % 3) * 5})`} />
          ))}
        </svg>
      )}

      {conceptId === 'terrain-blending-objects-into-ground' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <rect x="28" y="44" width="164" height="16" fill={accent} opacity="0.45" />
          <polygon points="74,48 92,16 132,16 148,48" fill="#64748b" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="72" y="38" width="78" height="12" fill={accent} opacity="0.7" />
        </svg>
      )}

      {conceptId === 'erosion-hydrology' && (
        <svg viewBox="0 0 220 72" className="thumb-svg">
          <polygon points="24,58 76,20 116,32 152,16 196,58" fill="#23222b" stroke="#3a3a4a" strokeWidth="1.4" />
          <path d="M 76 20 Q 94 38 112 58" fill="none" stroke="#38bdf8" strokeWidth="2.4" />
          <path d="M 152 16 Q 134 38 112 58" fill="none" stroke="#38bdf8" strokeWidth="2.4" />
          <path d="M 116 32 L 112 58" fill="none" stroke={accent} strokeWidth="1.8" />
        </svg>
      )}
    </div>
  );
};
