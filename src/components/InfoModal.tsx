import React, { useEffect } from 'react';
import { X, Leaf, Sparkles, Home } from 'lucide-react';
import { EGG_VALUE_COINS, FARMI_HEN_PLAN, HEN_BREEDS } from '../utils/farmLogic';

export type InfoModalTopic = 'fresh' | 'life' | 'hens' | null;

interface InfoModalProps {
  topic: InfoModalTopic;
  onClose: () => void;
  onGoRegister: () => void;
  onGoLogin: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({
  topic,
  onClose,
  onGoRegister,
  onGoLogin,
}) => {
  useEffect(() => {
    if (!topic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topic, onClose]);

  if (!topic) return null;

  const titles: Record<Exclude<InfoModalTopic, null>, { heading: string; subtitle: string }> = {
    fresh: {
      heading: 'Farm Fresh Eggs',
      subtitle: 'Harvest warm cream, meadow golden, and heritage eggs from your flock.',
    },
    life: {
      heading: 'Farm Life & Care',
      subtitle: 'Daily grain feeding, clean spring water, and tidy sunlit nest boxes.',
    },
    hens: {
      heading: 'Meet Our Farmi Hens',
      subtitle: 'Explore the four poultry breeds raised inside Rich Poultry Farm.',
    },
  };

  const meta = titles[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2c1502]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <div
        className="gold-frame-soft relative w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-[28px] p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 id="info-modal-title" className="font-display text-2xl font-extrabold text-[#005953]">
              {meta.heading}
            </h2>
            <p className="text-sm text-[#5a3b1f] mt-1">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details dialog"
            className="min-w-[44px] min-h-[44px] rounded-full surface-teal border-2 border-[#f3c33e] text-white flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {topic === 'fresh' && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border-2 border-[#eab527]">
              <img
                src="/src/assets/images/hero_sunny_farm_1797678619509.jpg"
                alt="Sunny meadow with hens and basket of farm fresh eggs"
                className="w-full h-44 object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#fffaf0] border border-[#e6c487] p-3.5">
                <p className="text-xs font-semibold text-[#00746d]">Farm Stand Rate</p>
                <p className="font-display text-xl font-extrabold text-[#5a2c08] tabular-nums mt-0.5">
                  {EGG_VALUE_COINS} Farm Coins / egg
                </p>
              </div>
              <div className="rounded-2xl bg-[#fffaf0] border border-[#e6c487] p-3.5">
                <p className="text-xs font-semibold text-[#00746d]">Daily Harvest Bonus</p>
                <p className="font-display text-xl font-extrabold text-[#5a2c08] tabular-nums mt-0.5">
                  Up to +25% yield
                </p>
              </div>
            </div>
            <p className="text-sm text-[#4a3017] leading-relaxed">
              Every hen in your coop adds fresh eggs to the nest box. Register or log in to collect your
              basket and exchange farm-fresh eggs for Farm Coins inside this interactive farm simulation.
            </p>
          </div>
        )}

        {topic === 'life' && (
          <div className="space-y-3">
            {[
              {
                icon: Leaf,
                title: 'Morning Grain Scatter',
                desc: 'Keep feed troughs full to lift flock happiness (+15%) and earn a bonus egg right away.',
              },
              {
                icon: Sparkles,
                title: 'Fresh Spring Water',
                desc: 'Refill clean drinkers anytime to maintain lively, healthy hens across your yard.',
              },
              {
                icon: Home,
                title: 'Roomy Red Barn Coop',
                desc: 'Track egg harvests, adopted breeds, and daily care streaks from one calm dashboard.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl bg-[#fffaf0] border border-[#e6c487] p-3.5"
                >
                  <div className="w-10 h-10 rounded-xl surface-green text-white flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#004f4a] text-sm">{item.title}</h3>
                    <p className="text-sm text-[#5a3b1f] mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {topic === 'hens' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {HEN_BREEDS.map((breed) => (
              <div
                key={breed.id}
                className="rounded-2xl bg-[#fffaf0] border-2 border-[#e9b63b] overflow-hidden flex flex-col"
              >
                <div className="h-32 w-full bg-[#ee8800] overflow-hidden">
                  <img
                    src={breed.imageUrl}
                    alt={breed.name}
                    className="w-full h-full object-cover object-top"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-3 flex-1 flex flex-col">
                  <h3 className="font-display font-extrabold text-[#00514b] text-base leading-tight">
                    {breed.name}
                  </h3>
                  <p className="text-xs text-[#613d1c] mt-1 flex-1">{breed.tagline}</p>
                  <div className="mt-2 pt-2 border-t border-[#ebd1a0] flex items-center justify-between text-xs font-bold tabular-nums">
                    <span className="text-[#2c7a00]">{breed.eggsPerCollect} eggs / harvest</span>
                    <span className="text-[#9f5f00]">
                      {breed.id === FARMI_HEN_PLAN.breedId
                        ? `Rs. ${FARMI_HEN_PLAN.priceRs}`
                        : `${breed.costCoins} coins`}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoRegister();
            }}
            className="pill-btn-gold w-full cursor-pointer"
          >
            <span className="flex items-center justify-center rounded-full surface-green text-white font-display font-extrabold text-base py-2.5 px-4 whitespace-nowrap">
              Register
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoLogin();
            }}
            className="pill-btn-gold w-full cursor-pointer"
          >
            <span className="flex items-center justify-center rounded-full surface-teal text-white font-display font-extrabold text-base py-2.5 px-4 whitespace-nowrap">
              Login
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
