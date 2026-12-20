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
          viewBox="0 0 110 88"
          className={compact ? 'h-12 w-auto shrink-0' : 'h-14 sm:h-16 w-auto shrink-0'}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="richGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff4a3" />
              <stop offset="35%" stopColor="#f5be2c" />
              <stop offset="68%" stopColor="#b96f00" />
              <stop offset="100%" stopColor="#ffd75e" />
            </linearGradient>
            <linearGradient id="richTealGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#08a59b" />
              <stop offset="55%" stopColor="#006d66" />
              <stop offset="100%" stopColor="#004440" />
            </linearGradient>
            <filter id="emblemDrop" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#5a2c08" floodOpacity="0.28" />
            </filter>
          </defs>
          <g filter="url(#emblemDrop)">
            {/* Teal shield behind R */}
            <circle
              cx="54"
              cy="44"
              r="34"
              fill="url(#richTealGrad)"
              stroke="url(#richGoldGrad)"
              strokeWidth="3.5"
            />
            {/* Bold sweeping metallic gold R */}
            <path
              d="M32 69 L32 20 L57 20 C71 20, 78 27, 78 37 C78 45, 72 51, 63 53 L79 69 L63 69 L50 54 L45 54 L45 69 Z M45 31 L45 43 L56 43 C62 43, 65 40.5, 65 37 C65 33.5, 62 31, 56 31 Z"
              fill="url(#richGoldGrad)"
              stroke="#7d4700"
              strokeWidth="1.2"
              fillRule="evenodd"
            />
            {/* Dynamic swoosh arc */}
            <path
              d="M12 64 C24 30, 68 10, 99 20 C72 19, 34 38, 22 69 C16 73, 10 70, 12 64 Z"
              fill="url(#richGoldGrad)"
              stroke="#7d4700"
              strokeWidth="1"
              opacity="0.86"
            />
            {/* White hen silhouette perched beside R */}
            <path
              d="M54 59 C54 53, 58 50, 62 50 C65 50, 67 47, 68 43 C69 41, 71 41, 72 43 C73 44, 73 46, 71 47 C70 51, 69 56, 63 59 L64 63 L62 63 L61 59 L58 59 L57 63 L55 63 L56 59 Z"
              fill="#fffdf7"
              stroke="#004c47"
              strokeWidth="1"
            />
            <path d="M67 42 C68 39, 70 39, 71 42 Z" fill="#dc2626" />
            <path d="M72 43.5 L75 44.5 L72 45.5 Z" fill="#f59e0b" />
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
