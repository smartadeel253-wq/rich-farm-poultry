import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Trash2,
  Loader2,
  Ticket,
} from 'lucide-react';
import { BrandMark, BottomGoldWave, FarmBarnIcon } from './BrandMark';
import {
  SavedDeviceAccount,
  validateFullName,
  validatePassword,
  validateWhatsApp,
} from '../utils/farmLogic';

interface AuthViewProps {
  mode: 'login' | 'register';
  authBusy: boolean;
  authError: string | null;
  onBackHome: () => void;
  onSwitchMode: (mode: 'login' | 'register') => void;
  onEmailRegister: (
    name: string,
    whatsapp: string,
    password: string,
    referralCode: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onEmailLogin: (
    whatsapp: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  savedAccounts: SavedDeviceAccount[];
  onRemoveSavedAccount: (usernameKey: string) => void;
  initialReferralCode?: string | null;
}

export const AuthView: React.FC<AuthViewProps> = ({
  mode,
  authBusy,
  authError,
  onBackHome,
  onSwitchMode,
  onEmailRegister,
  onEmailLogin,
  savedAccounts,
  onRemoveSavedAccount,
  initialReferralCode,
}) => {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const isLogin = mode === 'login';
  const errorMessage = localError || authError;

  const handleSelectSavedAccount = (acc: SavedDeviceAccount) => {
    setLocalError(null);
    if (acc.whatsapp) {
      setWhatsapp(acc.whatsapp);
    }
    window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 30);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (isLogin) {
      const wCheck = validateWhatsApp(whatsapp);
      if (!wCheck.valid) {
        setLocalError(wCheck.error || 'Please enter your WhatsApp number.');
        return;
      }
      const pCheck = validatePassword(password);
      if (!pCheck.valid) {
        setLocalError(pCheck.error || 'Please enter your password.');
        return;
      }
      const res = await onEmailLogin(wCheck.normalized, password);
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
      return;
    }

    const nCheck = validateFullName(name);
    if (!nCheck.valid) {
      setLocalError(nCheck.error || 'Please enter your name.');
      return;
    }
    const wCheck = validateWhatsApp(whatsapp);
    if (!wCheck.valid) {
      setLocalError(wCheck.error || 'Please enter a valid WhatsApp number.');
      return;
    }
    const pCheck = validatePassword(password);
    if (!pCheck.valid) {
      setLocalError(pCheck.error || 'Password must be at least 6 characters.');
      return;
    }

    const res = await onEmailRegister(
      nCheck.normalized,
      wCheck.normalized,
      password,
      initialReferralCode || '',
    );
    if (!res.ok && res.error) {
      setLocalError(res.error);
    }
  };

  return (
    <div className="farm-page-bg flex flex-col justify-between overflow-x-clip">
      <main className="w-full max-w-[460px] md:max-w-[560px] lg:max-w-[960px] mx-auto px-2 sm:px-4 pb-8 pt-2 flex flex-col items-center lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center lg:min-h-[calc(100vh-76px)]">
        {/* Compact Header: Back Button + Centered Brand Logo + Wavy Gold Banner */}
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
          {/* Saved Account Hint on Login */}
          {isLogin && savedAccounts.length > 0 && (
            <section
              className="w-full rounded-2xl bg-[#fff8e9] border-2 border-[#e9b63b] p-3"
              aria-label="Recent accounts on this device"
            >
              <p className="text-xs font-bold text-[#005953] mb-2">
                Saved accounts on this device (tap to fill)
              </p>
              <div className="flex flex-col gap-2">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.usernameKey}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#fff1d6] border border-[#e3c185] px-2 py-1.5 hover:bg-[#ffe8bd] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSavedAccount(acc)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer bg-transparent border-0 p-1"
                    >
                      <span className="w-8 h-8 rounded-full surface-teal text-white flex items-center justify-center shrink-0">
                        <User className="w-4 h-4" />
                      </span>
                      <span className="flex flex-col leading-tight min-w-0">
                        <span className="font-bold text-sm text-[#004c47] truncate">
                          {acc.username}
                        </span>
                        <span className="text-[11px] text-[#6c4820] truncate">
                          {acc.whatsapp
                            ? `${acc.whatsapp} · Tap to sign in`
                            : acc.email
                              ? `${acc.email} · Tap to select`
                              : 'Tap to fill & enter password'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSavedAccount(acc.usernameKey);
                      }}
                      aria-label={`Remove saved account ${acc.username}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#8a4d12] hover:bg-[#f7dfb3] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Main Gold-Bordered Login / Create Account Card */}
          <section
            className="w-full gold-frame-soft rounded-[28px] px-5 py-6"
            aria-label={isLogin ? 'Login form' : 'Create account form'}
          >
            <h1 className="font-display font-extrabold text-[1.9rem] sm:text-[2rem] text-[#005953] text-center mb-1.5 leading-tight">
              {isLogin ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className="text-center text-xs text-[#5d3d1e] mb-4 leading-relaxed">
              {isLogin
                ? 'Sign in with your WhatsApp number and password.'
                : 'Enter your name, WhatsApp number, and a custom password to get started.'}
            </p>

            {/* Show referral link badge when visitor arrived via ?ref= */}
            {!isLogin && initialReferralCode && (
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#00645e] bg-[#e6faf8] border border-[#74c6be] rounded-xl py-2 px-3 mb-4">
                <Ticket className="w-4 h-4 shrink-0" />
                <span>
                  Invited via referral:{' '}
                  <strong className="font-extrabold">{initialReferralCode}</strong>
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {/* Field 1: Name (Register only) */}
              {!isLogin && (
                <div>
                  <label htmlFor="auth-name" className="text-xs font-bold text-[#005953] block mb-1 ml-1">
                    Name
                  </label>
                  <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                    <User className="w-5 h-5 text-[#007c74] shrink-0" strokeWidth={2.2} />
                    <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      maxLength={20}
                      placeholder="Enter your full name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e]/75 font-semibold text-base outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Field 2: WhatsApp Number */}
              <div>
                <label htmlFor="auth-whatsapp" className="text-xs font-bold text-[#005953] block mb-1 ml-1">
                  WhatsApp Number
                </label>
                <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                  <Phone className="w-5 h-5 text-[#007c74] shrink-0" strokeWidth={2.2} />
                  <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <input
                    id="auth-whatsapp"
                    name="whatsapp"
                    type="tel"
                    autoComplete="tel"
                    placeholder="e.g., 03001234567"
                    value={whatsapp}
                    onChange={(e) => {
                      setWhatsapp(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e]/75 font-semibold text-base outline-none"
                  />
                </div>
              </div>

              {/* Field 3: Custom Password */}
              <div>
                <label htmlFor="auth-password" className="text-xs font-bold text-[#005953] block mb-1 ml-1">
                  Password
                </label>
                <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-3 min-h-[54px]">
                  <Lock className="w-5 h-5 text-[#007c74] shrink-0" strokeWidth={2.2} />
                  <span className="w-[2px] h-7 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <input
                    ref={passwordInputRef}
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    placeholder={isLogin ? 'Enter your password' : 'Create a password (min 6 chars)'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    className="w-full bg-transparent text-[#0a4642] placeholder:text-[#2f524e]/75 font-semibold text-base outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-[#006962] hover:text-[#004c47] p-1 cursor-pointer shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3.5 py-2.5 text-sm font-semibold text-[#8f2410]"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="pill-btn-gold w-full cursor-pointer disabled:opacity-70 pt-1"
              >
                <span className="w-full rounded-full surface-green flex items-center justify-center gap-3 py-3.5 px-5 text-white min-h-[58px]">
                  {authBusy ? (
                    <Loader2 className="w-6 h-6 animate-spin shrink-0" />
                  ) : isLogin ? (
                    <LogIn className="w-6 h-6 shrink-0" strokeWidth={2.6} />
                  ) : (
                    <UserPlus className="w-6 h-6 shrink-0" strokeWidth={2.6} />
                  )}
                  <span className="w-[1.5px] h-7 bg-white/70 rounded-full" aria-hidden="true" />
                  <span
                    className="font-display font-extrabold text-[1.15rem] sm:text-[1.35rem] tracking-tight whitespace-nowrap"
                    style={{ textShadow: '0 2px 4px rgba(18, 56, 0, 0.35)' }}
                  >
                    {authBusy
                      ? isLogin
                        ? 'Signing In...'
                        : 'Creating Account...'
                      : isLogin
                        ? 'Login'
                        : 'Create Account'}
                  </span>
                </span>
              </button>
            </form>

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
        </div>
      </main>

      <footer className="w-full">
        <BottomGoldWave />
      </footer>
    </div>
  );
};
