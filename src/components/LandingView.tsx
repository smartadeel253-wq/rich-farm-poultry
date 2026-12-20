import React, { useState } from 'react';
import { UserPlus, LogIn, Leaf } from 'lucide-react';
import { BrandMark, BottomGoldWave, EggCrestIcon, FarmBarnIcon } from './BrandMark';
import { InfoModal, InfoModalTopic } from './InfoModal';

interface LandingViewProps {
  onGoLogin: () => void;
  onGoRegister: () => void;
  activeUsername?: string | null;
  onGoDashboard?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onGoLogin,
  onGoRegister,
  activeUsername,
  onGoDashboard,
}) => {
  const [modalTopic, setModalTopic] = useState<InfoModalTopic>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [henImgFailed, setHenImgFailed] = useState(false);

  return (
    <div className="farm-page-bg flex flex-col justify-between overflow-x-clip">
      <main className="w-full max-w-[460px] md:max-w-[780px] lg:max-w-[1020px] mx-auto pt-2 md:pt-4 pb-4 px-2 sm:px-4 md:px-6 flex flex-col items-center">
        {/* Top Brand Emblem Header */}
        <div className="mb-2 w-full flex justify-center">
          <BrandMark showEggCrest />
        </div>

        {/* Desktop 2-column hero + CTA wrapper; stacks identically on mobile */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 lg:gap-6 lg:items-center mb-4">
        {/* Unified Wavy Gold Hero Medallion */}
        <header className="w-full flex flex-col items-center lg:col-span-7 mb-2.5 lg:mb-0">
          <h1 className="sr-only">Rich Poultry Farm — Welcome to the Farm</h1>

          {/* Wavy SVG Hero Frame + Curved Teal "Welcome to the Farm" Ribbon */}
          <div className="w-full relative select-none">
            <svg viewBox="0 0 430 278" className="w-full h-auto block overflow-visible" role="img" aria-label="Rich Poultry Farm. Welcome to the Farm. White and brown hens with a basket of eggs on a sunny farm.">
              <defs>
                <linearGradient id="heroGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fff7b0" />
                  <stop offset="28%" stopColor="#f5be2a" />
                  <stop offset="56%" stopColor="#b06b00" />
                  <stop offset="82%" stopColor="#ffd966" />
                  <stop offset="100%" stopColor="#9e5a00" />
                </linearGradient>
                <linearGradient id="heroTealRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#08a399" />
                  <stop offset="52%" stopColor="#00736c" />
                  <stop offset="100%" stopColor="#004d48" />
                </linearGradient>
                <clipPath id="heroWaveClip">
                  <path d="M10,54 C10,18 68,6 156,14 C232,21 304,3 372,10 C406,13 420,28 420,56 L420,192 C420,224 404,242 372,248 C298,262 128,266 56,248 C24,240 10,222 10,190 Z" />
                </clipPath>
                <clipPath id="ribbonWaveClip">
                  <path d="M12,188 C68,162 146,184 220,192 C300,200 364,174 418,186 C422,218 408,244 374,254 C300,276 128,278 56,254 C24,244 10,218 12,188 Z" />
                </clipPath>
                <filter id="heroDropShadow" x="-8%" y="-8%" width="116%" height="122%">
                  <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#693404" floodOpacity="0.24" />
                </filter>
              </defs>

              <g filter="url(#heroDropShadow)">
                {/* Outer Metallic Gold Frame */}
                <path
                  d="M4,52 C4,12 66,0 156,8 C232,15 304,-3 374,4 C412,8 426,26 426,56 L426,196 C426,232 406,254 374,262 C298,282 128,282 54,260 C20,250 4,228 4,192 Z"
                  fill="url(#heroGoldRim)"
                />

                {/* Hero Sunny Farm Photograph inside Wavy Clip */}
                {!heroImgFailed ? (
                  <image
                    href="/src/assets/images/hero_sunny_farm_1797678619509.jpg"
                    x="8"
                    y="6"
                    width="414"
                    height="236"
                    preserveAspectRatio="xMidYMid slice"
                    clipPath="url(#heroWaveClip)"
                    onError={() => setHeroImgFailed(true)}
                  />
                ) : (
                  <rect x="8" y="6" width="414" height="236" fill="#63b3ed" clipPath="url(#heroWaveClip)" />
                )}

                {/* Subtle warm inner gold accent line around photo */}
                <path
                  d="M10,54 C10,18 68,6 156,14 C232,21 304,3 372,10 C406,13 420,28 420,56 L420,192 C420,224 404,242 372,248 C298,262 128,266 56,248 C24,240 10,222 10,190 Z"
                  fill="none"
                  stroke="#fff1a8"
                  strokeWidth="2.5"
                  opacity="0.85"
                />

                {/* Curved Teal Ribbon at bottom of Hero Medallion */}
                <path
                  d="M10,186 C68,158 146,182 220,190 C300,198 364,171 420,183 C424,218 408,247 374,257 C300,278 128,280 56,257 C22,246 8,218 10,186 Z"
                  fill="url(#heroTealRibbon)"
                  stroke="url(#heroGoldRim)"
                  strokeWidth="4.5"
                />
                {/* Glossy highlight curve along top of teal ribbon */}
                <path
                  d="M28,191 C82,170 152,189 220,196 C296,204 358,181 404,189"
                  fill="none"
                  stroke="#90fff5"
                  strokeWidth="1.8"
                  opacity="0.5"
                />
                {/* Centered Ribbon Title */}
                <text
                  x="215"
                  y="236"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="'Outfit', system-ui, sans-serif"
                  fontWeight="800"
                  fontSize="37"
                  letterSpacing="-0.5"
                  style={{ filter: 'drop-shadow(0 2px 3px rgba(0, 34, 31, 0.55))' }}
                >
                  Welcome to the Farm
                </text>
              </g>
            </svg>
          </div>
        </header>

        {/* Right column on desktop: Welcome Banner + Register/Login + 3 Feature Tiles */}
        <div className="w-full lg:col-span-5 flex flex-col items-center">
        {/* "Start Your Farm Journey" Curved Teal Banner */}
        <section className="w-full max-w-[396px] md:max-w-[540px] lg:max-w-full px-1 mb-3.5" aria-label="Welcome">
          <div className="ribbon-gold-wrap">
            <div className="surface-teal ribbon-gold-inner px-4 py-3.5 text-center">
              <h2 className="font-display font-extrabold text-[1.22rem] min-[380px]:text-[1.4rem] md:text-[1.6rem] text-white leading-tight">
                Start Your Farm Journey
              </h2>
              <p className="text-[0.82rem] min-[380px]:text-[0.88rem] md:text-[0.95rem] font-semibold text-[#e6fffb] mt-0.5">
                {activeUsername
                  ? `Signed in as ${activeUsername} — open your coop`
                  : 'Register or Login to Get Started'}
              </p>
            </div>
          </div>
        </section>

        {/* Chunky Side-by-Side Beveled Hexagonal Register & Login Buttons */}
        <nav
          className="w-full max-w-[540px] lg:max-w-full px-1 grid grid-cols-2 gap-2.5 min-[380px]:gap-3 mb-3.5"
          aria-label="Your account"
        >
          {activeUsername && onGoDashboard ? (
            <button
              type="button"
              onClick={onGoDashboard}
              className="hex-btn-shell w-full cursor-pointer col-span-2"
            >
              <span className="hex-btn-inner surface-green flex items-center justify-center gap-2 sm:gap-3 py-3.5 sm:py-4 px-4 sm:px-5 text-white min-h-[76px] sm:min-h-[84px]">
                <FarmBarnIcon className="w-8 h-8 sm:w-10 sm:h-10 shrink-0" />
                <span className="font-display font-extrabold text-[1.05rem] min-[380px]:text-[1.25rem] sm:text-[1.45rem] truncate">
                  Open My Farm ({activeUsername})
                </span>
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onGoRegister}
                className="hex-btn-shell w-full cursor-pointer"
              >
                <span className="hex-btn-inner surface-green flex items-center justify-center gap-1.5 min-[380px]:gap-2 py-3.5 sm:py-4 px-2 text-white min-h-[76px] min-[380px]:min-h-[86px]">
                  <UserPlus className="w-6 h-6 min-[380px]:w-7 min-[380px]:h-7 sm:w-9 sm:h-9 shrink-0 text-[#fffce8] drop-shadow" strokeWidth={2.5} />
                  <span
                    className="font-display font-extrabold text-[1.18rem] min-[360px]:text-[1.4rem] sm:text-[1.68rem] tracking-tight whitespace-nowrap"
                    style={{ textShadow: '0 2px 4px rgba(18, 56, 0, 0.42)' }}
                  >
                    Register
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onGoLogin}
                className="hex-btn-shell w-full cursor-pointer"
              >
                <span className="hex-btn-inner surface-teal flex items-center justify-center gap-1.5 min-[380px]:gap-2 py-3.5 sm:py-4 px-2 text-white min-h-[76px] min-[380px]:min-h-[86px]">
                  <LogIn className="w-6 h-6 min-[380px]:w-7 min-[380px]:h-7 sm:w-9 sm:h-9 shrink-0 text-[#fffce8] drop-shadow" strokeWidth={2.5} />
                  <span
                    className="font-display font-extrabold text-[1.18rem] min-[360px]:text-[1.4rem] sm:text-[1.68rem] tracking-tight whitespace-nowrap"
                    style={{ textShadow: '0 2px 4px rgba(0, 38, 35, 0.42)' }}
                  >
                    Login
                  </span>
                </span>
              </button>
            </>
          )}
        </nav>

        {/* Three Square Rounded Gold-Bordered Feature Tiles */}
        <section
          className="w-full max-w-[540px] lg:max-w-full px-1 grid grid-cols-3 gap-2 min-[380px]:gap-3"
          aria-label="Explore our farm"
        >
          <button
            type="button"
            onClick={() => setModalTopic('fresh')}
            className="gold-frame rounded-[20px] sm:rounded-[24px] p-[3px] sm:p-[3.5px] cursor-pointer transition-transform duration-150 hover:-translate-y-1 active:scale-[0.98]"
          >
            <span className="surface-teal rounded-[17px] sm:rounded-[20.5px] aspect-square w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 p-1.5 sm:p-2">
              <EggCrestIcon className="w-10 h-10 min-[380px]:w-12 min-[380px]:h-12 sm:w-14 sm:h-14 drop-shadow-md" />
              <span className="font-display font-bold text-[0.72rem] min-[380px]:text-[0.84rem] sm:text-[0.92rem] text-white whitespace-nowrap">
                Farm Fresh
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModalTopic('life')}
            className="gold-frame rounded-[20px] sm:rounded-[24px] p-[3px] sm:p-[3.5px] cursor-pointer transition-transform duration-150 hover:-translate-y-1 active:scale-[0.98]"
          >
            <span className="surface-green rounded-[17px] sm:rounded-[20.5px] aspect-square w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 p-1.5 sm:p-2">
              <Leaf className="w-10 h-10 min-[380px]:w-12 min-[380px]:h-12 sm:w-14 sm:h-14 text-[#eaffdc] drop-shadow-md" strokeWidth={2.2} />
              <span className="font-display font-bold text-[0.72rem] min-[380px]:text-[0.84rem] sm:text-[0.92rem] text-[#173e00] whitespace-nowrap">
                Farm Life
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModalTopic('hens')}
            className="gold-frame rounded-[20px] sm:rounded-[24px] p-[3px] sm:p-[3.5px] cursor-pointer transition-transform duration-150 hover:-translate-y-1 active:scale-[0.98]"
          >
            <span className="surface-amber rounded-[17px] sm:rounded-[20.5px] aspect-square w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 p-1.5 sm:p-2">
              <FarmBarnIcon className="w-10 h-10 min-[380px]:w-12 min-[380px]:h-12 sm:w-14 sm:h-14 drop-shadow-md" />
              <span className="font-display font-bold text-[0.72rem] min-[380px]:text-[0.84rem] sm:text-[0.92rem] text-[#4d2100] whitespace-nowrap">
                Farmi Hens
              </span>
            </span>
          </button>
        </section>
        </div>
        </div>

        {/* "Meet Our Farmi Hens" + Octagonal Orange Showcase Card */}
        <section className="w-full px-1 flex flex-col items-center mb-4 md:mt-2" aria-label="Farmi Hens">
          <div className="ribbon-gold-wrap mb-3.5">
            <div className="surface-teal ribbon-gold-inner px-6 sm:px-10 py-2.5">
              <h2 className="font-display font-extrabold text-[1.12rem] min-[380px]:text-[1.28rem] md:text-[1.4rem] text-white whitespace-nowrap">
                Meet Our Farmi Hens
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalTopic('hens')}
            className="oct-card-shell w-full max-w-[356px] md:max-w-[460px] lg:max-w-[520px] cursor-pointer text-left"
            aria-label="Meet Our Farmi Hens — view all poultry breeds"
          >
            <div className="oct-card-inner relative flex items-center justify-between px-3 sm:px-6 py-3 min-h-[168px] sm:min-h-[196px]">
              <div className="relative z-10 w-[56%] flex items-center justify-center">
                {!henImgFailed ? (
                  <img
                    src="/src/assets/images/farmi_white_hen_1797678620484.jpg"
                    alt="Farmi Hens: white hen"
                    className="w-full aspect-[4/3] object-cover object-center scale-110"
                    style={{
                      maskImage: 'radial-gradient(ellipse 68% 76% at 50% 52%, #000 58%, transparent 100%)',
                      WebkitMaskImage: 'radial-gradient(ellipse 68% 76% at 50% 52%, #000 58%, transparent 100%)',
                    }}
                    referrerPolicy="no-referrer"
                    onError={() => setHenImgFailed(true)}
                  />
                ) : (
                  <div className="w-full aspect-[4/3] flex items-center justify-center rounded-2xl bg-[#f59e0b]/40">
                    <FarmBarnIcon className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="relative z-10 w-[44%] flex flex-col items-center justify-center pr-1 sm:pr-3">
                <span className="font-display font-black text-[1.95rem] min-[380px]:text-[2.45rem] md:text-[2.85rem] leading-[0.94] farmi-3d-text text-center">
                  Farmi
                  <br />
                  Hens
                </span>
              </div>
            </div>
          </button>
        </section>

        {/* Bottom "✦ Welcome to the Rich family ✦" Teal Ribbon */}
        <div className="w-full max-w-[396px] md:max-w-[500px] mb-2 text-center px-1">
          <div className="ribbon-gold-arch-wrap">
            <div className="surface-teal ribbon-gold-arch-inner px-4 sm:px-5 py-2.5 text-center flex items-center justify-center gap-2 text-white font-display font-bold text-[0.92rem] min-[380px]:text-[1rem]">
              <span aria-hidden="true" className="text-[#ffe078]">
                ✦
              </span>
              <span>Welcome to the Rich family</span>
              <span aria-hidden="true" className="text-[#ffe078]">
                ✦
              </span>
            </div>
          </div>
          <p className="text-[11px] font-semibold text-[#84501c] mt-1.5">richpoultryfarm.com</p>
        </div>
      </main>

      <footer className="w-full">
        <BottomGoldWave />
      </footer>

      <InfoModal
        topic={modalTopic}
        onClose={() => setModalTopic(null)}
        onGoRegister={onGoRegister}
        onGoLogin={onGoLogin}
      />
    </div>
  );
};
