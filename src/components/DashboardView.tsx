import React, { useEffect, useState } from 'react';
import {
  Menu,
  Bell,
  X,
  Home,
  ShoppingCart,
  Copy,
  Check,
  Headphones,
  Megaphone,
  Users,
  Award,
  Download,
  ShieldCheck,
  Hourglass,
  Coins,
  User,
  Wallet,
  History,
  LogOut,
  Plus,
} from 'lucide-react';
import {
  AppSettings,
  CartItem,
  DepositRequestRecord,
  FARMI_HEN_PLAN,
  FarmState,
  FarmUserAccount,
  HenOrderRecord,
  MarketPayoutMethod,
  PaymentMethod,
  SavedDeviceAccount,
  TeamSummary,
  WithdrawRequestRecord,
  buildReferralUrl,
  formatEggCountdown,
  getEffectiveEggYield,
  getTotalHens,
} from '../utils/farmLogic';
import { BrandMark, EggCrestIcon, FarmBarnIcon } from './BrandMark';
import { WalletSection, WalletSubTab } from './WalletSection';
import { AccountSection, TeamSection } from './TeamAccountSection';
import { BuyCartSection } from './BuyCartSection';
import { SellStoresSection } from './SellStoresSection';
import { TransactionHistorySection } from './TransactionHistorySection';
import { SupportModals, SupportModalType } from './SupportModals';

export type DashboardTab =
  | 'overview'
  | 'buy'
  | 'farm'
  | 'sell'
  | 'history'
  | 'wallet'
  | 'team'
  | 'account';

interface DashboardViewProps {
  user: FarmUserAccount;
  farm: FarmState;
  cart: CartItem[];
  henOrders: HenOrderRecord[];
  depositRequests: DepositRequestRecord[];
  withdrawRequests: WithdrawRequestRecord[];
  teamSummary: TeamSummary;
  savedAccounts: SavedDeviceAccount[];
  onRefreshTeam: () => void;
  onSubmitDirectOrder: (
    item: CartItem,
    trxReference: string,
    screenshotLabel: string,
  ) => Promise<{ ok: boolean; error?: string; orderId?: string }>;
  onCollectEggs: () => void;
  onSubmitMarketEggSale: (
    storeId: string,
    quantity: number,
    payoutMethod: MarketPayoutMethod,
    accountHolder: string,
    accountNumber: string,
  ) => Promise<{ ok: boolean; error?: string; payout?: number; sold?: number; storeName?: string }>;
  onDeposit: (
    amount: number,
    method: PaymentMethod,
    trxReference: string,
    note: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onWithdraw: (
    amount: number,
    method: PaymentMethod,
    accountHolder: string,
    accountNumber: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveSavedAccount: (usernameKey: string) => void;
  onLogout: () => void;
  onBackHome: () => void;
  onOpenWhatsAppChannel: () => void;
  externalSupportModal?: SupportModalType;
  onClearExternalSupportModal?: () => void;
  isAdmin?: boolean;
  onOpenAdminPanel?: () => void;
  appSettings?: AppSettings;
}

const EggNestIcon: React.FC<{ className?: string }> = ({ className = 'w-20 h-16' }) => (
  <svg viewBox="0 0 96 72" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="nestEggG" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#fffef8" />
        <stop offset="55%" stopColor="#f9dfb2" />
        <stop offset="100%" stopColor="#cf9149" />
      </radialGradient>
    </defs>
    {/* Leaves */}
    <path d="M12 46 Q4 26 24 26 Q22 42 12 46 Z" fill="#46a300" />
    <path d="M84 46 Q92 26 72 26 Q74 42 84 46 Z" fill="#46a300" />
    {/* Back Egg */}
    <ellipse cx="48" cy="24" rx="13" ry="17" fill="url(#nestEggG)" stroke="#b87e34" strokeWidth="1.2" />
    {/* Left & Right Eggs */}
    <ellipse cx="33" cy="34" rx="12" ry="16" transform="rotate(-14 33 34)" fill="url(#nestEggG)" stroke="#b87e34" strokeWidth="1.2" />
    <ellipse cx="63" cy="34" rx="12" ry="16" transform="rotate(14 63 34)" fill="url(#nestEggG)" stroke="#b87e34" strokeWidth="1.2" />
    {/* Cozy Woven Nest */}
    <path d="M10 42 Q48 66 86 42 Q80 66 48 68 Q16 66 10 42 Z" fill="#c78b36" stroke="#8a5614" strokeWidth="1.5" />
    <path d="M14 44 Q48 62 82 44" fill="none" stroke="#f0c36d" strokeWidth="2.5" />
    <path d="M18 52 Q48 67 78 52" fill="none" stroke="#f0c36d" strokeWidth="2" />
  </svg>
);

const GoldenHourglassIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-16' }) => (
  <svg viewBox="0 0 64 76" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="hgGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#a66400" />
        <stop offset="35%" stopColor="#ffe77a" />
        <stop offset="65%" stopColor="#f0ad1a" />
        <stop offset="100%" stopColor="#8c5000" />
      </linearGradient>
    </defs>
    <rect x="8" y="4" width="48" height="8" rx="4" fill="url(#hgGold)" />
    <rect x="8" y="64" width="48" height="8" rx="4" fill="url(#hgGold)" />
    <rect x="13" y="12" width="4" height="52" fill="url(#hgGold)" />
    <rect x="47" y="12" width="4" height="52" fill="url(#hgGold)" />
    <path d="M19 12 H45 C45 27 36 33 32 38 C28 33 19 27 19 12 Z" fill="#d8f3f0" stroke="#e5b12d" strokeWidth="1.5" />
    <path d="M19 64 H45 C45 49 36 43 32 38 C28 43 19 49 19 64 Z" fill="#d8f3f0" stroke="#e5b12d" strokeWidth="1.5" />
    <ellipse cx="32" cy="24" rx="7" ry="8" fill="#fce4bc" />
    <ellipse cx="26" cy="56" rx="5.5" ry="6" fill="#fce4bc" />
    <ellipse cx="38" cy="56" rx="5.5" ry="6" fill="#fce4bc" />
  </svg>
);

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  farm,
  cart,
  henOrders,
  depositRequests,
  withdrawRequests,
  teamSummary,
  savedAccounts,
  onRefreshTeam,
  onSubmitDirectOrder,
  onCollectEggs,
  onSubmitMarketEggSale,
  onDeposit,
  onWithdraw,
  onRemoveSavedAccount,
  onLogout,
  onBackHome,
  onOpenWhatsAppChannel,
  externalSupportModal,
  onClearExternalSupportModal,
  isAdmin,
  onOpenAdminPanel,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [walletSubTab, setWalletSubTab] = useState<WalletSubTab>('withdraw');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [supportModal, setSupportModal] = useState<SupportModalType>(null);
  const [countdown, setCountdown] = useState<string>(() => formatEggCountdown());
  const [planDetailsOpen, setPlanDetailsOpen] = useState(false);

  const totalHens = getTotalHens(farm);
  const nextYield = getEffectiveEggYield(farm);
  const readyEggs = totalHens > 0 ? (farm.pendingEggs > 0 ? farm.pendingEggs : nextYield) : 0;
  const inviteUrl = buildReferralUrl(user.referralCode || user.username);

  const pendingHensQty = henOrders
    .filter((o) => o.status === 'Pending Easypaisa Verification')
    .reduce((sum, o) => sum + o.totalQty, 0);
  const pendingAlerts =
    henOrders.filter((o) => o.status === 'Pending Easypaisa Verification').length +
    withdrawRequests.filter((w) => w.status === 'Pending Withdrawal').length;

  const eggSellTotal = farm.transactions
    .filter((t) => t.type === 'sell')
    .reduce((sum, t) => sum + Math.max(0, t.amountCoins), 0);
  const referEggs = teamSummary.level1 * FARMI_HEN_PLAN.referEggs;
  const totalProfitEggs = farm.totalEggsCollected;

  useEffect(() => {
    if (externalSupportModal) {
      setSupportModal(externalSupportModal);
      onClearExternalSupportModal?.();
    }
  }, [externalSupportModal, onClearExternalSupportModal]);

  useEffect(() => {
    if (totalHens === 0) return;
    const id = window.setInterval(() => setCountdown(formatEggCountdown()), 1000);
    return () => window.clearInterval(id);
  }, [totalHens]);

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openWallet = (sub: WalletSubTab) => {
    setWalletSubTab(sub);
    selectTab('wallet');
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      // Ignore clipboard failures.
    }
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1800);
  };

  return (
    <div className="farm-page-bg min-h-screen flex flex-col justify-between pb-24">
      <div className="w-full max-w-[480px] sm:max-w-[600px] md:max-w-[780px] lg:max-w-[1040px] mx-auto px-2.5 sm:px-4 md:px-6 pt-2 pb-6 space-y-3 md:space-y-4">
        {/* TOP GLOSSY TEAL GOLD-RIMMED BAR (Matches all 12 screenshots) */}
        <header className="topbar-gloss-teal rounded-[18px] px-2.5 py-1.5 flex items-center justify-between gap-2 sticky top-2 z-30">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="w-10 h-10 rounded-xl bg-[#004440] border-2 border-[#f2c33d] text-[#ffe176] flex items-center justify-center cursor-pointer active:scale-95"
            >
              <Menu className="w-5 h-5" strokeWidth={2.6} />
            </button>
            <span className="h-7 w-[1.5px] bg-[#f2c33d]/80" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => selectTab('overview')}
            className="flex-1 flex justify-center cursor-pointer bg-transparent border-0 p-0"
            aria-label="Go to Rich Poultry Farm Home"
          >
            <div className="rounded-xl bg-[#fff8e8]/95 px-2.5 py-0.5 shadow-sm">
              <BrandMark compact showEggCrest={false} />
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="h-7 w-[1.5px] bg-[#f2c33d]/80" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setSupportModal('notifications')}
              aria-label="Notifications"
              className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#ffd43b] cursor-pointer active:scale-95"
            >
              <Bell className="w-6 h-6 fill-[#ffc107] drop-shadow" strokeWidth={2} />
              {pendingAlerts > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] rounded-full bg-[#e03131] text-white text-[10px] font-black flex items-center justify-center px-1 border border-white tabular-nums">
                  {pendingAlerts}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* ===================== HOME TAB (Screenshots 8, 9, 10, 11) ===================== */}
        {activeTab === 'overview' && (
          <div className="space-y-3 md:space-y-4">
            {/* 1 & 2. Welcome Back + Egg Balance Banner (side-by-side on md+) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <section className="farm-card-cream rounded-[20px] p-3 flex items-center gap-3">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full gold-frame p-[3px] shrink-0 overflow-hidden">
                <div className="w-full h-full rounded-full surface-teal flex items-center justify-center text-[#ffe68a]">
                  <User className="w-8 h-8 sm:w-9 sm:h-9" strokeWidth={2.2} />
                </div>
              </div>
              <span className="h-12 sm:h-14 w-[2px] bg-[#e3b74c] rounded-full shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="font-display font-extrabold text-sm text-[#004f4a] leading-tight">
                  Welcome Back
                </p>
                <div className="mt-1 inline-block max-w-full rounded-full surface-teal border border-[#f2c33d] px-3.5 py-1">
                  <p className="font-display font-black text-base text-white truncate">
                    {user.username}
                  </p>
                </div>
                <p className="text-[11px] font-semibold text-[#6c4820] mt-1 truncate">
                  Referred by: {user.referredByCode || 'Direct Member'}
                </p>
              </div>
            </section>

            {/* 2. Egg Balance Banner */}
            <section className="farm-card-teal rounded-[22px] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0 text-center">
                <p className="font-display font-extrabold text-sm text-white">Egg Balance</p>
                <div className="mt-1.5 rounded-full bg-[#004c47] border-2 border-[#f2c33d] px-3 sm:px-4 py-1.5 shadow-inner">
                  <p className="font-display font-black text-xl sm:text-2xl text-white tabular-nums leading-none whitespace-nowrap">
                    {farm.eggBasket} Eggs
                  </p>
                </div>
              </div>
              <span className="h-14 sm:h-16 w-[1.5px] bg-[#f2c33d]/80 shrink-0" aria-hidden="true" />
              <EggNestIcon className="w-20 h-14 sm:w-24 sm:h-[70px] shrink-0 drop-shadow" />
            </section>
            </div>

            {/* 3. Big Side-by-Side Buy Hen / Sell Eggs Buttons */}
            <div className="grid grid-cols-2 gap-2.5 md:gap-3">
              <button
                type="button"
                onClick={() => selectTab('buy')}
                className="rounded-[18px] surface-lime border-2 border-[#f2c33d] px-2.5 sm:px-3 py-3 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer min-h-[58px] active:scale-[0.98]"
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/90 border border-[#72c400] flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-[#005953]" strokeWidth={2.5} />
                </span>
                <span className="font-display font-black text-base sm:text-lg text-white drop-shadow-[0_1.5px_2px_rgba(18,58,0,0.45)] whitespace-nowrap">
                  Buy Hen
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectTab('sell')}
                className="rounded-[18px] surface-amber border-2 border-[#f2c33d] px-2.5 sm:px-3 py-3 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer min-h-[58px] active:scale-[0.98]"
              >
                <EggCrestIcon className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 drop-shadow" />
                <span className="font-display font-black text-base sm:text-lg text-white drop-shadow-[0_1.5px_2px_rgba(92,38,0,0.45)] whitespace-nowrap">
                  Sell Eggs
                </span>
              </button>
            </div>

            {/* 4 & 5. Referral Link + My Farm Live Card (side-by-side on md+) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 4. Referral Link Card */}
            <section className="farm-card-teal rounded-[18px] p-2.5 sm:p-3 flex flex-col justify-center space-y-1.5">
              <p className="text-[11px] font-display font-extrabold text-white ml-1">
                Referral Link
              </p>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  aria-label="Your referral link"
                  value={inviteUrl}
                  className="flex-1 min-w-0 rounded-xl bg-[#fffaf0] border border-[#f2c33d] px-3 py-2 text-[11px] font-bold text-[#004f4a] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyRef()}
                  aria-label="Copy referral link"
                  className="w-10 h-9 rounded-xl surface-lime border border-[#f2c33d] text-[#0f3800] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-4 h-4" strokeWidth={2.8} /> : <Copy className="w-4 h-4" strokeWidth={2.5} />}
                </button>
              </div>
            </section>

            {/* 5. My Farm Live Card */}
            <section className="farm-card-teal rounded-[22px] p-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => selectTab('farm')}
                className="w-24 h-20 rounded-2xl border-2 border-[#f2c33d] overflow-hidden shrink-0 cursor-pointer bg-[#f59e0b]"
                aria-label="Open My Farm"
              >
                <img
                  src={FARMI_HEN_PLAN.imageUrl}
                  alt="My Farm white hen"
                  className="w-full h-full object-cover object-center"
                  referrerPolicy="no-referrer"
                />
              </button>
              <span className="h-16 w-[1.5px] bg-[#f2c33d]/80 shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0 space-y-1.5">
                <button
                  type="button"
                  onClick={() => selectTab('farm')}
                  className="text-left cursor-pointer bg-transparent border-0 p-0"
                >
                  <h2 className="font-display font-black text-xl text-white leading-none">
                    My Farm
                  </h2>
                  <p className="text-[11px] font-semibold text-[#c9f5ef] mt-0.5">
                    {totalHens > 0 ? `${totalHens} active ${totalHens === 1 ? 'hen' : 'hens'}` : 'No active hens'}
                  </p>
                </button>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-xl bg-[#fff3d2] border border-[#e3b74c] px-2.5 py-1 font-display font-black text-sm text-[#0f3834] tabular-nums">
                    {totalHens > 0 ? countdown : '--:--:--'}
                  </span>
                  <button
                    type="button"
                    onClick={() => (readyEggs > 0 ? onCollectEggs() : selectTab('farm'))}
                    className="rounded-full surface-lime border border-[#f2c33d] px-3 py-1 font-display font-black text-xs text-[#0f3800] cursor-pointer tabular-nums whitespace-nowrap"
                  >
                    {readyEggs} Eggs Due
                  </button>
                </div>
              </div>
            </section>
            </div>

            {/* 6. Support 3x2 Grid on mobile -> 6 columns on md+ */}
            <section className="space-y-2.5 pt-1" aria-label="Support">
              <div className="flex justify-center">
                <span className="rounded-full topbar-gloss-teal px-6 py-1 font-display font-extrabold text-base text-white">
                  Support
                </span>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-2.5">
                {[
                  { label: 'Admin', icon: Headphones, onClick: () => setSupportModal('admin'), tone: 'text-[#00746d]' },
                  { label: 'Join Channel', icon: Megaphone, onClick: onOpenWhatsAppChannel, tone: 'text-[#d97706]' },
                  { label: 'Join Group', icon: Users, onClick: () => setSupportModal('group'), tone: 'text-[#00746d]' },
                  { label: 'CEO Admin', icon: Award, onClick: () => setSupportModal('ceo'), tone: 'text-[#b77900]' },
                  { label: 'App Install', icon: Download, onClick: () => setSupportModal('install'), tone: 'text-[#00746d]' },
                  { label: 'Certificates', icon: ShieldCheck, onClick: () => setSupportModal('certificates'), tone: 'text-[#c97e00]' },
                ].map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.label}
                      type="button"
                      onClick={tile.onClick}
                      className="farm-card-cream rounded-[18px] py-3 px-1.5 sm:px-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform min-h-[74px]"
                    >
                      <Icon className={`w-6 h-6 sm:w-7 sm:h-7 ${tile.tone}`} strokeWidth={2.2} />
                      <span className="font-display font-extrabold text-[10px] min-[380px]:text-[11px] sm:text-xs text-[#004f4a] whitespace-nowrap">
                        {tile.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 7. Live Stats 2-Column Grid (Screenshot 10) */}
            <section className="space-y-2 pt-1" aria-label="Farm statistics">
              {/* Row 1: Pending Hens | Pending Eggs */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => selectTab('history')}
                  className="farm-card-teal rounded-[18px] p-2.5 flex items-center gap-2 text-left cursor-pointer"
                >
                  <Hourglass className="w-7 h-7 text-[#ffd966] shrink-0" />
                  <span className="h-10 w-[1.5px] bg-[#f2c33d]/60 shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0 text-center">
                    <p className="text-[11px] font-bold text-white leading-tight">Pending Hens</p>
                    <span className="mt-1 inline-block rounded-lg bg-[#fff4d4] border border-[#e3b74c] px-3 py-0.5 font-display font-black text-base text-[#004f4a] tabular-nums">
                      {pendingHensQty}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('farm')}
                  className="farm-card-teal rounded-[18px] p-2.5 flex items-center gap-2 text-left cursor-pointer"
                >
                  <Hourglass className="w-7 h-7 text-[#ffd966] shrink-0" />
                  <span className="h-10 w-[1.5px] bg-[#f2c33d]/60 shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0 text-center">
                    <p className="text-[11px] font-bold text-white leading-tight">Pending Eggs</p>
                    <span className="mt-1 inline-block rounded-lg bg-[#fff4d4] border border-[#e3b74c] px-3 py-0.5 font-display font-black text-base text-[#004f4a] tabular-nums">
                      {farm.pendingEggs}
                    </span>
                  </div>
                </button>
              </div>

              {/* Rows 2–4: Cream Stat Pills */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5">
                <div className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 min-w-0 text-xs font-extrabold text-[#004f4a]">
                    <FarmBarnIcon className="w-5 h-5 shrink-0" />
                    <span className="truncate">Total Hens</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums">
                    {totalHens}
                  </span>
                </div>

                <div className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 min-w-0 text-xs font-extrabold text-[#004f4a]">
                    <EggCrestIcon className="w-5 h-5 shrink-0" />
                    <span className="truncate">Total Eggs</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums">
                    {farm.totalEggsCollected}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openWallet('withdraw')}
                  className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-xs font-extrabold text-[#004f4a]">
                    <Coins className="w-5 h-5 text-[#c77d00] shrink-0" />
                    <span className="truncate">Withdraw</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums whitespace-nowrap">
                    Rs. {farm.withdrawableCoins || 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('team')}
                  className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-xs font-extrabold text-[#004f4a]">
                    <Users className="w-5 h-5 text-[#00746d] shrink-0" />
                    <span className="truncate">Refer Eggs</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums">
                    {referEggs}
                  </span>
                </button>

                <div className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 min-w-0 text-[11px] font-extrabold text-[#004f4a]">
                    <EggCrestIcon className="w-5 h-5 shrink-0" />
                    <span className="truncate">Profit Eggs</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums">
                    {totalProfitEggs}
                  </span>
                </div>

                <div className="farm-card-cream rounded-[16px] px-2.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 min-w-0 text-[11px] font-extrabold text-[#004f4a]">
                    <Wallet className="w-5 h-5 text-[#00746d] shrink-0" />
                    <span className="truncate">Sell Amount</span>
                  </span>
                  <span className="rounded-full surface-teal px-2.5 py-0.5 font-display font-black text-xs text-white tabular-nums whitespace-nowrap">
                    Rs. {eggSellTotal}
                  </span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ===================== BUY HEN TAB (Screenshots 1–4) ===================== */}
        {activeTab === 'buy' && (
          <BuyCartSection
            farm={farm}
            cart={cart}
            henOrders={henOrders}
            onSubmitDirectOrder={onSubmitDirectOrder}
            onOpenHistory={() => selectTab('history')}
          />
        )}

        {/* ===================== MY FARM TAB (Screenshot 6) ===================== */}
        {activeTab === 'farm' && (
          <section className="space-y-3" aria-label="My Farm">
            <div className="flex justify-center">
              <span className="rounded-full surface-lime border-2 border-[#f2c33d] px-10 py-1.5 font-display font-black text-xl text-[#0f3800] shadow-sm">
                My Farm
              </span>
            </div>

            {/* Active Hens + Next Egg Collection Banners (side-by-side on md+) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="farm-card-cream rounded-[24px] p-3 flex items-center gap-3 overflow-hidden">
              <div className="w-24 h-20 sm:w-28 sm:h-24 rounded-2xl border-2 border-[#f2c33d] overflow-hidden shrink-0 bg-[#63b3ed]">
                <img
                  src="/src/assets/images/hero_sunny_farm_1797678619509.jpg"
                  alt="Sunny chicken coop"
                  className="w-full h-full object-cover object-center"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex-1 min-w-0 text-center space-y-1">
                <h2 className="font-display font-black text-lg sm:text-xl text-[#004f4a]">Active Hens</h2>
                <div className="rounded-full surface-lime border border-[#c7a100] px-3 sm:px-4 py-1.5">
                  <p className="font-display font-black text-lg sm:text-xl text-[#0f3800] tabular-nums whitespace-nowrap">
                    {totalHens} {totalHens === 1 ? 'Hen' : 'Hens'}
                  </p>
                </div>
                <p className="text-[10px] sm:text-[11px] font-bold text-[#6c4820] tabular-nums">
                  {totalHens > 0 ? '1' : '0'} Active Plans · {totalHens * FARMI_HEN_PLAN.dailyEggs} Eggs / Day
                </p>
              </div>
            </div>

            {/* Next Egg Collection Banner */}
            <div className="farm-card-teal rounded-[24px] p-4 flex items-center gap-3">
              <GoldenHourglassIcon className="w-14 h-16 sm:w-16 sm:h-20 shrink-0" />
              <div className="flex-1 min-w-0 text-center space-y-1.5">
                <p className="text-xs font-bold text-[#d5f5ef]">Next Egg Collection</p>
                <p className="font-display font-black text-xl sm:text-2xl text-white tabular-nums leading-tight">
                  {totalHens > 0 ? countdown : 'No active hens'}
                </p>
                <button
                  type="button"
                  disabled={readyEggs === 0}
                  onClick={onCollectEggs}
                  className="rounded-full surface-lime border border-[#f2c33d] px-4 py-1 font-display font-black text-xs text-[#0f3800] tabular-nums cursor-pointer disabled:opacity-90 disabled:cursor-default"
                >
                  +{readyEggs} Eggs Due
                </button>
              </div>
            </div>
            </div>

            <h2 className="font-display font-black text-xl text-[#004f4a] text-center pt-1">
              Your Plans
            </h2>

            {totalHens === 0 ? (
              <div className="farm-card-cream rounded-[22px] p-5 text-center space-y-1">
                <p className="font-display font-extrabold text-sm text-[#004f4a]">
                  No active hens yet
                </p>
                <p className="text-xs text-[#6c4820]">
                  Buy hens to start your farm and collect daily eggs.
                </p>
              </div>
            ) : (
              (() => {
                const daysElapsed = Math.min(
                  FARMI_HEN_PLAN.durationDays,
                  Math.max(1, Math.floor((Date.now() - (user.createdAt || Date.now())) / 86400000) + 1),
                );
                const pct = Math.min(100, Math.round((daysElapsed / FARMI_HEN_PLAN.durationDays) * 100));
                return (
                  <div className="farm-card-cream rounded-[22px] p-3.5 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-full gold-frame p-[3px] shrink-0 overflow-hidden bg-[#004f4a]">
                        <img
                          src={FARMI_HEN_PLAN.imageUrl}
                          alt="Active Farmi Hen"
                          className="w-full h-full rounded-full object-cover object-top"
                        />
                      </div>
                      <span className="h-14 w-[1.5px] bg-[#e3b74c] shrink-0 mt-1" aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display font-black text-lg text-[#004f4a] leading-tight">
                            {FARMI_HEN_PLAN.name}
                          </p>
                          <span className="rounded-full surface-lime border border-[#c7a100] px-2.5 py-0.5 text-[10px] font-display font-black text-[#0f3800]">
                            Active
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#5a4124] mt-0.5 tabular-nums">
                          {totalHens} {totalHens === 1 ? 'hen' : 'hens'} | {FARMI_HEN_PLAN.dailyEggs * totalHens} egg(s) / day
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <div className="flex-1 h-2.5 rounded-full bg-[#fffaf0] border border-[#d6b275] overflow-hidden">
                            <div className="h-full surface-lime" style={{ width: `${Math.max(4, pct)}%` }} />
                          </div>
                          <span className="text-[11px] font-extrabold text-[#004f4a] whitespace-nowrap tabular-nums">
                            Day {daysElapsed} of {FARMI_HEN_PLAN.durationDays}
                          </span>
                        </div>
                        <p className="text-[10px] font-bold text-[#6c4820] mt-1 tabular-nums">
                          Next collection: {countdown}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPlanDetailsOpen((prev) => !prev)}
                        className="text-[11px] font-extrabold text-[#006962] cursor-pointer hover:underline"
                      >
                        {planDetailsOpen ? '▾ Hide details' : '▸ Plan details'}
                      </button>
                    </div>

                    {planDetailsOpen && (
                      <div className="rounded-xl bg-[#fffaf0] border border-[#e3c185] p-3 text-xs grid grid-cols-2 gap-2 text-[#4a2e12]">
                        <span>Hen Price: <strong>Rs. {FARMI_HEN_PLAN.priceRs}</strong></span>
                        <span>Daily Yield: <strong>{FARMI_HEN_PLAN.dailyEggs * totalHens} / day</strong></span>
                        <span>Refer Bonus: <strong>{FARMI_HEN_PLAN.referEggs} Eggs</strong></span>
                        <span>Plan Term: <strong>{FARMI_HEN_PLAN.durationDays} Days</strong></span>
                        <button
                          type="button"
                          onClick={onCollectEggs}
                          className="col-span-2 mt-1 rounded-full surface-teal border border-[#f2c33d] py-1.5 font-display font-extrabold text-white cursor-pointer"
                        >
                          Collect Ready Eggs (+{readyEggs})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => selectTab('buy')}
                className="rounded-full surface-lime border-2 border-[#f2c33d] px-8 py-2 font-display font-black text-xs text-[#0f3800] cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-4 h-4" strokeWidth={3} />
                Buy more hens
              </button>
            </div>
          </section>
        )}

        {/* ===================== SELL EGGS TAB (3-Step Market Flow) ===================== */}
        {activeTab === 'sell' && (
          <SellStoresSection
            farm={farm}
            onCollectEggs={onCollectEggs}
            onSubmitMarketEggSale={onSubmitMarketEggSale}
            onGoBuyHens={() => selectTab('buy')}
            onGoHistory={() => selectTab('history')}
          />
        )}

        {/* ===================== TRANSACTION HISTORY TAB (Screenshot 7) ===================== */}
        {activeTab === 'history' && (
          <TransactionHistorySection
            farm={farm}
            henOrders={henOrders}
            depositRequests={depositRequests}
            withdrawRequests={withdrawRequests}
          />
        )}

        {/* ===================== WALLET / WITHDRAW TAB ===================== */}
        {activeTab === 'wallet' && (
          <WalletSection
            farm={farm}
            depositRequests={depositRequests}
            withdrawRequests={withdrawRequests}
            subTab={walletSubTab}
            onChangeSubTab={setWalletSubTab}
            onDeposit={onDeposit}
            onWithdraw={onWithdraw}
          />
        )}

        {/* ===================== TEAM / REFERRALS TAB ===================== */}
        {activeTab === 'team' && (
          <TeamSection
            user={user}
            teamSummary={teamSummary}
            onRefreshTeam={onRefreshTeam}
            onOpenWhatsAppChannel={onOpenWhatsAppChannel}
          />
        )}

        {/* ===================== ACCOUNT TAB ===================== */}
        {activeTab === 'account' && (
          <AccountSection
            user={user}
            farm={farm}
            savedAccounts={savedAccounts}
            onGoWallet={openWallet}
            onGoTeam={() => selectTab('team')}
            onOpenWhatsAppChannel={onOpenWhatsAppChannel}
            onRemoveSavedAccount={onRemoveSavedAccount}
            onBackHome={onBackHome}
            onLogout={onLogout}
          />
        )}
      </div>

      {/* SLIDE-OUT HAMBURGER MENU DRAWER */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[65] bg-[#162d29]/60 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="Rich Poultry Farm menu"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-[290px] max-w-[82vw] h-full bg-[#fff8e6] border-r-4 border-[#f2c33d] p-4 flex flex-col justify-between overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e5c286]">
                <BrandMark compact showEggCrest={false} onClick={() => selectTab('overview')} />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-full surface-teal text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="farm-card-teal rounded-2xl p-3 text-white">
                <p className="text-[11px] text-[#c2f2ed]">Logged in as</p>
                <p className="font-display font-black text-base truncate">{user.username}</p>
                <p className="text-[11px] text-[#ffe078] tabular-nums mt-0.5">
                  Eggs: {farm.eggBasket} · Withdrawable: Rs. {farm.withdrawableCoins || 0}
                </p>
              </div>

              <nav className="space-y-1">
                {[
                  { label: 'Home Dashboard', icon: Home, onClick: () => selectTab('overview') },
                  { label: 'Buy Hen (EasyPaisa)', icon: ShoppingCart, onClick: () => selectTab('buy') },
                  { label: 'My Farm', icon: FarmBarnIcon, onClick: () => selectTab('farm') },
                  { label: 'Sell Eggs Market', icon: EggCrestIcon, onClick: () => selectTab('sell') },
                  { label: 'Withdraw Earnings', icon: Wallet, onClick: () => openWallet('withdraw') },
                  { label: 'Transaction History', icon: History, onClick: () => selectTab('history') },
                  { label: 'My Team & Referral', icon: Users, onClick: () => selectTab('team') },
                  { label: 'CEO Admin WhatsApp', icon: Award, onClick: () => { setDrawerOpen(false); setSupportModal('ceo'); } },
                  { label: 'Join WhatsApp Channel', icon: Megaphone, onClick: () => { setDrawerOpen(false); onOpenWhatsAppChannel(); } },
                  { label: 'Account Settings', icon: User, onClick: () => selectTab('account') },
                  ...(onOpenAdminPanel
                    ? [
                        {
                          label: isAdmin ? 'Admin Control Panel' : 'Owner Admin Login',
                          icon: ShieldCheck,
                          onClick: () => {
                            setDrawerOpen(false);
                            onOpenAdminPanel();
                          },
                        },
                      ]
                    : []),
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm font-display font-bold text-[#004f4a] hover:bg-[#ffefc9] cursor-pointer"
                    >
                      <Icon className="w-5 h-5 text-[#00746d] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onLogout();
              }}
              className="mt-4 w-full rounded-full surface-amber border-2 border-[#f2c33d] py-2.5 font-display font-extrabold text-sm text-[#4d2100] flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </aside>
        </div>
      )}

      {/* FLOATING 4-TAB GLOSSY BOTTOM NAVIGATION BAR (Matches ALL 12 Screenshots) */}
      <nav
        className="fixed bottom-2 left-1/2 -translate-x-1/2 w-[calc(100%-14px)] max-w-[460px] sm:max-w-[560px] md:max-w-[660px] z-40 bottomnav-gloss-teal rounded-[26px] px-1.5 sm:px-3 py-1.5 grid grid-cols-4 items-center"
        aria-label="Primary navigation"
      >
        {(
          [
            { id: 'overview' as DashboardTab, label: 'Home', type: 'home' },
            { id: 'buy' as DashboardTab, label: 'Buy Hen', type: 'buy' },
            { id: 'farm' as DashboardTab, label: 'My Farm', type: 'farm' },
            { id: 'sell' as DashboardTab, label: 'Sell Eggs', type: 'sell' },
          ] as const
        ).map((tab, idx) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer py-0.5 ${
                idx > 0 ? 'border-l border-[#f2c33d]/65' : ''
              }`}
            >
              <span
                className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-transform ${
                  active
                    ? 'border-[#fff7a8] bg-gradient-to-b from-[#9ce800] to-[#3c9600] shadow-[0_0_12px_rgba(195,255,64,0.85)] scale-105'
                    : 'border-[#f2c33d] bg-gradient-to-b from-[#178a82] to-[#004c47]'
                }`}
              >
                {tab.type === 'home' && <Home className="w-5 h-5 text-white" strokeWidth={2.5} />}
                {tab.type === 'buy' && <ShoppingCart className="w-5 h-5 text-white" strokeWidth={2.5} />}
                {tab.type === 'farm' && <FarmBarnIcon className="w-6 h-6" />}
                {tab.type === 'sell' && <EggCrestIcon className="w-6 h-6" />}
              </span>
              <span
                className={`text-[10px] font-display font-extrabold px-2 py-0.5 rounded-full leading-none whitespace-nowrap mt-0.5 ${
                  active ? 'surface-lime text-[#0f3800]' : 'text-white'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* SUPPORT / CEO ADMIN / NOTIFICATIONS MODALS */}
      <SupportModals
        active={supportModal}
        henOrders={henOrders}
        withdrawRequests={withdrawRequests}
        onClose={() => setSupportModal(null)}
        onOpenChannel={onOpenWhatsAppChannel}
        onGoHistory={() => selectTab('history')}
      />
    </div>
  );
};
