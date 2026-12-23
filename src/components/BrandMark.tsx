import React, { useState } from 'react';

interface BrandMarkProps {
  showEggCrest?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  showEggCrest = true,
  compact = false,
  onClick,
}) => {
  const [logoSrc, setLogoSrc] = useState<'/logo.png' | '/logo.jpg' | 'fallback'>('/logo.png');

  const inner = (
    <div className={`flex items-center justify-center ${compact ? 'gap-2.5' : 'gap-3 sm:gap-4'}`}>
      {/* Uploaded Brand Logo (auto-loads public/logo.png or public/logo.jpg; falls back to emblem SVG) */}
      {logoSrc !== 'fallback' ? (
        <img
          src={logoSrc}
          alt="Rich Poultry Farm logo"
          className={
            compact
              ? 'h-11 w-11 rounded-full object-cover border-2 border-[#f2c33d] bg-white shrink-0 shadow-sm'
              : 'h-14 w-14 sm:h-16 sm:w-16 rounded-full object-cover border-2 border-[#f2c33d] bg-white shrink-0 shadow-md'
          }
          onError={() =>
            setLogoSrc((prev) => (prev === '/logo.png' ? '/logo.jpg' : 'fallback'))
          }
        />
      ) : (
        <svg
          viewBox="0 0 112 104"
          className={compact ? 'h-11 sm:h-12 w-auto shrink-0' : 'h-14 sm:h-16 w-auto shrink-0'}
          role="img"
          aria-label="Rich Poultry Farm R emblem with hen and eggs"
        >
          <defs>
            <linearGradient id="richGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff7b8" />
              <stop offset="32%" stopColor="#f7be28" />
              <stop offset="68%" stopColor="#b96d00" />
              <stop offset="100%" stopColor="#ffe070" />
            </linearGradient>
            <linearGradient id="richTealGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0ca99f" />
              <stop offset="52%" stopColor="#006d66" />
              <stop offset="100%" stopColor="#003f3b" />
            </linearGradient>
            <radialGradient id="richLogoEgg" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="58%" stopColor="#fce4b8" />
              <stop offset="100%" stopColor="#d19346" />
            </radialGradient>
            <filter id="emblemDrop" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#4a2406" floodOpacity="0.3" />
            </filter>
          </defs>
          <g filter="url(#emblemDrop)">
            {/* Outer teal shield medallion with double gold rim */}
            <circle
              cx="56"
              cy="52"
              r="45"
              fill="url(#richTealGrad)"
              stroke="url(#richGoldGrad)"
              strokeWidth="4.5"
            />
            <circle
              cx="56"
              cy="52"
              r="39.5"
              fill="none"
              stroke="#ffe999"
              strokeWidth="1.2"
              opacity="0.7"
            />

            {/* Clean bold metallic gold R on the left/center */}
            <path
              d="M23 80 L23 23 L50 23 C65 23, 72 30, 72 41 C72 50, 66 56, 56 58 L71 80 L55 80 L42 60 L37 60 L37 80 Z M37 34 L37 49 L49 49 C55 49, 58 46, 58 41.5 C58 37, 55 34, 49 34 Z"
              fill="url(#richGoldGrad)"
              stroke="#703d00"
              strokeWidth="1.6"
              strokeLinejoin="round"
              fillRule="evenodd"
            />

            {/* Prominent white laying hen perched right over the R shoulder */}
            <g transform="translate(52, 11)">
              {/* Bright red comb */}
              <path
                d="M17 12 C16 6, 21 5, 22 9 C23 4, 28 5, 27 10 C30 7, 34 10, 31 14 Z"
                fill="#dc2626"
                stroke="#7f1d1d"
                strokeWidth="1"
              />
              {/* Hen body + tail feathers + upright head */}
              <path
                d="M3 29 C6 25, 11 24, 15 26 C18 22, 19 16, 21 12 C23 9, 29 9, 31 13 C32 16, 31 20, 30 23 C33 26, 35 31, 33 36 C30 42, 22 44, 14 43 C7 42, 1 36, 3 29 Z"
                fill="#fffdf7"
                stroke="#004440"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Raised tail feather accents */}
              <path d="M5 27 C3 22, 7 21, 9 25" fill="#fffdf7" stroke="#004440" strokeWidth="1.4" />
              {/* Subtle wing curve */}
              <path
                d="M11 32 C15 29, 22 30, 26 34 C22 38, 15 39, 11 36"
                fill="#f5ecd6"
                stroke="#c9ab6b"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              {/* Golden beak */}
              <path d="M31 14 L38 16.5 L31 19 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="1" />
              {/* Red wattle */}
              <path d="M30 19 C32 21, 31 24, 28.5 23 Z" fill="#dc2626" />
              {/* Bright dark eye */}
              <circle cx="27.5" cy="14.5" r="1.5" fill="#102a28" />
            </g>

            {/* Golden nest with 3 cream farm eggs at the base right */}
            <g transform="translate(50, 56)">
              {/* Back center egg */}
              <ellipse cx="22" cy="13" rx="7.5" ry="10.2" fill="url(#richLogoEgg)" stroke="#8a5a1d" strokeWidth="1.2" />
              {/* Left egg */}
              <ellipse cx="13.5" cy="16" rx="7" ry="9.5" transform="rotate(-14 13.5 16)" fill="url(#richLogoEgg)" stroke="#8a5a1d" strokeWidth="1.2" />
              {/* Right egg */}
              <ellipse cx="30.5" cy="16" rx="7" ry="9.5" transform="rotate(14 30.5 16)" fill="url(#richLogoEgg)" stroke="#8a5a1d" strokeWidth="1.2" />
              {/* Egg shine highlights */}
              <ellipse cx="20" cy="9" rx="2.1" ry="3.8" fill="#ffffff" opacity="0.7" />
              <ellipse cx="11.5" cy="12" rx="1.8" ry="3.4" transform="rotate(-14 11.5 12)" fill="#ffffff" opacity="0.7" />
              <ellipse cx="28.5" cy="12" rx="1.8" ry="3.4" transform="rotate(14 28.5 12)" fill="#ffffff" opacity="0.7" />
              {/* Woven golden nest bowl */}
              <path
                d="M1 19 Q22 30 43 19 Q40 31 22 32 Q4 31 1 19 Z"
                fill="url(#richGoldGrad)"
                stroke="#6b3e00"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M5 22 Q22 29 39 22" fill="none" stroke="#fff4b8" strokeWidth="1.4" opacity="0.85" />
            </g>
          </g>
        </svg>
      )}

      {/* Gold vertical hairline */}
      <span
        className="h-10 w-[2px] rounded-full shrink-0"
        style={{ background: 'linear-gradient(180deg, transparent, #c78300, transparent)' }}
        aria-hidden="true"
      />

      {/* Brand Wordmark */}
      <div className="flex flex-col leading-none text-left">
        <span
          className={`font-display font-black italic tracking-tight ${
            compact ? 'text-[1.45rem]' : 'text-[1.85rem] sm:text-[2.15rem]'
          }`}
          style={{
            background: 'linear-gradient(180deg, #008b82 0%, #005853 70%, #003e3a 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 2px 0 rgba(242, 183, 36, 0.55))',
          }}
        >
          RICH
        </span>
        <span
          className={`font-display font-extrabold italic tracking-wide whitespace-nowrap ${
            compact ? 'text-[0.78rem]' : 'text-[0.95rem] sm:text-[1.08rem]'
          }`}
          style={{ color: '#6b360a' }}
        >
          POULTRY FARM
        </span>
        <span
          className="mt-0.5 h-[3px] w-full rounded-full"
          style={{ background: 'linear-gradient(90deg, #f7ca45, #d48900, transparent)' }}
          aria-hidden="true"
        />
      </div>

      {/* Golden Egg inside Laurel Wreath Crest */}
      {showEggCrest && (
        <svg
          viewBox="0 0 88 86"
          className="h-14 sm:h-16 w-auto shrink-0 ml-1"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="eggCreamGrad" x1="25%" y1="15%" x2="80%" y2="85%">
              <stop offset="0%" stopColor="#fffdf7" />
              <stop offset="48%" stopColor="#fde3bc" />
              <stop offset="100%" stopColor="#d99a4d" />
            </linearGradient>
            <linearGradient id="laurelGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff2a2" />
              <stop offset="50%" stopColor="#eba819" />
              <stop offset="100%" stopColor="#9c5c00" />
            </linearGradient>
            <linearGradient id="laurelTealRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#08a59b" />
              <stop offset="55%" stopColor="#006d66" />
              <stop offset="100%" stopColor="#004440" />
            </linearGradient>
          </defs>
          <g fill="url(#laurelGoldGrad)" stroke="#7c4700" strokeWidth="0.6">
            <ellipse cx="21" cy="54" rx="5" ry="9" transform="rotate(-48 21 54)" />
            <ellipse cx="16" cy="43" rx="4.5" ry="8.5" transform="rotate(-25 16 43)" />
            <ellipse cx="15" cy="31" rx="4.2" ry="8" transform="rotate(-5 15 31)" />
            <ellipse cx="19" cy="20" rx="4" ry="7.2" transform="rotate(20 19 20)" />
            <ellipse cx="26" cy="12" rx="3.4" ry="6.2" transform="rotate(42 26 12)" />
          </g>
          <g fill="url(#laurelGoldGrad)" stroke="#7c4700" strokeWidth="0.6">
            <ellipse cx="67" cy="54" rx="5" ry="9" transform="rotate(48 67 54)" />
            <ellipse cx="72" cy="43" rx="4.5" ry="8.5" transform="rotate(25 72 43)" />
            <ellipse cx="73" cy="31" rx="4.2" ry="8" transform="rotate(5 73 31)" />
            <ellipse cx="69" cy="20" rx="4" ry="7.2" transform="rotate(-20 69 20)" />
            <ellipse cx="62" cy="12" rx="3.4" ry="6.2" transform="rotate(-42 62 12)" />
          </g>
          <path
            d="M44 10 C 31 10, 23 30, 23 44 C 23 56, 32 64, 44 64 C 56 64, 65 56, 65 44 C 65 30, 57 10, 44 10 Z"
            fill="url(#eggCreamGrad)"
            stroke="#c58c38"
            strokeWidth="1.5"
          />
          <ellipse cx="36" cy="29" rx="5" ry="10" transform="rotate(14 36 29)" fill="#ffffff" opacity="0.65" />
          <path
            d="M17 62 Q44 54 71 62 L68 75 Q44 67 20 75 Z"
            fill="url(#laurelTealRibbon)"
            stroke="url(#laurelGoldGrad)"
            strokeWidth="2.5"
          />
        </svg>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="cursor-pointer bg-transparent border-0 p-1 rounded-xl focus-visible:outline-offset-4"
        aria-label="RICH POULTRY FARM home"
      >
        {inner}
      </button>
    );
  }

  return inner;
};

export const BottomGoldWave: React.FC = () => (
  <div className="w-full overflow-hidden leading-none pointer-events-none select-none mt-auto" aria-hidden="true">
    <svg viewBox="0 0 1440 72" className="w-full h-11 sm:h-14 block" preserveAspectRatio="none">
      <defs>
        <linearGradient id="waveRimGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffdb6e" />
          <stop offset="35%" stopColor="#f5aa14" />
          <stop offset="70%" stopColor="#fff3aa" />
          <stop offset="100%" stopColor="#e58500" />
        </linearGradient>
        <linearGradient id="waveBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffb618" />
          <stop offset="55%" stopColor="#eb7d00" />
          <stop offset="100%" stopColor="#c75900" />
        </linearGradient>
      </defs>
      <path
        d="M0,26 C210,60 440,2 720,30 C1000,58 1230,8 1440,28 L1440,72 L0,72 Z"
        fill="url(#waveRimGrad)"
      />
      <path
        d="M0,34 C220,66 450,12 720,38 C990,64 1220,16 1440,36 L1440,72 L0,72 Z"
        fill="url(#waveBodyGrad)"
      />
    </svg>
  </div>
);

export const EggCrestIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="tileEggGrad" cx="38%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fffef8" />
        <stop offset="48%" stopColor="#fde0b0" />
        <stop offset="100%" stopColor="#d18b35" />
      </radialGradient>
    </defs>
    <path
      d="M32 7 C20 7, 13 26, 13 40 C13 51, 21.5 58, 32 58 C42.5 58, 51 51, 51 40 C51 26, 44 7, 32 7 Z"
      fill="url(#tileEggGrad)"
      stroke="#fff2c8"
      strokeWidth="1.5"
    />
    <ellipse cx="25" cy="25" rx="4.5" ry="9" transform="rotate(14 25 25)" fill="#fff" opacity="0.65" />
  </svg>
);

export const FarmBarnIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M8 29 L32 10 L56 29 L52 33 L32 17 L12 33 Z"
      fill="#e8492a"
      stroke="#fff2dc"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M14 29 L32 15 L50 29 L50 54 L14 54 Z" fill="#d94225" stroke="#fff2dc" strokeWidth="2.2" />
    <rect x="23" y="34" width="18" height="20" rx="1.5" fill="#007971" stroke="#fff2dc" strokeWidth="2.2" />
    <path d="M23 34 L41 54 M41 34 L23 54" stroke="#fff2dc" strokeWidth="2.2" />
    <rect x="28" y="21" width="8" height="7" rx="1" fill="#fff2dc" />
  </svg>
);
