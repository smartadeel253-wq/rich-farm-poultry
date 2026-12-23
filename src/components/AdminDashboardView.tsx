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
  Ban,
  PauseCircle,
  Trash2,
  UserCheck,
  RotateCcw,
  Mail,
  Eye,
  Download,
  X,
  Copy,
  Check,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  AppSettings,
  DEFAULT_APP_SETTINGS,
  DepositRequestRecord,
  FarmUserAccount,
  HEN_BREEDS,
  HenBreedId,
  HenOrderRecord,
  PaymentProofRecord,
  RefundRequestRecord,
  SITE_NAME,
  UserAccountStatus,
  WithdrawRequestRecord,
  createInitialFarmState,
  getTotalHens,
} from '../utils/farmLogic';
import {
  AdminSnapshot,
  adminAdjustUserFarm,
  adminRemoveUser,
  adminResolveDepositRequest,
  adminResolveHenOrder,
  adminResolveRefundRequest,
  adminResolveWithdrawRequest,
  adminSetUserAccountStatus,
  fetchAdminPaymentProof,
  loadAdminSnapshot,
  savePublicAppSettings,
} from '../lib/adminService';
import { BrandMark } from './BrandMark';
import { BankTransferLogo, PaymentBrandIcon } from './PaymentBrandIcons';

type AdminTab =
  | 'users'
  | 'orders'
  | 'withdrawals'
  | 'deposits'
  | 'refunds'
  | 'referrals'
  | 'activity'
  | 'settings';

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
  const [statusNoteByUid, setStatusNoteByUid] = useState<Record<string, string>>({});
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [proofModal, setProofModal] = useState<{
    open: boolean;
    loading: boolean;
    orderLabel: string;
    proof: PaymentProofRecord | null;
    error: string | null;
  }>({ open: false, loading: false, orderLabel: '', proof: null, error: null });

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
        pendingRefunds: 0,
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
      pendingRefunds: snapshot.refundRequests.filter((r) => r.status === 'Pending').length,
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
      const targetUser = snapshot.users.find((u) => u.uid === uid);
      const nextFarm = await adminAdjustUserFarm({
        uid,
        username: targetUser?.username,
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
      const result = await adminResolveHenOrder(order, currentFarm, action, snapshot.settings);
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nextFarms = { ...prev.farmsByUid, [order.ownerUid]: result.nextFarm };
        if (result.referrerUid && result.referrerNextFarm) {
          nextFarms[result.referrerUid] = result.referrerNextFarm;
        }
        return {
          ...prev,
          farmsByUid: nextFarms,
          henOrders: prev.henOrders.map((o) =>
            o.id === order.id ? { ...o, status: action === 'approve' ? 'Paid' : 'Cancelled' } : o,
          ),
        };
      });
      if (action === 'approve') {
        const refParts: string[] = [];
        if (result.referrerBonusEggs > 0) refParts.push(`L1 +${result.referrerBonusEggs} egg(s)`);
        if (result.masterBonusEggs > 0) refParts.push(`L2 +${result.masterBonusEggs} egg(s)`);
        const refMsg = refParts.length > 0 ? ` (${refParts.join(', ')})` : '';
        onToast(
          `Released ${order.totalQty} hen(s) & ${result.starterEggsCredited} starter egg(s) to ${order.username}${refMsg}.`,
        );
      } else {
        onToast(`Order cancelled for ${order.username}.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Order update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenProof = async (order: HenOrderRecord) => {
    const proofKey = order.proofId || order.id;
    setProofModal({
      open: true,
      loading: true,
      orderLabel: `${order.username} · Order #${order.id.slice(-6).toUpperCase()}`,
      proof: null,
      error: null,
    });
    try {
      const proof = await fetchAdminPaymentProof(proofKey);
      if (!proof || !proof.dataUrl) {
        setProofModal((prev) => ({
          ...prev,
          loading: false,
          error: 'No payment screenshot file was stored for this order.',
        }));
      } else {
        setProofModal((prev) => ({ ...prev, loading: false, proof }));
      }
    } catch (err) {
      setProofModal((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Could not fetch payment proof.',
      }));
    }
  };

  const handleRefundAction = async (refund: RefundRequestRecord, action: 'approve' | 'reject') => {
    if (!snapshot) return;
    setBusyId(refund.id);
    try {
      const currentFarm = snapshot.farmsByUid[refund.ownerUid] || createInitialFarmState();
      const nextFarm = await adminResolveRefundRequest(refund, currentFarm, action);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              farmsByUid: { ...prev.farmsByUid, [refund.ownerUid]: nextFarm },
              refundRequests: prev.refundRequests.map((r) =>
                r.id === refund.id
                  ? { ...r, status: action === 'approve' ? 'Approved' : 'Rejected' }
                  : r,
              ),
            }
          : prev,
      );
      onToast(
        action === 'approve'
          ? `Refund approved — ${refund.eggsCount} egg(s) restored to ${refund.username}.`
          : `Refund request declined for ${refund.username}.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Refund update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSetUserStatus = async (user: FarmUserAccount, status: UserAccountStatus) => {
    const uid = user.uid;
    if (!uid) return;
    const note = (statusNoteByUid[uid] || '').trim();
    setBusyId(`st-${uid}`);
    try {
      await adminSetUserAccountStatus(uid, status, status === 'active' ? '' : note, user.username);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.uid === uid
                  ? { ...u, accountStatus: status, statusNote: status === 'active' ? '' : note }
                  : u,
              ),
            }
          : prev,
      );
      setStatusNoteByUid((prev) => ({ ...prev, [uid]: '' }));
      onToast(
        status === 'active'
          ? `${user.username} reactivated.`
          : `${user.username} marked ${status}.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update user status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemoveUser = async (user: FarmUserAccount) => {
    const uid = user.uid;
    if (!uid) return;
    setBusyId(`rm-${uid}`);
    try {
      await adminRemoveUser(user);
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nextFarms = { ...prev.farmsByUid };
        delete nextFarms[uid];
        return {
          ...prev,
          users: prev.users.filter((u) => u.uid !== uid),
          farmsByUid: nextFarms,
          teamEdges: prev.teamEdges.filter((e) => e.memberUid !== uid && e.referrerUid !== uid),
          henOrders: prev.henOrders.filter((o) => o.ownerUid !== uid),
          depositRequests: prev.depositRequests.filter((d) => d.ownerUid !== uid),
          withdrawRequests: prev.withdrawRequests.filter((w) => w.ownerUid !== uid),
          refundRequests: prev.refundRequests.filter((r) => r.ownerUid !== uid),
        };
      });
      setConfirmRemoveUid(null);
      if (selectedUid === uid) setSelectedUid(null);
      onToast(`Removed ${user.username}'s farm data from Firebase.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove user.', 'error');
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
          ? `Payout of Rs. ${wd.amountCoins} marked Paid.`
          : wd.eggsSold && wd.eggsSold > 0
            ? `Payout rejected — ${wd.eggsSold} egg(s) restored to ${wd.username}.`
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
                controls. Please switch to the authorized owner Google account.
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
    { id: 'refunds', label: 'Refunds', badge: kpis.pendingRefunds, icon: RotateCcw },
    { id: 'referrals', label: 'Referrals & Logins', icon: Share2 },
    { id: 'activity', label: 'Activity / Email Log', icon: Mail },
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
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                  user.accountStatus === 'blocked'
                                    ? 'bg-[#fee2e2] text-[#7f1d1d] border border-[#f87171]'
                                    : user.accountStatus === 'suspended'
                                      ? 'bg-[#fef3c7] text-[#78350f] border border-[#f59e0b]'
                                      : 'bg-[#dcfce7] text-[#14532d] border border-[#86efac]'
                                }`}
                              >
                                {user.accountStatus || 'active'}
                              </span>
                              <span className="text-[10px] font-bold bg-[#fff1cc] border border-[#e3b74c] text-[#5a2c08] px-2 py-0.5 rounded-full tabular-nums">
                                Logins: {user.loginCount || 1}
                              </span>
                            </div>
                          </div>

                          {user.statusNote && user.accountStatus && user.accountStatus !== 'active' && (
                            <p className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-2.5 py-1.5 text-[11px] font-semibold text-[#8f2410]">
                              Status Note: {user.statusNote}
                            </p>
                          )}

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
                              <strong>Ref Eggs:</strong> {farm.referralEggsEarned || 0}
                            </p>
                            <p className="sm:col-span-2">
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

                          {/* Account Access Controls: Suspend / Block / Activate / Remove */}
                          <div className="space-y-2 pt-0.5">
                            <div className="flex flex-wrap gap-1.5">
                              {user.accountStatus !== 'active' && (
                                <button
                                  type="button"
                                  disabled={!user.uid || busyId === `st-${user.uid}`}
                                  onClick={() => void handleSetUserStatus(user, 'active')}
                                  className="flex-1 min-w-[90px] rounded-full bg-[#dcfce7] border border-[#4ade80] py-1.5 px-2 text-[11px] font-display font-black text-[#14532d] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> Activate
                                </button>
                              )}
                              {user.accountStatus !== 'suspended' && (
                                <button
                                  type="button"
                                  disabled={!user.uid || busyId === `st-${user.uid}`}
                                  onClick={() => void handleSetUserStatus(user, 'suspended')}
                                  className="flex-1 min-w-[90px] rounded-full bg-[#fef3c7] border border-[#f59e0b] py-1.5 px-2 text-[11px] font-display font-black text-[#78350f] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <PauseCircle className="w-3.5 h-3.5" /> Suspend
                                </button>
                              )}
                              {user.accountStatus !== 'blocked' && (
                                <button
                                  type="button"
                                  disabled={!user.uid || busyId === `st-${user.uid}`}
                                  onClick={() => void handleSetUserStatus(user, 'blocked')}
                                  className="flex-1 min-w-[90px] rounded-full bg-[#fee2e2] border border-[#f87171] py-1.5 px-2 text-[11px] font-display font-black text-[#7f1d1d] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Ban className="w-3.5 h-3.5" /> Block
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!user.uid || busyId === `rm-${user.uid}`}
                                onClick={() =>
                                  setConfirmRemoveUid(confirmRemoveUid === user.uid ? null : user.uid || null)
                                }
                                className="flex-1 min-w-[90px] rounded-full bg-[#fff5f5] border border-[#dc2626]/60 py-1.5 px-2 text-[11px] font-display font-black text-[#991b1b] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove
                              </button>
                            </div>

                            {confirmRemoveUid === user.uid && (
                              <div className="rounded-xl bg-[#fff0ec] border-2 border-[#dc2626] p-2.5 text-xs space-y-2">
                                <p className="font-bold text-[#7f1d1d]">
                                  Remove <strong>{user.username}</strong> and delete all their farm,
                                  order, referral, and payout records from Firebase?
                                </p>
                                <p className="text-[11px] text-[#8f2410]">
                                  This cannot be undone. (To prevent sign-in completely at the
                                  Google Auth level, delete the account inside Firebase Console Auth.)
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    disabled={busyId === `rm-${user.uid}`}
                                    onClick={() => void handleConfirmRemoveUser(user)}
                                    className="rounded-full bg-[#dc2626] text-white py-1.5 font-display font-black cursor-pointer disabled:opacity-60"
                                  >
                                    {busyId === `rm-${user.uid}` ? 'Removing...' : 'Confirm Remove'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveUid(null)}
                                    className="rounded-full bg-white border border-[#d8b36a] text-[#004f4a] py-1.5 font-display font-black cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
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
                                <label className="space-y-1 col-span-2">
                                  <span className="font-bold text-[#004f4a]">Suspend / Block Reason (optional)</span>
                                  <input
                                    type="text"
                                    maxLength={160}
                                    value={user.uid ? statusNoteByUid[user.uid] || '' : ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (user.uid) {
                                        setStatusNoteByUid((prev) => ({ ...prev, [user.uid!]: val }));
                                      }
                                    }}
                                    placeholder="Shown to the user if you click Suspend or Block"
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
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenProof(order)}
                            className="inline-flex items-center gap-1 rounded-full surface-teal border border-[#f2c33d] px-3 py-1.5 text-[11px] font-display font-extrabold text-white cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> View / Download Proof
                          </button>
                        </div>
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
                      const isBank =
                        wd.method === 'Bank Transfer' ||
                        Boolean(wd.bankHolderName || wd.bankName || wd.bankAccountNo);
                      const displayMethod =
                        wd.method === 'Easypaisa (Coming Soon)' ? 'Easypaisa' : wd.method;
                      const fullAccountNo =
                        (isBank ? wd.bankAccountNo : wd.accountNumber) ||
                        wd.accountNumber ||
                        wd.bankAccountNo ||
                        '';
                      const shownAccountNo = fullAccountNo || wd.accountMasked || '—';
                      const holderLabel = isBank ? 'Bank Holder Name' : 'Account Holder Name';
                      const numberLabel = isBank ? 'Bank Account Number' : 'Account / Mobile Number';
                      const memberInfo = snapshot.users.find((u) => u.uid === wd.ownerUid);
                      const copyKey = `wd-acc-${wd.id}`;

                      const handleCopyAccount = async () => {
                        if (!fullAccountNo) return;
                        try {
                          await navigator.clipboard.writeText(fullAccountNo);
                          setCopiedKey(copyKey);
                          window.setTimeout(() => setCopiedKey((cur) => (cur === copyKey ? null : cur)), 1800);
                          onToast(`Copied ${fullAccountNo}`);
                        } catch {
                          onToast('Could not copy automatically. Please select and copy.', 'error');
                        }
                      };

                      return (
                        <article key={wd.id} className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PaymentBrandIcon method={wd.method} className="w-10 h-10 shrink-0" />
                              <div className="min-w-0">
                                <h3 className="font-display font-black text-base text-[#004f4a] truncate">
                                  {wd.username} · Rs. {wd.amountCoins}
                                </h3>
                                <p className="text-xs text-[#6c4820]">
                                  {fmtDate(wd.timestampMs)}
                                  {memberInfo?.whatsapp ? ` · WA: ${memberInfo.whatsapp}` : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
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

                          <div className="rounded-xl bg-[#fff8e9] border border-[#e8cfa0] p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-[#4a2e10]">
                            <p className="min-w-0 break-words">
                              <span className="block font-bold text-[#004f4a]">Payment Method</span>
                              {displayMethod}
                            </p>
                            <p className="min-w-0 break-words">
                              <span className="block font-bold text-[#004f4a]">Store / Buyer</span>
                              {wd.storeName || '—'}
                            </p>
                            <p className="min-w-0 break-words">
                              <span className="block font-bold text-[#004f4a]">Eggs Sold & Rate</span>
                              {wd.eggsSold && wd.eggsSold > 0
                                ? `${wd.eggsSold} egg(s)${wd.unitPrice ? ` × Rs. ${wd.unitPrice}` : ''} = Rs. ${wd.amountCoins}`
                                : `Rs. ${wd.amountCoins} (Legacy request)`}
                            </p>
                            <p className="min-w-0 break-words">
                              <span className="block font-bold text-[#004f4a]">{holderLabel}</span>
                              {wd.bankHolderName || wd.accountHolder || '—'}
                            </p>
                            {isBank && (
                              <p className="min-w-0 break-words sm:col-span-2">
                                <span className="block font-bold text-[#004f4a]">Bank Name</span>
                                {wd.bankName || '—'}
                              </p>
                            )}
                            <div className="min-w-0 sm:col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-[#ebd3a6]">
                              <p className="min-w-0 break-all tabular-nums">
                                <span className="block font-bold text-[#004f4a]">{numberLabel}</span>
                                <span className="text-xs font-extrabold text-[#143d39]">
                                  {shownAccountNo}
                                </span>
                                {!fullAccountNo && (
                                  <span className="block text-[10px] text-[#8a5500]">
                                    Older request — only masked digits were saved.
                                  </span>
                                )}
                              </p>
                              {fullAccountNo && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyAccount()}
                                  className="rounded-full surface-teal border border-[#f2c33d] px-3 py-1.5 text-[11px] font-bold text-white flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  {copiedKey === copyKey ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" /> Copy
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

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
                                <XCircle className="w-4 h-4" />{' '}
                                {wd.eggsSold && wd.eggsSold > 0 ? 'Reject & Restore Eggs' : 'Reject & Refund'}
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

            {/* REFUNDS TAB */}
            {tab === 'refunds' && (
              <section className="space-y-3">
                {!snapshot || snapshot.refundRequests.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No egg-sale refund requests yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {snapshot.refundRequests.map((ref) => (
                      <article key={ref.id} className="gold-frame-soft rounded-[22px] p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display font-black text-base text-[#004f4a]">
                              {ref.username} · {ref.eggsCount} egg(s)
                            </h3>
                            <p className="text-xs text-[#6c4820]">{fmtDate(ref.timestampMs)}</p>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                              ref.status === 'Approved'
                                ? 'bg-[#dcfce7] text-[#14532d]'
                                : ref.status === 'Rejected'
                                  ? 'bg-[#fee2e2] text-[#7f1d1d]'
                                  : 'bg-[#fef3c7] text-[#78350f]'
                            }`}
                          >
                            {ref.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4a2e10]">
                          <strong>Transaction:</strong> {ref.txTitle} · <strong>Amount:</strong> Rs. {ref.amountCoins}
                        </p>
                        <p className="text-xs text-[#6c4820]">
                          <strong>Reason:</strong> {ref.reason || '—'}
                        </p>
                        {ref.status === 'Pending' && (
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busyId === ref.id}
                              onClick={() => void handleRefundAction(ref, 'approve')}
                              className="rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Approve &amp; Restore Eggs
                            </button>
                            <button
                              type="button"
                              disabled={busyId === ref.id}
                              onClick={() => void handleRefundAction(ref, 'reject')}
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

            {/* ACTIVITY & OWNER GMAIL LOG TAB */}
            {tab === 'activity' && (
              <section className="space-y-3">
                <div className="rounded-2xl bg-[#e9fbf0] border-2 border-[#39b54a] p-3.5 text-xs text-[#14532d] space-y-1">
                  <p className="font-display font-black text-sm flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-[#249c3d]" />
                    Owner Gmail Alerts → {ADMIN_EMAIL}
                  </p>
                  <p>
                    Every signup, login, hen order, deposit, withdrawal, egg sale, refund, and admin
                    action is logged here and emailed via <code>POST /api/notify-admin</code>. To
                    enable live Gmail delivery, add <code>SMTP_HOST</code>, <code>SMTP_PORT</code>,{' '}
                    <code>SMTP_USER</code>, and Gmail App Password <code>SMTP_PASS</code> (or{' '}
                    <code>RESEND_API_KEY</code>) in AI Studio Secrets.
                  </p>
                </div>

                {!snapshot || snapshot.activityLogs.length === 0 ? (
                  <div className="gold-frame-soft rounded-2xl p-8 text-center text-sm text-[#6c4820]">
                    No activity logs recorded yet.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {snapshot.activityLogs.map((log) => (
                      <li
                        key={log.id}
                        className="gold-frame-soft rounded-2xl p-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display font-black text-[#004f4a]">
                              {log.activityType}
                            </span>
                            <span className="rounded-full bg-[#fff1cc] border border-[#e3b74c] px-2 py-0.5 text-[10px] font-bold text-[#5a2c08] uppercase">
                              {log.actor}
                            </span>
                          </div>
                          <p className="text-[#4a2e10]">
                            <strong>User:</strong> {log.username}
                            {log.amountOrQty ? ` · ${log.amountOrQty}` : ''}
                            {log.reference ? ` · Ref: ${log.reference}` : ''}
                          </p>
                          <p className="text-[#6c4820]">{log.summary}</p>
                        </div>
                        <div className="text-left sm:text-right shrink-0 space-y-1">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.emailStatus === 'sent'
                                ? 'bg-[#dcfce7] text-[#14532d]'
                                : log.emailStatus === 'failed'
                                  ? 'bg-[#fee2e2] text-[#7f1d1d]'
                                  : 'bg-[#fef3c7] text-[#78350f]'
                            }`}
                          >
                            email: {log.emailStatus}
                          </span>
                          <p className="text-[10px] text-[#7a5832]">{fmtDate(log.timestampMs)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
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
                      max="1000000"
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

                <div className="rounded-2xl bg-[#fff8e9] border border-[#e5c27b] p-3.5 space-y-2.5">
                  <h3 className="font-display font-black text-xs text-[#004f4a] flex items-center gap-2">
                    <BankTransferLogo className="w-7 h-7" />
                    Bank Information (Displayed on Buy Hen Step 3 when Account Number is provided)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-[#004f4a]">Bank Holder Name</span>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="e.g., Muhammad Ali"
                        value={settingsDraft.bankHolderName || ''}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, bankHolderName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#004f4a]">Bank Name</span>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="e.g., Habib Bank Limited"
                        value={settingsDraft.bankName || ''}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, bankName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#004f4a]">Bank Account Number</span>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="e.g., IBAN or Account Number"
                        value={settingsDraft.bankAccountNo || ''}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, bankAccountNo: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#d8b36a] bg-white px-3 py-2 font-semibold text-[#004f4a]"
                      />
                    </label>
                  </div>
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

      {/* PAYMENT PROOF PREVIEW & DOWNLOAD MODAL */}
      {proofModal.open && (
        <div
          className="fixed inset-0 z-[90] bg-[#162d29]/75 backdrop-blur-xs flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot preview"
          onClick={() => setProofModal((prev) => ({ ...prev, open: false }))}
        >
          <div
            className="w-full max-w-[520px] max-h-[90vh] rounded-[26px] border-2 border-[#f2c33d] bg-[#fff8e6] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="topbar-gloss-teal px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <h2 className="font-display font-black text-base text-white truncate">
                {proofModal.orderLabel}
              </h2>
              <button
                type="button"
                onClick={() => setProofModal((prev) => ({ ...prev, open: false }))}
                aria-label="Close proof preview"
                className="w-8 h-8 rounded-full bg-[#004440] border border-[#f2c33d] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3 text-center">
              {proofModal.loading && (
                <div className="py-10 space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#00746d] mx-auto" />
                  <p className="text-xs font-bold text-[#004f4a]">Loading payment screenshot...</p>
                </div>
              )}
              {!proofModal.loading && proofModal.error && (
                <p className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3 py-4 text-xs font-semibold text-[#8f2410]">
                  {proofModal.error}
                </p>
              )}
              {!proofModal.loading && proofModal.proof && (
                <>
                  <img
                    src={proofModal.proof.dataUrl}
                    alt={proofModal.proof.fileName}
                    className="w-full max-h-[60vh] object-contain rounded-xl border border-[#e3b74c] bg-white mx-auto"
                  />
                  <p className="text-[11px] text-[#6c4820]">{proofModal.proof.fileName}</p>
                  <a
                    href={proofModal.proof.dataUrl}
                    download={proofModal.proof.fileName || 'payment-proof.jpg'}
                    className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#0f3800] flex items-center justify-center gap-2 no-underline"
                  >
                    <Download className="w-4 h-4" />
                    Download Screenshot
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
