import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  ShoppingCart,
  Wallet,
  Banknote,
  Share2,
  Settings,
  RefreshCw,
  ArrowLeft,
  Search,
  CheckCircle2,
  XCircle,
  LogOut,
  Loader2,
  MessageCircle,
  Plus,
  Minus,
  Egg,
  Bird,
  Clock,
  LogIn,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  AppSettings,
  DEFAULT_APP_SETTINGS,
  DepositRequestRecord,
  HEN_BREEDS,
  HenBreedId,
  HenOrderRecord,
  SITE_NAME,
  WithdrawRequestRecord,
  createInitialFarmState,
  getTotalHens,
} from '../utils/farmLogic';
import {
  AdminSnapshot,
  adminAdjustUserFarm,
  adminResolveDepositRequest,
  adminResolveHenOrder,
  adminResolveWithdrawRequest,
  loadAdminSnapshot,
  savePublicAppSettings,
} from '../lib/adminService';
import { BrandMark } from './BrandMark';

type AdminTab = 'users' | 'orders' | 'withdrawals' | 'deposits' | 'referrals' | 'settings';

interface AdminDashboardViewProps {
  firebaseEmail: string | null;
  isVerifiedAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  onAdminGoogleSignIn: () => Promise<void>;
  onLogout: () => void;
  onBackApp: () => void;
  onSettingsSaved: (next: AppSettings) => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

function fmtDate(ms?: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function toWaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /x/i.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  firebaseEmail,
  isVerifiedAdmin,
  authBusy,
  authError,
  onAdminGoogleSignIn,
  onLogout,
  onBackApp,
  onSettingsSaved,
  onToast,
}) => {
  const [tab, setTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);

  // Per-user release/adjust panel state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [adjBreed, setAdjBreed] = useState<HenBreedId>('classic-white');
  const [adjHens, setAdjHens] = useState('1');
  const [adjEggs, setAdjEggs] = useState('0');
  const [adjCoins, setAdjCoins] = useState('0');
  const [adjWithdrawable, setAdjWithdrawable] = useState('0');
  const [adjNote, setAdjNote] = useState('');

  // Editable live settings state
  const [settingsDraft, setSettingsDraft] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });

  const refresh = useCallback(async () => {
    if (!isVerifiedAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await loadAdminSnapshot();
      setSnapshot(data);
      setSettingsDraft(data.settings);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load Firebase admin data.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [isVerifiedAdmin]);

  useEffect(() => {
    if (isVerifiedAdmin) {
      void refresh();
    }
  }, [isVerifiedAdmin, refresh]);

  const userRows = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return snapshot.users
      .map((u) => {
        const uid = u.uid || '';
        const farm = snapshot.farmsByUid[uid] || createInitialFarmState();
        const totalHens = getTotalHens(farm);
        const edges = snapshot.teamEdges.filter((e) => e.referrerUid === uid);
        const l1 = edges.filter((e) => e.level === 1).length;
        const l2 = edges.filter((e) => e.level === 2).length;
        const l3 = edges.filter((e) => e.level === 3).length;
        const referrer = u.referredByUid
          ? snapshot.users.find((x) => x.uid === u.referredByUid)
          : undefined;
        return { user: u, farm, totalHens, l1, l2, l3, referrer };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.user.username.toLowerCase().includes(q) ||
          (row.user.email || '').toLowerCase().includes(q) ||
          row.user.whatsapp.toLowerCase().includes(q) ||
          row.user.referralCode.toLowerCase().includes(q) ||
          (row.user.referredByCode || '').toLowerCase().includes(q)
        );
      });
  }, [snapshot, search]);

  const kpis = useMemo(() => {
    if (!snapshot) {
      return {
        users: 0,
        hens: 0,
        eggs: 0,
        pendingOrders: 0,
        pendingWithdrawals: 0,
        pendingDeposits: 0,
      };
    }
    let hens = 0;
    let eggs = 0;
    for (const farm of Object.values(snapshot.farmsByUid)) {
      hens += getTotalHens(farm);
      eggs += farm.eggBasket || 0;
    }
    return {
      users: snapshot.users.length,
      hens,
      eggs,
      pendingOrders: snapshot.henOrders.filter((o) => o.status === 'Pending Easypaisa Verification')
        .length,
      pendingWithdrawals: snapshot.withdrawRequests.filter(
        (w) => w.status === 'Pending Withdrawal' || w.status === 'Pending Review',
      ).length,
      pendingDeposits: snapshot.depositRequests.filter((d) => d.status === 'Pending Integration')
        .length,
    };
  }, [snapshot]);

  const handleApplyAdjust = async (uid: string, mode: 'add' | 'subtract') => {
    if (!snapshot) return;
    const sign = mode === 'add' ? 1 : -1;
    const henDelta = sign * Math.max(0, Math.floor(Number(adjHens) || 0));
    const eggDelta = sign * Math.max(0, Math.floor(Number(adjEggs) || 0));
    const coinsDelta = sign * Math.max(0, Math.round(Number(adjCoins) || 0));
    const withdrawableDelta = sign * Math.max(0, Math.round(Number(adjWithdrawable) || 0));
    if (henDelta === 0 && eggDelta === 0 && coinsDelta === 0 && withdrawableDelta === 0) {
      onToast('Enter at least one hen, egg, or amount value.', 'error');
      return;
    }

    setBusyId(`adj-${uid}`);
    try {
      const currentFarm = snapshot.farmsByUid[uid] || createInitialFarmState();
      const nextFarm = await adminAdjustUserFarm({
        uid,
        currentFarm,
        breedId: adjBreed,
        henDelta,
        eggDelta,
        coinsDelta,
        withdrawableDelta,
        note: adjNote,
      });
      setSnapshot((prev) =>
        prev ? { ...prev, farmsByUid: { ...prev.farmsByUid, [uid]: nextFarm } } : prev,
      );
      setAdjNote('');
      onToast('User farm updated & logged in Firebase.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update user farm.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderAction = async (order: HenOrderRecord, action: 'approve' | 'cancel') => {
    if (!snapshot) return;
    setBusyId(order.id);
    try {
      const currentFarm = snapshot.farmsByUid[order.ownerUid] || createInitialFarmState();
      const nextFarm = await adminResolveHenOrder(order, currentFarm, action);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              farmsByUid: { ...prev.farmsByUid, [order.ownerUid]: nextFarm },
              henOrders: prev.henOrders.map((o) =>
                o.id === order.id ? { ...o, status: action === 'approve' ? 'Paid' : 'Cancelled' } : o,
              ),
            }
          : prev,
      );
      onToast(
        action === 'approve'
          ? `Approved & released ${order.totalQty} hen(s) to ${order.username}.`
          : `Order cancelled for ${order.username}.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Order update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawAction = async (wd: WithdrawRequestRecord, action: 'approve' | 'reject') => {
    if (!snapshot) return;
    setBusyId(wd.id);
    try {
      const currentFarm = snapshot.farmsByUid[wd.ownerUid] || createInitialFarmState();
      const nextFarm = await adminResolveWithdrawRequest(wd, currentFarm, action);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              farmsByUid: { ...prev.farmsByUid, [wd.ownerUid]: nextFarm },
              withdrawRequests: prev.withdrawRequests.map((w) =>
                w.id === wd.id ? { ...w, status: action === 'approve' ? 'Approved' : 'Rejected' } : w,
              ),
            }
          : prev,
      );
      onToast(
        action === 'approve'
          ? `Withdrawal Rs. ${wd.amountCoins} marked Approved.`
          : `Withdrawal Rs. ${wd.amountCoins} rejected & refunded.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Withdrawal update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDepositAction = async (dep: DepositRequestRecord, action: 'approve' | 'reject') => {
    if (!snapshot) return;
    setBusyId(dep.id);
    try {
      const currentFarm = snapshot.farmsByUid[dep.ownerUid] || createInitialFarmState();
      const nextFarm = await adminResolveDepositRequest(dep, currentFarm, action);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              farmsByUid: { ...prev.farmsByUid, [dep.ownerUid]: nextFarm },
              depositRequests: prev.depositRequests.map((d) =>
                d.id === dep.id ? { ...d, status: action === 'approve' ? 'Approved' : 'Rejected' } : d,
              ),
            }
          : prev,
      );
      onToast(
        action === 'approve'
          ? `Deposit Rs. ${dep.amountCoins} approved & credited.`
          : `Deposit rejected.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Deposit update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('settings');
    try {
      await savePublicAppSettings(settingsDraft);
      onSettingsSaved(settingsDraft);
      setSnapshot((prev) => (prev ? { ...prev, settings: settingsDraft } : prev));
      onToast('Live platform settings saved to Firebase.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Dedicated Client/Admin Login Gate
  if (!isVerifiedAdmin) {
    return (
      <div className="farm-page-bg min-h-screen flex flex-col justify-between">
        <main className="w-full max-w-[460px] mx-auto px-4 py-10 space-y-5">
          <div className="flex justify-center">
            <BrandMark compact showEggCrest={false} onClick={onBackApp} />
          </div>

          <section className="gold-frame-soft rounded-[28px] p-6 space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-teal border-2 border-[#f2c33d] flex items-center justify-center text-[#ffe078]">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div>
              <h1 className="font-display font-black text-2xl text-[#004f4a]">
                Admin Control Login
              </h1>
              <p className="text-xs text-[#6c4820] mt-1 leading-relaxed">
                Sign in with the verified {SITE_NAME} owner Google account to manage users,
                referrals, logins, hen orders, egg releases, deposits, withdrawals, and live site
                settings in Firebase.
              </p>
            </div>

            {firebaseEmail && (
              <div className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3.5 py-2.5 text-xs text-[#8f2410] font-semibold">
                Signed in as <strong>{firebaseEmail}</strong>, which is not authorized for admin
                controls. Switch to <strong>{ADMIN_EMAIL}</strong>.
              </div>
            )}

            {authError && (
              <div className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3.5 py-2.5 text-xs text-[#8f2410] font-semibold">
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={() => void onAdminGoogleSignIn()}
              className="pill-btn-gold w-full cursor-pointer disabled:opacity-70"
            >
              <span className="w-full rounded-full surface-green flex items-center justify-center gap-2.5 py-3.5 px-5 text-white min-h-[54px] font-display font-extrabold text-base">
                {authBusy ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <LogIn className="w-5 h-5" />
                )}
                {authBusy ? 'Connecting...' : 'Sign In as Admin (Google)'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={onBackApp}
                className="text-xs font-extrabold text-[#006962] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Site
              </button>
              {firebaseEmail && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="text-xs font-extrabold text-[#8f2410] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; badge?: number; icon: React.FC<{ className?: string }> }[] = [
    { id: 'users', label: 'Users & Flocks', badge: kpis.users, icon: Users },
    { id: 'orders', label: 'Hen Orders', badge: kpis.pendingOrders, icon: ShoppingCart },
    { id: 'withdrawals', label: 'Withdrawals', badge: kpis.pendingWithdrawals, icon: Wallet },
    { id: 'deposits', label: 'Deposits', badge: kpis.pendingDeposits, icon: Banknote },
    { id: 'referrals', label: 'Referrals & Logins', icon: Share2 },
    { id: 'settings', label: 'Live Controls', icon: Settings },
  ];

  return (
    <div className="farm-page-bg min-h-screen pb-10 overflow-x-clip">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 topbar-gloss-teal px-3 sm:px-6 py-2.5">
        <div className="max-w-[1180px] mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackApp}
              className="w-9 h-9 rounded-xl bg-[#004440] border-2 border-[#f2c33d] text-[#ffe176] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Back to Farm Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-1.5 truncate">
                <ShieldCheck className="w-4 h-4 text-[#ffe078] shrink-0" />
                {SITE_NAME} Admin
              </h1>
              <p className="text-[10px] sm:text-xs text-[#c2f2ed] truncate">{firebaseEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void refresh()}
              className="rounded-full surface-lime border border-[#f2c33d] px-3 py-1.5 text-xs font-display font-black text-[#0f3800] flex items-center gap-1 cursor-pointer disabled:opacity-70"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full surface-amber border border-[#f2c33d] px-3 py-1.5 text-xs font-display font-black text-[#4d2100] flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1180px] mx-auto px-3 sm:px-6 pt-4 space-y-4">
        {errorMsg && (
          <div className="rounded-2xl bg-[#fff0ec] border-2 border-[#e0705a] px-4 py-3 text-xs font-bold text-[#8f2410]">
            {errorMsg}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'Total Users', value: kpis.users, tone: 'surface-teal text-white' },
            { label: 'Active Hens', value: kpis.hens, tone: 'surface-amber text-[#4d2100]' },
            { label: 'Eggs in Baskets', value: kpis.eggs, tone: 'surface-green text-white' },
            { label: 'Pending Orders', value: kpis.pendingOrders, tone: 'farm-card-cream text-[#004f4a]' },
            { label: 'Pending Payouts', value: kpis.pendingWithdrawals, tone: 'farm-card-cream text-[#8a4500]' },
            { label: 'Pending Deposits', value: kpis.pendingDeposits, tone: 'farm-card-cream text-[#004f4a]' },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl p-3 border-2 border-[#f2c33d] shadow-sm ${k.tone}`}>
              <p className="text-[11px] font-bold opacity-90">{k.label}</p>
              <p className="font-display font-black text-2xl tabular-nums mt-0.5">{k.value}</p>
            </div>
          ))}
        </section>

        {/* Tab Navigation */}
        <nav className="flex flex-wrap gap-2" aria-label="Admin control tabs">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full px-3.5 py-2 text-xs font-display font-extrabold flex items-center gap-1.5 border-2 cursor-pointer transition-colors ${
                  active
                    ? 'surface-teal border-[#f2c33d] text-white'
                    : 'bg-[#fff8e6] border-[#e2be73] text-[#004f4a] hover:bg-[#ffefc9]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active ? 'bg-[#ffe078] text-[#4d2100]' : 'bg-[#00746d] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {loading && !snapshot ? (
          <div className="gold-frame-soft rounded-[26px] p-10 text-center space-y-2">
            <Loader2 className="w-8 h-8 animate-spin text-[#00746d] mx-auto" />
            <p className="text-sm font-bold text-[#004f4a]">Loading live Firebase records...</p>
          </div>
        ) : (
          <>
            {/* USERS & FLOCKS TAB */}
            {tab === 'users' && (
              <section className="space-y-3">
                <div className="farm-input-well rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 max-w-md">
                  <Search className="w-4 h-4 text-[#007c74] shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search username, email, phone, referral..."
                    className="w-full bg-transparent text-sm font-semibold text-[#0a4642] placeholder:text-[#5b7a76] outline-none"
                  />
                </div>

                {userRows.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No users matched your search.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {userRows.map(({ user, farm, totalHens, l1, l2, l3, referrer }) => {
                      const waUrl = toWaUrl(user.whatsapp);
                      const isExpanded = selectedUid === user.uid;
                      return (
                        <article
                          key={user.uid}
                          className="gold-frame-soft rounded-[22px] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h2 className="font-display font-black text-base text-[#004f4a] truncate">
                                {user.username}
                              </h2>
                              <p className="text-xs text-[#6c4820] break-all">{user.email}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-xs font-bold text-[#004f4a] tabular-nums">
                                  {user.whatsapp}
                                </span>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-[#e6faf8] border border-[#00746d]/40 px-2 py-0.5 text-[10px] font-bold text-[#006962] no-underline"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </div>
                            <span className="text-[10px] font-bold bg-[#fff1cc] border border-[#e3b74c] text-[#5a2c08] px-2 py-1 rounded-full shrink-0 tabular-nums">
                              Logins: {user.loginCount || 1}
                            </span>
                          </div>

                          {/* Referral & Login Metadata */}
                          <div className="rounded-xl bg-[#fff8e9] border border-[#e8cfa0] px-3 py-2 text-[11px] text-[#5d3d1e] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <p>
                              <strong>Ref Code:</strong> {user.referralCode}
                            </p>
                            <p>
                              <strong>Referred By:</strong>{' '}
                              {referrer
                                ? `${referrer.username} (${user.referredByCode})`
                                : user.referredByCode || 'Direct'}
                            </p>
                            <p>
                              <strong>Team:</strong> L1: {l1} · L2: {l2} · L3: {l3}
                            </p>
                            <p>
                              <strong>Last Login:</strong> {fmtDate(user.lastLoginAt || user.createdAt)}
                            </p>
                          </div>

                          {/* Farm Totals */}
                          <div className="grid grid-cols-4 gap-2 text-center">
                            <div className="rounded-xl bg-[#fff3d6] border border-[#e5c27b] py-1.5 px-1">
                              <p className="text-[10px] text-[#6c4820] font-bold">Hens</p>
                              <p className="font-display font-black text-base text-[#004f4a] tabular-nums">
                                {totalHens}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#fff3d6] border border-[#e5c27b] py-1.5 px-1">
                              <p className="text-[10px] text-[#6c4820] font-bold">Eggs</p>
                              <p className="font-display font-black text-base text-[#004f4a] tabular-nums">
                                {farm.eggBasket}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#fff3d6] border border-[#e5c27b] py-1.5 px-1">
                              <p className="text-[10px] text-[#6c4820] font-bold">Wallet</p>
                              <p className="font-display font-black text-sm text-[#004f4a] tabular-nums">
                                Rs. {farm.coins}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#fff3d6] border border-[#e5c27b] py-1.5 px-1">
                              <p className="text-[10px] text-[#6c4820] font-bold">Withdr.</p>
                              <p className="font-display font-black text-sm text-[#004f4a] tabular-nums">
                                Rs. {farm.withdrawableCoins || 0}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedUid(isExpanded ? null : user.uid || null)}
                            className="w-full rounded-full surface-teal border border-[#f2c33d] py-2 text-xs font-display font-extrabold text-white cursor-pointer"
                          >
                            {isExpanded ? 'Hide Release Controls' : 'Release / Adjust Hens, Eggs & Balance'}
                          </button>

                          {isExpanded && (
                            <div className="rounded-2xl bg-[#fffaf0] border-2 border-[#e2be73] p-3 space-y-2.5">
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <label className="space-y-1">
                                  <span className="font-bold text-[#004f4a]">Breed</span>
                                  <select
                                    value={adjBreed}
                                    onChange={(e) => setAdjBreed(e.target.value as HenBreedId)}
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  >
                                    {HEN_BREEDS.map((b) => (
                                      <option key={b.id} value={b.id}>
                                        {b.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="space-y-1">
                                  <span className="font-bold text-[#004f4a] flex items-center gap-1">
                                    <Bird className="w-3.5 h-3.5" /> Hens Qty
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={adjHens}
                                    onChange={(e) => setAdjHens(e.target.value)}
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-bold text-[#004f4a] flex items-center gap-1">
                                    <Egg className="w-3.5 h-3.5" /> Eggs Qty
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={adjEggs}
                                    onChange={(e) => setAdjEggs(e.target.value)}
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-bold text-[#004f4a]">Wallet Rs.</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={adjCoins}
                                    onChange={(e) => setAdjCoins(e.target.value)}
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  />
                                </label>
                                <label className="space-y-1 col-span-2">
                                  <span className="font-bold text-[#004f4a]">Withdrawable Rs.</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={adjWithdrawable}
                                    onChange={(e) => setAdjWithdrawable(e.target.value)}
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  />
                                </label>
                                <label className="space-y-1 col-span-2">
                                  <span className="font-bold text-[#004f4a]">Reason / Note (optional)</span>
                                  <input
                                    type="text"
                                    value={adjNote}
                                    onChange={(e) => setAdjNote(e.target.value)}
                                    placeholder="e.g., Referral bonus or EasyPaisa payment verified"
                                    className="w-full rounded-lg border border-[#d8b36a] bg-white px-2 py-1.5 font-semibold text-[#004f4a]"
                                  />
                                </label>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={!user.uid || busyId === `adj-${user.uid}`}
                                  onClick={() => user.uid && void handleApplyAdjust(user.uid, 'add')}
                                  className="rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Release / Add
                                </button>
                                <button
                                  type="button"
                                  disabled={!user.uid || busyId === `adj-${user.uid}`}
                                  onClick={() => user.uid && void handleApplyAdjust(user.uid, 'subtract')}
                                  className="rounded-full surface-amber border border-[#f2c33d] py-2 text-xs font-display font-black text-[#4d2100] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Minus className="w-3.5 h-3.5" /> Deduct
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* HEN ORDERS TAB */}
            {tab === 'orders' && (
              <section className="space-y-3">
                {!snapshot || snapshot.henOrders.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No hen purchase orders yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {snapshot.henOrders.map((order) => (
                      <article key={order.id} className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display font-black text-base text-[#004f4a]">
                              {order.username} · #{order.id.slice(-6).toUpperCase()}
                            </h3>
                            <p className="text-xs text-[#6c4820]">{fmtDate(order.timestampMs)}</p>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                              order.status === 'Paid'
                                ? 'bg-[#dcfce7] text-[#14532d]'
                                : order.status === 'Cancelled'
                                  ? 'bg-[#fee2e2] text-[#7f1d1d]'
                                  : 'bg-[#fef3c7] text-[#78350f]'
                            }`}
                          >
                            {order.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4a2e10]">
                          <strong>Items:</strong>{' '}
                          {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')} ({order.totalQty}{' '}
                          hens)
                        </p>
                        <p className="text-xs text-[#4a2e10]">
                          <strong>Amount:</strong> Rs. {order.totalAmount} · <strong>Trx:</strong>{' '}
                          {order.trxReference || '—'} · <strong>Receipt:</strong>{' '}
                          {order.mobileHint || '—'}
                        </p>
                        {order.status === 'Pending Easypaisa Verification' && (
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void handleOrderAction(order, 'approve')}
                              className="rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Approve & Release Hens
                            </button>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void handleOrderAction(order, 'cancel')}
                              className="rounded-full bg-[#fee2e2] border border-[#fca5a5] py-2 text-xs font-display font-black text-[#7f1d1d] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <XCircle className="w-4 h-4" /> Cancel
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* WITHDRAWALS TAB */}
            {tab === 'withdrawals' && (
              <section className="space-y-3">
                {!snapshot || snapshot.withdrawRequests.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No withdrawal requests yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {snapshot.withdrawRequests.map((wd) => {
                      const isPending =
                        wd.status === 'Pending Withdrawal' || wd.status === 'Pending Review';
                      return (
                        <article key={wd.id} className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display font-black text-base text-[#004f4a]">
                                {wd.username} · Rs. {wd.amountCoins}
                              </h3>
                              <p className="text-xs text-[#6c4820]">{fmtDate(wd.timestampMs)}</p>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                                wd.status === 'Approved'
                                  ? 'bg-[#dcfce7] text-[#14532d]'
                                  : wd.status === 'Rejected'
                                    ? 'bg-[#fee2e2] text-[#7f1d1d]'
                                    : 'bg-[#fef3c7] text-[#78350f]'
                              }`}
                            >
                              {wd.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#4a2e10]">
                            <strong>Method:</strong> {wd.method} · <strong>Holder:</strong>{' '}
                            {wd.accountHolder} ({wd.accountMasked})
                          </p>
                          {isPending && (
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                disabled={busyId === wd.id}
                                onClick={() => void handleWithdrawAction(wd, 'approve')}
                                className="rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-4 h-4" /> Mark Paid
                              </button>
                              <button
                                type="button"
                                disabled={busyId === wd.id}
                                onClick={() => void handleWithdrawAction(wd, 'reject')}
                                className="rounded-full bg-[#fee2e2] border border-[#fca5a5] py-2 text-xs font-display font-black text-[#7f1d1d] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <XCircle className="w-4 h-4" /> Reject & Refund
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* DEPOSITS TAB */}
            {tab === 'deposits' && (
              <section className="space-y-3">
                {!snapshot || snapshot.depositRequests.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No deposit requests yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {snapshot.depositRequests.map((dep) => (
                      <article key={dep.id} className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display font-black text-base text-[#004f4a]">
                              {dep.username} · Rs. {dep.amountCoins}
                            </h3>
                            <p className="text-xs text-[#6c4820]">{fmtDate(dep.timestampMs)}</p>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                              dep.status === 'Approved'
                                ? 'bg-[#dcfce7] text-[#14532d]'
                                : dep.status === 'Rejected'
                                  ? 'bg-[#fee2e2] text-[#7f1d1d]'
                                  : 'bg-[#fef3c7] text-[#78350f]'
                            }`}
                          >
                            {dep.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4a2e10]">
                          <strong>Method:</strong> {dep.method} · <strong>Trx:</strong>{' '}
                          {dep.trxReference || '—'}
                        </p>
                        {dep.note && <p className="text-xs text-[#6c4820]">{dep.note}</p>}
                        {dep.status === 'Pending Integration' && (
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busyId === dep.id}
                              onClick={() => void handleDepositAction(dep, 'approve')}
                              className="rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Approve & Credit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === dep.id}
                              onClick={() => void handleDepositAction(dep, 'reject')}
                              className="rounded-full bg-[#fee2e2] border border-[#fca5a5] py-2 text-xs font-display font-black text-[#7f1d1d] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <XCircle className="w-4 h-4" /> Reject
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* REFERRALS & LOGINS TAB */}
            {tab === 'referrals' && snapshot && (
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                  <h2 className="font-display font-black text-base text-[#004f4a] flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-[#00746d]" />
                    Referral Network ({snapshot.teamEdges.length})
                  </h2>
                  {snapshot.teamEdges.length === 0 ? (
                    <p className="text-xs text-[#6c4820] py-4 text-center">No referral edges recorded yet.</p>
                  ) : (
                    <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                      {snapshot.teamEdges.map((edge) => {
                        const refUser = snapshot.users.find((u) => u.uid === edge.referrerUid);
                        return (
                          <li
                            key={edge.id}
                            className="rounded-xl bg-[#fff8e9] border border-[#e8cfa0] px-3 py-2 text-xs flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#004f4a] truncate">
                                {edge.memberUsername} → {refUser?.username || edge.referrerUid.slice(0, 8)}
                              </p>
                              <p className="text-[11px] text-[#6c4820]">
                                Code: {edge.referralCode} · {fmtDate(edge.createdAtMs)}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded-full surface-teal text-white text-[10px] font-bold shrink-0">
                              L{edge.level}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                  <h2 className="font-display font-black text-base text-[#004f4a] flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#00746d]" />
                    Recent Member Logins ({snapshot.users.length})
                  </h2>
                  <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {snapshot.users.map((u) => (
                      <li
                        key={u.uid}
                        className="rounded-xl bg-[#fff8e9] border border-[#e8cfa0] px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#004f4a] truncate">{u.username}</p>
                          <p className="text-[11px] text-[#6c4820] truncate">{u.email}</p>
                          <p className="text-[11px] text-[#6c4820]">{fmtDate(u.lastLoginAt || u.createdAt)}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#fff1cc] border border-[#e3b74c] text-[#5a2c08] text-[10px] font-bold shrink-0 tabular-nums">
                          {u.loginCount || 1} login(s)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* LIVE PLATFORM CONTROLS TAB */}
            {tab === 'settings' && (
              <form
                onSubmit={handleSaveSettings}
                className="gold-frame-soft rounded-[24px] p-5 max-w-xl space-y-3.5"
              >
                <h2 className="font-display font-black text-lg text-[#004f4a] flex items-center gap-2">
                  <Settings className="w-5 h-5 text-[#00746d]" />
                  Live Firebase Platform Controls
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">Hen Price (Rs.)</span>
                    <input
                      type="number"
                      min="50"
                      max="100000"
                      value={settingsDraft.henPriceRs}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, henPriceRs: Number(e.target.value) || 50 }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">Daily Eggs / Hen</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={settingsDraft.dailyEggsPerHen}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({
                          ...s,
                          dailyEggsPerHen: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">Refer Egg Bonus</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={settingsDraft.referEggsBonus}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({
                          ...s,
                          referEggsBonus: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">EasyPaisa Account Name</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={settingsDraft.easyPaisaAccountName}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, easyPaisaAccountName: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">EasyPaisa Account Number</span>
                    <input
                      type="text"
                      maxLength={30}
                      value={settingsDraft.easyPaisaAccountNumber}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, easyPaisaAccountNumber: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">CEO / Admin WhatsApp</span>
                    <input
                      type="text"
                      maxLength={25}
                      value={settingsDraft.ceoWhatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, ceoWhatsappNumber: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#004f4a]">WhatsApp Channel URL</span>
                    <input
                      type="url"
                      maxLength={200}
                      value={settingsDraft.whatsappChannelUrl}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, whatsappChannelUrl: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busyId === 'settings'}
                  className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-sm font-display font-black text-[#0f3800] cursor-pointer disabled:opacity-60"
                >
                  {busyId === 'settings' ? 'Saving to Firebase...' : 'Save Live Settings'}
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
};
