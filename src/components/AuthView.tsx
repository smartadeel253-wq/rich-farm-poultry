import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  User,
  Phone,
  LogIn,
  UserPlus,
  Check,
  Trash2,
  ShieldCheck,
  Ticket,
  Loader2,
} from 'lucide-react';
import { BrandMark, BottomGoldWave, FarmBarnIcon } from './BrandMark';
import { SavedDeviceAccount, sanitizeReferralCode } from '../utils/farmLogic';
import { fetchReferralLookup } from '../lib/farmService';

interface PendingOnboardingUser {
  uid: string;
  email: string;
  displayName: string;
}

interface AuthViewProps {
  mode: 'login' | 'register';
  authBusy: boolean;
  authError: string | null;
  pendingUser: PendingOnboardingUser | null;
  onBackHome: () => void;
  onSwitchMode: (mode: 'login' | 'register') => void;
  onGoogleSignIn: (mode: 'login' | 'register') => Promise<void>;
  onCompleteOnboarding: (
    username: string,
    whatsapp: string,
    referralCode: string,
    saveOnDevice: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  onCancelOnboarding: () => Promise<void>;
  savedAccounts: SavedDeviceAccount[];
  onRemoveSavedAccount: (usernameKey: string) => void;
  initialReferralCode?: string | null;
}

export const AuthView: React.FC<AuthViewProps> = ({
  mode,
  authBusy,
  authError,
  pendingUser,
  onBackHome,
  onSwitchMode,
  onGoogleSignIn,
  onCompleteOnboarding,
  onCancelOnboarding,
  savedAccounts,
  onRemoveSavedAccount,
  initialReferralCode,
}) => {
  const [username, setUsername] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode || '');
  const [saveOnDevice, setSaveOnDevice] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [refCheck, setRefCheck] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    ownerUsername?: string;
  }>({ status: 'idle' });
  const lastAppliedInitialRef = useRef<string | null>(initialReferralCode || null);

  const isLogin = mode === 'login';
  const errorMessage = localError || authError;

  useEffect(() => {
    if (initialReferralCode && initialReferralCode !== lastAppliedInitialRef.current) {
      lastAppliedInitialRef.current = initialReferralCode;
      setReferralCode(initialReferralCode);
    }
  }, [initialReferralCode]);

  useEffect(() => {
    if (!pendingUser) {
      setRefCheck({ status: 'idle' });
      return;
    }
    const clean = sanitizeReferralCode(referralCode);
    if (!clean) {
      setRefCheck({ status: 'idle' });
      return;
    }
    let active = true;
    setRefCheck({ status: 'checking' });
    const timer = window.setTimeout(async () => {
      try {
        const lookup = await fetchReferralLookup(clean);
        if (!active) return;
        if (lookup && lookup.ownerUid && lookup.ownerUid !== pendingUser.uid) {
          setRefCheck({ status: 'valid', ownerUsername: lookup.ownerUsername });
        } else {
          setRefCheck({ status: 'invalid' });
        }
      } catch {
        if (active) setRefCheck({ status: 'idle' });
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pendingUser, referralCode]);

  useEffect(() => {
    if (pendingUser && !username) {
      const suggestion = pendingUser.displayName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 16);
      if (suggestion.length >= 3) {
        setUsername(suggestion);
      }
    }
  }, [pendingUser, username]);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const result = await onCompleteOnboarding(username, whatsapp, referralCode, saveOnDevice);
    if (!result.ok) {
      setLocalError(result.error || 'Please check your details and try again.');
    }
  };

  return (
    <div className="farm-page-bg flex flex-col justify-between overflow-x-clip">
      <main className="w-full max-w-[460px] md:max-w-[560px] lg:max-w-[960px] mx-auto px-2 sm:px-4 pb-8 pt-2 flex flex-col items-center lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center lg:min-h-[calc(100vh-76px)]">
        {/* Compact Reference Header: Back Button + Centered Brand Logo + Wavy Gold Banner */}
        <header className="w-full lg:col-span-6 relative mb-2 lg:mb-0" aria-label="RICH POULTRY FARM">
          <div className="flex items-center justify-center pt-2 px-3 pb-1 relative">
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to home"
              className="absolute left-3 top-2.5 w-10 h-10 rounded-full gold-frame p-[2.5px] cursor-pointer transition-transform hover:scale-105 active:scale-95 z-10"
            >
              <span className="w-full h-full rounded-full surface-teal flex items-center justify-center text-white">
                <ChevronLeft className="w-6 h-6 -ml-0.5" strokeWidth={2.8} />
              </span>
            </button>
            <BrandMark compact showEggCrest={false} onClick={onBackHome} />
          </div>

          <div className="w-full px-1">
            <svg viewBox="0 0 430 132" className="w-full h-auto block" aria-hidden="true">
              <defs>
                <linearGradient id="authGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fff7b0" />
                  <stop offset="32%" stopColor="#f5be2a" />
                  <stop offset="64%" stopColor="#b06b00" />
                  <stop offset="100%" stopColor="#ffd966" />
                </linearGradient>
                <clipPath id="authBannerClip">
                  <path d="M6,26 C84,4 166,18 240,14 C318,10 374,2 424,20 L424,104 C370,126 300,126 218,118 C134,110 68,128 6,108 Z" />
                </clipPath>
              </defs>
              <path
                d="M2,23 C82,0 166,14 240,10 C318,6 376,-2 428,17 L428,107 C372,130 300,130 218,122 C134,114 66,132 2,111 Z"
                fill="url(#authGoldRim)"
              />
              {!bannerFailed ? (
                <image
                  href="/src/assets/images/hero_farm_banner_1797678619301.jpg"
                  x="0"
                  y="0"
                  width="430"
                  height="132"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath="url(#authBannerClip)"
                  onError={() => setBannerFailed(true)}
                />
              ) : (
                <rect x="0" y="0" width="430" height="132" fill="#81e6d9" clipPath="url(#authBannerClip)" />
              )}
              <path
                d="M6,26 C84,4 166,18 240,14 C318,10 374,2 424,20 L424,104 C370,126 300,126 218,118 C134,110 68,128 6,108 Z"
                fill="none"
                stroke="#fff2ad"
                strokeWidth="2"
                opacity="0.75"
              />
            </svg>
            <img
              src="/src/assets/images/hero_farm_banner_1797678619301.jpg"
              alt="Rich Poultry Farm — hens and eggs on a sunny farm"
              className="sr-only"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
            />
            {bannerFailed && (
              <div className="flex justify-center -mt-20 mb-10">
                <FarmBarnIcon className="w-12 h-12" />
              </div>
            )}
          </div>
        </header>

        <div className="w-full lg:col-span-6 px-1 sm:px-2 space-y-3">
          {/* First-Time Profile Onboarding (after Google Sign-In) */}
          {pendingUser ? (
            <section
              className="w-full gold-frame-soft rounded-[28px] px-5 py-6"
              aria-label="Complete your farm profile"
            >
              <h1 className="font-display font-extrabold text-[1.75rem] text-[#005953] text-center mb-1.5 leading-tight">
                Complete Profile
              </h1>
              <p className="text-center text-xs text-[#634423] mb-4">
                Signed in as <strong>{pendingUser.email}</strong>
              </p>

              <form onSubmit={handleOnboardingSubmit} noValidate className="space-y-3.5">
                <div>
                  <label htmlFor="onboard-username" className="sr-only">
                    Username
                  </label>
                  <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                    <User className="w-6 h-6 text-[#007c74] shrink-0" strokeWidth={2.2} />
                    <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                    <input
                      id="onboard-username"
                      name="unm"
                      type="text"
                      placeholder="Choose Farm Username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e] font-semibold text-base outline-none"
                    />
                  </div>
                  <p className="text-xs text-[#634423] mt-1 ml-2">
                    Letters and numbers only (3–20 characters).
                  </p>
                </div>

                <div>
                  <label htmlFor="onboard-whatsapp" className="sr-only">
                    WhatsApp number
                  </label>
                  <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                    <Phone className="w-6 h-6 text-[#007c74] shrink-0" strokeWidth={2.2} />
                    <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                    <input
                      id="onboard-whatsapp"
                      name="mobile"
                      type="tel"
                      autoComplete="tel"
                      placeholder="WhatsApp Number"
                      value={whatsapp}
                      onChange={(e) => {
                        setWhatsapp(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e] font-semibold text-base outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="onboard-ref" className="sr-only">
                    Referral code (optional)
                  </label>
                  <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                    <Ticket className="w-6 h-6 text-[#007c74] shrink-0" strokeWidth={2.2} />
                    <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                    <input
                      id="onboard-ref"
                      name="ref"
                      type="text"
                      placeholder="Referral Code (Optional)"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e] font-semibold text-base outline-none"
                    />
                  </div>
                  {refCheck.status === 'checking' && (
                    <p className="text-[11px] font-semibold text-[#00746d] mt-1 ml-2">
                      Verifying referral code...
                    </p>
                  )}
                  {refCheck.status === 'valid' && (
                    <p className="text-[11px] font-bold text-[#166534] mt-1 ml-2">
                      ✓ Invited by {refCheck.ownerUsername} — referral will link to their team!
                    </p>
                  )}
                  {refCheck.status === 'invalid' && (
                    <p className="text-[11px] font-semibold text-[#9a3412] mt-1 ml-2">
                      Referral code not found. You can double-check it or leave it blank.
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-3 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    name="remember_device"
                    checked={saveOnDevice}
                    onChange={(e) => setSaveOnDevice(e.target.checked)}
                    className="sr-only"
                  />
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                      saveOnDevice
                        ? 'bg-[#007971] border-[#005853] text-white'
                        : 'bg-[#fff7e9] border-[#c8a36c] text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="w-4 h-4" strokeWidth={3.2} />
                  </span>
                  <span className="text-xs text-[#634423] leading-snug pt-0.5">
                    Remember my Rich Poultry Farm username on this device
                  </span>
                </label>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3.5 py-2.5 text-sm font-semibold text-[#8f2410]"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="pt-1 space-y-2.5">
                  <button type="submit" disabled={authBusy} className="pill-btn-gold w-full cursor-pointer disabled:opacity-70">
                    <span className="w-full rounded-full surface-green flex items-center justify-center gap-2.5 py-3.5 px-6 text-white min-h-[56px]">
                      {authBusy ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <UserPlus className="w-6 h-6" strokeWidth={2.5} />
                      )}
                      <span className="font-display font-extrabold text-xl">
                        {authBusy ? 'Creating Farm...' : 'Start My Farm'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCancelOnboarding()}
                    className="w-full text-xs font-bold text-[#6c4820] hover:underline py-1 cursor-pointer"
                  >
                    Use a different Google account
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <>
              {/* Recent Saved Farm Usernames Hint */}
              {isLogin && savedAccounts.length > 0 && (
                <section
                  className="w-full rounded-2xl bg-[#fff8e9] border-2 border-[#e9b63b] p-3"
                  aria-label="Recent accounts on this device"
                >
                  <p className="text-xs font-bold text-[#005953] mb-2">
                    Recent accounts on this device
                  </p>
                  <div className="flex flex-col gap-2">
                    {savedAccounts.map((acc) => (
                      <div
                        key={acc.usernameKey}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#fff1d6] border border-[#e3c185] px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => void onGoogleSignIn('login')}
                          className="flex items-center gap-2.5 text-left flex-1 min-h-[36px] cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-full surface-teal text-white flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </span>
                          <span className="flex flex-col leading-tight">
                            <span className="font-bold text-sm text-[#004c47]">{acc.username}</span>
                            <span className="text-xs text-[#6c4820]">Tap to sign in with Google</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSavedAccount(acc.usernameKey)}
                          aria-label={`Remove saved account ${acc.username}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#8a4d12] hover:bg-[#f7dfb3] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Main Gold-Bordered Login / Register Card */}
              <section
                className="w-full gold-frame-soft rounded-[28px] px-5 py-6"
                aria-label={isLogin ? 'Login form' : 'Register form'}
              >
                <h1 className="font-display font-extrabold text-[2rem] text-[#005953] text-center mb-2 leading-tight">
                  {isLogin ? 'Welcome Back' : 'Create Account'}
                </h1>
                <p className="text-center text-xs text-[#5d3d1e] mb-4 leading-relaxed">
                  {isLogin
                    ? 'Sign in securely to sync your live flock, egg harvests, wallet, and team across every device.'
                    : 'Register with Google in one tap, then choose your farm username and WhatsApp number.'}
                </p>

                {!isLogin && initialReferralCode && (
                  <p className="text-center text-xs font-bold text-[#00645e] bg-[#e6faf8] border border-[#74c6be] rounded-xl py-2 px-3 mb-4">
                    Invited with referral code:{' '}
                    <span className="font-extrabold">{initialReferralCode}</span>
                  </p>
                )}

                {!isLogin && (
                  <div className="mb-4">
                    <label htmlFor="prefill-ref" className="sr-only">
                      Referral code (optional)
                    </label>
                    <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[50px]">
                      <Ticket className="w-5 h-5 text-[#007c74] shrink-0" strokeWidth={2.2} />
                      <span className="w-[2px] h-6 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                      <input
                        id="prefill-ref"
                        name="ref"
                        type="text"
                        placeholder="Referral Code (Optional)"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e] font-semibold text-sm outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-3 mb-4">
                  <div className="flex items-start gap-2.5 rounded-2xl bg-[#fff8e9] border border-[#e6c487] px-3.5 py-2.5 text-xs text-[#593a1d]">
                    <ShieldCheck className="w-4 h-4 text-[#00746d] shrink-0 mt-0.5" />
                    <span>
                      Real cloud accounts powered by verified Google Sign-In. Your farm balance,
                      transactions, referrals, and withdraw requests are saved live.
                    </span>
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3.5 py-2.5 text-sm font-semibold text-[#8f2410] mb-4"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    setLocalError(null);
                    void onGoogleSignIn(mode);
                  }}
                  className="pill-btn-gold w-full cursor-pointer disabled:opacity-70"
                >
                  <span className="w-full rounded-full surface-green flex items-center justify-center gap-3 py-3.5 px-5 text-white min-h-[60px]">
                    {authBusy ? (
                      <Loader2 className="w-6 h-6 animate-spin shrink-0" />
                    ) : isLogin ? (
                      <LogIn className="w-6 h-6 shrink-0" strokeWidth={2.6} />
                    ) : (
                      <UserPlus className="w-6 h-6 shrink-0" strokeWidth={2.6} />
                    )}
                    <span className="w-[1.5px] h-7 bg-white/70 rounded-full" aria-hidden="true" />
                    <span
                      className="font-display font-extrabold text-[1.08rem] min-[380px]:text-[1.28rem] sm:text-[1.35rem] tracking-tight whitespace-nowrap"
                      style={{ textShadow: '0 2px 4px rgba(18, 56, 0, 0.35)' }}
                    >
                      {authBusy
                        ? 'Connecting...'
                        : isLogin
                          ? 'Continue with Google'
                          : 'Register with Google'}
                    </span>
                  </span>
                </button>

                <p className="text-center text-[0.95rem] font-medium text-[#244e4a] mt-5">
                  {isLogin ? 'Don’t have an account? ' : 'Already have an account? '}
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      onSwitchMode(isLogin ? 'register' : 'login');
                    }}
                    className="font-extrabold text-[#006962] hover:underline cursor-pointer bg-transparent border-0 p-0"
                  >
                    {isLogin ? 'Register' : 'Login'}
                  </button>
                </p>
              </section>
            </>
          )}
        </div>
      </main>

      <footer className="w-full">
        <BottomGoldWave />
      </footer>
    </div>
  );
};
