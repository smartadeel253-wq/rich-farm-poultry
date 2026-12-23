import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { WhatsAppChannelModal } from './components/WhatsAppChannelModal';
import { SupportModalType } from './components/SupportModals';
import { auth, adminAuth, googleProvider } from './lib/firebase';
import { fetchPublicAppSettings, recordUserLogin } from './lib/adminService';
import {
  claimBonusTask,
  completeUserOnboarding,
  ensureReferralLookupExists,
  fetchUserProfile,
  loadTeamSummary,
  persistFarmMutation,
  submitDepositRequest,
  submitHenOrderEasypaisa,
  submitMarketEggSale,
  submitRefundRequest,
  subscribeBonusTaskClaims,
  subscribeDepositRequests,
  subscribeFarmState,
  subscribeHenOrders,
  subscribeRefundRequests,
  subscribeTransactions,
  subscribeWithdrawRequests,
  updateUserProfileInfo,
} from './lib/farmService';
import {
  ADMIN_EMAIL,
  AppSettings,
  BONUS_TASKS,
  BankTransferDetails,
  BonusTaskId,
  CONTACT_PLACEHOLDERS,
  CartItem,
  DEFAULT_APP_SETTINGS,
  DepositRequestRecord,
  FarmState,
  FarmUserAccount,
  HenOrderRecord,
  MAX_DEPOSIT_COINS,
  MIN_DEPOSIT_COINS,
  MarketPayoutMethod,
  PaymentMethod,
  RefundRequestRecord,
  SITE_NAME,
  SITE_URL,
  SavedDeviceAccount,
  TeamSummary,
  TransactionEntry,
  WithdrawRequestRecord,
  applyBonusTaskReward,
  collectEggs,
  computeBonusTaskProgress,
  createInitialFarmState,
  sellEggsAndWithdrawMarket,
  validateEmailOptional,
  validateFullName,
  validatePassword,
  validateProfileFullName,
  validateUsername,
  validateWhatsApp,
  whatsappToAuthEmail,
} from './utils/farmLogic';
import {
  clearPendingReferralCode,
  loadPendingReferralCode,
  loadSavedDeviceAccounts,
  removeSavedDeviceAccount,
  savePendingReferralCode,
  upsertSavedDeviceAccount,
} from './utils/storage';

type AppRoute = 'home' | 'login' | 'register' | 'dashboard' | 'admin';

const CANONICAL_PATH_MAP: Record<AppRoute, string> = {
  home: '/',
  login: '/user/login',
  register: '/user/register',
  dashboard: '/user/dashboard',
  admin: '/admin',
};

function routeFromPath(): AppRoute {
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  if (path.includes('register') || path.includes('signup')) return 'register';
  if (path.includes('dashboard')) return 'dashboard';
  if (path.includes('login') || path.includes('signin') || path === '/user' || path === '/user/') {
    return 'login';
  }
  return 'home';
}

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function updateCanonicalAndSeo(route: AppRoute) {
  const canonicalUrl = `${SITE_URL}${CANONICAL_PATH_MAP[route]}`;
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMetaTag(
    'meta[name="robots"]',
    'name',
    'robots',
    route === 'dashboard' || route === 'admin' ? 'noindex, nofollow' : 'index, follow',
  );
}

function referralFromQuery(): string | null {
  try {
    const ref = new URLSearchParams(window.location.search).get('ref');
    const clean = ref ? ref.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 24) : '';
    return clean.length >= 5 ? clean : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => routeFromPath());
  const [referralCodeParam, setReferralCodeParam] = useState<string | null>(() => {
    const fromUrl = referralFromQuery();
    if (fromUrl) {
      savePendingReferralCode(fromUrl);
      return fromUrl;
    }
    return loadPendingReferralCode();
  });
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminFirebaseUser, setAdminFirebaseUser] = useState<User | null>(null);
  const [activeUser, setActiveUser] = useState<FarmUserAccount | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  const [savedAccounts, setSavedAccounts] = useState<SavedDeviceAccount[]>(() =>
    loadSavedDeviceAccounts(),
  );
  const [farm, setFarm] = useState<FarmState>(() => createInitialFarmState());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [henOrders, setHenOrders] = useState<HenOrderRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequestRecord[]>([]);
  const [withdrawRequests, setWithdrawRequests] = useState<WithdrawRequestRecord[]>([]);
  const [refundRequests, setRefundRequests] = useState<RefundRequestRecord[]>([]);
  const [claimedBonusTaskIds, setClaimedBonusTaskIds] = useState<BonusTaskId[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamSummary>({
    level1: 0,
    level2: 0,
    level3: 0,
    totalBonusEggs: 0,
    members: [],
  });

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [waPopup, setWaPopup] = useState<{
    open: boolean;
    trigger: 'login' | 'signup' | 'manual';
  }>({ open: false, trigger: 'manual' });
  const [externalSupportModal, setExternalSupportModal] = useState<SupportModalType>(null);

  const justSignedInRef = useRef<'login' | 'signup' | null>(null);
  const registeringRef = useRef(false);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const titles: Record<AppRoute, string> = {
      home: `${SITE_NAME} — Welcome to the Farm`,
      login: `Login | ${SITE_NAME.toUpperCase()}`,
      register: `Register | ${SITE_NAME.toUpperCase()}`,
      dashboard: `My Farm | ${SITE_NAME.toUpperCase()}`,
      admin: `Admin Control | ${SITE_NAME.toUpperCase()}`,
    };
    document.title = titles[route];
    updateCanonicalAndSeo(route);

    // Normalize alias/trailing-slash paths client-side while preserving query params (e.g. ?ref=...).
    const canonicalPath = CANONICAL_PATH_MAP[route];
    if (window.location.pathname !== canonicalPath) {
      try {
        window.history.replaceState({}, '', `${canonicalPath}${window.location.search}${window.location.hash}`);
      } catch {
        // Ignore history replaceState restriction if any.
      }
    }
  }, [route]);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const nextPath = CANONICAL_PATH_MAP[next];
    const storedRef =
      (next === 'register' || next === 'login') ? loadPendingReferralCode() : null;
    const targetUrl = storedRef
      ? `${nextPath}?ref=${encodeURIComponent(storedRef)}`
      : nextPath;
    try {
      window.history.pushState({}, '', targetUrl);
    } catch {
      // Ignore history pushState restriction if any.
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(routeFromPath());
      const fromUrl = referralFromQuery();
      if (fromUrl) {
        savePendingReferralCode(fromUrl);
        setReferralCodeParam(fromUrl);
      } else {
        setReferralCodeParam(loadPendingReferralCode());
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshTeam = useCallback(async (uid: string) => {
    try {
      const summary = await loadTeamSummary(uid);
      setTeamSummary(summary);
    } catch {
      // Error surfaced by handleFirestoreError.
    }
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setActiveUser(null);
        setDepositRequests([]);
        setWithdrawRequests([]);
        setRefundRequests([]);
        setTeamSummary({ level1: 0, level2: 0, level3: 0, totalBonusEggs: 0, members: [] });
        setAuthReady(true);
        return;
      }

      if (registeringRef.current) {
        setAuthReady(true);
        return;
      }

      try {
        const profile = await fetchUserProfile(user.uid);
        if (profile) {
          setActiveUser(profile);
          upsertSavedDeviceAccount(profile.username, profile.usernameKey, Date.now(), {
            whatsapp: profile.whatsapp,
            email: profile.email,
          });
          setSavedAccounts(loadSavedDeviceAccounts());
          void ensureReferralLookupExists(profile);
          void refreshTeam(user.uid);
          if (justSignedInRef.current) {
            const trig = justSignedInRef.current;
            justSignedInRef.current = null;
            void recordUserLogin(user.uid, profile.username, profile.whatsapp);
            if (routeFromPath() !== 'admin') {
              navigate('dashboard');
              setWaPopup({ open: true, trigger: trig });
            }
            showToast(`Welcome back, ${profile.username}!`);
          }
        } else {
          setActiveUser(null);
        }
      } catch (err) {
        console.error(err);
        setAuthError('Could not load your farm profile. Please try signing in again.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [navigate, refreshTeam, showToast]);

  // Separate Admin Auth session so owner stays logged into both /admin and main website simultaneously
  useEffect(() => {
    const unsub = onAuthStateChanged(adminAuth, (user) => {
      setAdminFirebaseUser(user);
    });
    return unsub;
  }, []);

  // Load non-PII public platform settings once per session
  const [appSettings, setAppSettings] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  useEffect(() => {
    void fetchPublicAppSettings().then(setAppSettings);
  }, []);

  const isVerifiedAdmin = Boolean(
    adminFirebaseUser?.emailVerified &&
      adminFirebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  // Redirect unauthenticated dashboard visits
  useEffect(() => {
    if (!authReady) return;
    if (route === 'dashboard' && !activeUser) {
      navigate('login');
    }
  }, [authReady, route, activeUser, navigate]);

  // Live Firestore Listeners (only attached when auth is ready & profile exists)
  const activeUid = activeUser?.uid;
  useEffect(() => {
    if (!authReady || !activeUid) return;

    const unsubFarm = subscribeFarmState(
      activeUid,
      (nextFarm) => {
        setFarm((prev) => ({ ...nextFarm, transactions: prev.transactions, activity: prev.activity }));
      },
      () => {},
    );
    const unsubTx = subscribeTransactions(activeUid, (txs) => {
      setFarm((prev) => ({ ...prev, transactions: txs }));
    });
    const unsubOrders = subscribeHenOrders(activeUid, (items) => {
      setHenOrders(items);
    });
    const unsubDep = subscribeDepositRequests(activeUid, (items) => {
      setDepositRequests(items);
    });
    const unsubWd = subscribeWithdrawRequests(activeUid, (items) => {
      setWithdrawRequests(items);
    });
    const unsubRef = subscribeRefundRequests(activeUid, (items) => {
      setRefundRequests(items);
    });
    const unsubClaims = subscribeBonusTaskClaims(activeUid, (ids) => {
      setClaimedBonusTaskIds(ids);
    });

    return () => {
      unsubFarm();
      unsubTx();
      unsubOrders();
      unsubDep();
      unsubWd();
      unsubRef();
      unsubClaims();
    };
  }, [authReady, activeUid]);

  const mapAuthErrorMessage = (error: unknown, isSignup: boolean): string => {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'An account with this WhatsApp number already exists. Please login instead.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Invalid WhatsApp number or password. Please check and try again.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
      return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method.';
    }
    return isSignup
      ? 'Could not create your account right now. Please try again.'
      : 'Sign-in failed. Please check your WhatsApp number and password.';
  };

  const handleUserRegister = async (
    rawName: string,
    rawWhatsapp: string,
    rawPassword: string,
    rawReferralCode: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const nCheck = validateFullName(rawName);
    if (!nCheck.valid) return { ok: false, error: nCheck.error };

    const wCheck = validateWhatsApp(rawWhatsapp);
    if (!wCheck.valid) return { ok: false, error: wCheck.error };

    const pCheck = validatePassword(rawPassword);
    if (!pCheck.valid) return { ok: false, error: pCheck.error };

    setAuthBusy(true);
    setAuthError(null);
    registeringRef.current = true;
    try {
      const authEmail = whatsappToAuthEmail(wCheck.normalized);
      const cred = await createUserWithEmailAndPassword(auth, authEmail, rawPassword);
      try {
        await updateProfile(cred.user, { displayName: nCheck.normalized });
      } catch {
        // Non-blocking display name sync.
      }
      const profile = await completeUserOnboarding(
        cred.user,
        nCheck.normalized,
        wCheck.normalized,
        rawReferralCode || referralCodeParam,
      );
      setActiveUser(profile);
      clearPendingReferralCode();
      setReferralCodeParam(null);
      upsertSavedDeviceAccount(profile.username, profile.usernameKey, Date.now(), {
        whatsapp: profile.whatsapp,
        email: profile.email,
      });
      setSavedAccounts(loadSavedDeviceAccounts());
      void refreshTeam(cred.user.uid);
      navigate('dashboard');
      setWaPopup({ open: true, trigger: 'signup' });
      showToast(
        profile.referredByCode
          ? `Welcome ${profile.username}! Joined via referral ${profile.referredByCode}.`
          : `Welcome to ${SITE_NAME}, ${profile.username}!`,
      );
      return { ok: true };
    } catch (error) {
      console.error(error);
      const msg = mapAuthErrorMessage(error, true);
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      registeringRef.current = false;
      setAuthBusy(false);
    }
  };

  const handleUserLogin = async (
    rawWhatsapp: string,
    rawPassword: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const wCheck = validateWhatsApp(rawWhatsapp);
    if (!wCheck.valid) return { ok: false, error: wCheck.error };

    const pCheck = validatePassword(rawPassword);
    if (!pCheck.valid) return { ok: false, error: pCheck.error };

    setAuthBusy(true);
    setAuthError(null);
    justSignedInRef.current = 'login';
    try {
      const authEmail = whatsappToAuthEmail(wCheck.normalized);
      await signInWithEmailAndPassword(auth, authEmail, rawPassword);
      return { ok: true };
    } catch (error) {
      justSignedInRef.current = null;
      console.error(error);
      const msg = mapAuthErrorMessage(error, false);
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRemoveSavedAccount = (usernameKey: string) => {
    removeSavedDeviceAccount(usernameKey);
    setSavedAccounts(loadSavedDeviceAccounts());
    showToast('Saved account removed from this device.');
  };

  const handleUpdateProfileInfo = async (payload: {
    fullName: string;
    username: string;
    email: string;
    whatsapp: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const nameCheck = validateProfileFullName(payload.fullName);
    if (!nameCheck.valid) return { ok: false, error: nameCheck.error };

    const trimmedUsername = payload.username.trim().replace(/\s+/g, ' ');
    let finalUsername = activeUser.username;
    if (trimmedUsername !== activeUser.username.trim().replace(/\s+/g, ' ')) {
      const usernameCheck = validateUsername(payload.username);
      if (!usernameCheck.valid) return { ok: false, error: usernameCheck.error };
      finalUsername = usernameCheck.normalized;
    }

    const emailCheck = validateEmailOptional(payload.email);
    if (!emailCheck.valid) return { ok: false, error: emailCheck.error };

    const phoneCheck = validateWhatsApp(payload.whatsapp);
    if (!phoneCheck.valid) return { ok: false, error: phoneCheck.error };

    try {
      const updated = await updateUserProfileInfo(firebaseUser.uid, {
        fullName: nameCheck.normalized,
        username: finalUsername,
        email: emailCheck.normalized,
        whatsapp: phoneCheck.normalized,
      });
      try {
        await updateProfile(firebaseUser, { displayName: updated.fullName });
      } catch {
        // Non-blocking Auth displayName sync.
      }
      setActiveUser((prev) => (prev ? { ...prev, ...updated } : prev));
      upsertSavedDeviceAccount(updated.username, updated.usernameKey, Date.now(), {
        whatsapp: updated.whatsapp,
        email: updated.email,
      });
      setSavedAccounts(loadSavedDeviceAccounts());
      showToast('Profile information updated.');
      return { ok: true };
    } catch (err) {
      console.error(err);
      return { ok: false, error: 'Could not update profile right now. Please try again.' };
    }
  };

  const handleUpdatePassword = async (
    newPassword: string,
    confirmPassword: string,
    currentPassword?: string,
  ): Promise<{ ok: boolean; error?: string; requiresReauth?: boolean }> => {
    if (!firebaseUser || !auth.currentUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const pCheck = validatePassword(newPassword);
    if (!pCheck.valid) return { ok: false, error: pCheck.error };
    if (newPassword !== confirmPassword) {
      return { ok: false, error: 'New password and confirm password do not match.' };
    }

    try {
      if (currentPassword && auth.currentUser.email) {
        const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, cred);
      }
      await updatePassword(auth.currentUser, newPassword);
      showToast('Password updated successfully.');
      return { ok: true };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        return {
          ok: false,
          requiresReauth: true,
          error: 'For security, enter your current password below and click Update Password again.',
        };
      }
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        return {
          ok: false,
          requiresReauth: true,
          error: 'Current password is incorrect. Please check and try again.',
        };
      }
      if (code === 'auth/weak-password') {
        return { ok: false, error: 'Password must be at least 6 characters long.' };
      }
      console.error(error);
      return { ok: false, error: 'Could not update password right now. Please try again.' };
    }
  };

  const handleLogout = async () => {
    setWaPopup({ open: false, trigger: 'manual' });
    await signOut(auth);
    setActiveUser(null);
    navigate('login');
    showToast('You have been logged out safely.');
  };

  const commitFarmWithTx = async (
    nextFarm: FarmState,
    txIndex = 0,
    successMsg?: string,
  ) => {
    const prevFarm = farm;
    setFarm(nextFarm);
    if (!firebaseUser) return;
    const latestTx = nextFarm.transactions[txIndex];
    try {
      await persistFarmMutation(
        firebaseUser.uid,
        nextFarm,
        latestTx
          ? {
              type: latestTx.type,
              title: latestTx.title,
              detail: latestTx.detail,
              amountCoins: latestTx.amountCoins,
              eggs: latestTx.eggs,
              method: latestTx.method || '',
              status: latestTx.status,
            }
          : undefined,
      );
      if (successMsg) showToast(successMsg);
    } catch (err) {
      console.error(err);
      setFarm(prevFarm);
      showToast('Could not sync farm change. Please retry.', 'error');
    }
  };

  const handleSubmitDirectOrder = async (
    item: CartItem,
    trxReference: string,
    screenshotLabel: string,
    proofData?: { dataUrl: string; fileName: string; mimeType: string } | null,
  ): Promise<{ ok: boolean; error?: string; orderId?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    try {
      const { orderId } = await submitHenOrderEasypaisa(
        firebaseUser.uid,
        activeUser.username,
        [item],
        trxReference,
        screenshotLabel,
        proofData,
      );
      setCart([]);
      showToast('Order submitted! Status: Pending Easypaisa Verification.');
      return { ok: true, orderId };
    } catch (err) {
      console.error(err);
      return { ok: false, error: 'Could not submit EasyPaisa order. Please retry.' };
    }
  };

  const handleSubmitRefundRequest = async (
    tx: TransactionEntry,
    reason: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    try {
      await submitRefundRequest(firebaseUser.uid, activeUser.username, tx, reason);
      showToast('Refund request submitted for admin approval.');
      return { ok: true };
    } catch (err) {
      console.error(err);
      return { ok: false, error: 'Could not submit refund request. Please try again.' };
    }
  };

  const handleCollectEggs = () => {
    const res = collectEggs(farm, Date.now(), appSettings.dailyEggsPerHen);
    if (!res.ok) {
      showToast(res.error || 'Could not collect eggs.', 'error');
      return;
    }
    void commitFarmWithTx(
      res.state,
      0,
      `Collected ${res.collected} fresh ${res.collected === 1 ? 'egg' : 'eggs'}!`,
    );
  };

  const handleSubmitMarketEggSale = async (
    storeId: string,
    quantity: number,
    payoutMethod: MarketPayoutMethod,
    accountHolder: string,
    accountNumber: string,
    bankDetails?: BankTransferDetails,
  ): Promise<{ ok: boolean; error?: string; payout?: number; sold?: number; storeName?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const res = sellEggsAndWithdrawMarket(
      farm,
      storeId,
      quantity,
      payoutMethod,
      accountHolder,
      accountNumber,
      Date.now(),
      bankDetails,
    );
    if (!res.ok) return { ok: false, error: res.error };
    const mappedMethod: PaymentMethod =
      payoutMethod === 'EasyPaisa'
        ? 'Easypaisa (Coming Soon)'
        : payoutMethod === 'JazzCash'
          ? 'JazzCash'
          : 'Bank Transfer';
    const prevFarm = farm;
    setFarm(res.state);
    try {
      await submitMarketEggSale(
        firebaseUser.uid,
        activeUser.username,
        res.state,
        res.storeName,
        res.sold,
        Math.round(res.payout / Math.max(1, res.sold)),
        res.payout,
        mappedMethod,
        accountHolder,
        accountNumber,
        bankDetails,
      );
      showToast(`Sold ${res.sold} egg(s) to ${res.storeName} (Rs. ${res.payout.toFixed(2)} Pending)!`);
      return { ok: true, payout: res.payout, sold: res.sold, storeName: res.storeName };
    } catch (err) {
      console.error(err);
      setFarm(prevFarm);
      return { ok: false, error: 'Could not submit sell request. Please retry.' };
    }
  };

  const handleClaimBonusTask = async (
    taskId: BonusTaskId,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const task = BONUS_TASKS.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'Challenge not found.' };
    if (claimedBonusTaskIds.includes(taskId)) {
      return { ok: false, error: 'This reward has already been claimed.' };
    }
    const progress = computeBonusTaskProgress(task, teamSummary, farm);
    if (!progress.eligible) {
      return {
        ok: false,
        error: `Complete ${task.target} ${task.unitLabel} first (${progress.current}/${task.target}).`,
      };
    }
    const prevFarm = farm;
    const prevClaims = claimedBonusTaskIds;
    const nextFarm = applyBonusTaskReward(farm, task, Date.now());
    setFarm(nextFarm);
    setClaimedBonusTaskIds((cur) => (cur.includes(taskId) ? cur : [...cur, taskId]));
    try {
      await claimBonusTask(firebaseUser.uid, activeUser.username, task, nextFarm);
      showToast(`Claimed ${task.rewardLabel}!`);
      return { ok: true };
    } catch (err) {
      console.error(err);
      setFarm(prevFarm);
      setClaimedBonusTaskIds(prevClaims);
      return { ok: false, error: 'Could not claim this bonus right now. Please try again.' };
    }
  };

  const handleDeposit = async (
    amount: number,
    method: PaymentMethod,
    trxReference: string,
    note: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const amt = Math.floor(amount);
    if (!Number.isFinite(amt) || amt < MIN_DEPOSIT_COINS) {
      return { ok: false, error: `Minimum deposit request is ${MIN_DEPOSIT_COINS} coins.` };
    }
    if (amt > MAX_DEPOSIT_COINS) {
      return { ok: false, error: `Maximum deposit request is ${MAX_DEPOSIT_COINS} coins.` };
    }
    try {
      await submitDepositRequest(firebaseUser.uid, activeUser.username, method, amt, trxReference, note);
      showToast('Deposit request saved! Easypaisa integration is pending.');
      return { ok: true };
    } catch (err) {
      console.error(err);
      return { ok: false, error: 'Could not save deposit request. Please try again.' };
    }
  };

  const isAccountRestricted =
    activeUser?.accountStatus === 'suspended' || activeUser?.accountStatus === 'blocked';
  const supportWaNumber = (
    appSettings.ceoWhatsappNumber || CONTACT_PLACEHOLDERS.ceoWhatsappNumber
  ).replace(/\D/g, '');

  return (
    <>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] rounded-full px-5 py-2.5 text-sm font-bold shadow-lg border-2 ${
            toast.tone === 'error'
              ? 'bg-[#fff0ec] border-[#d95338] text-[#8a2310]'
              : 'surface-teal border-[#f5c237] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}

      {route === 'home' && (
        <LandingView
          onGoLogin={() => navigate('login')}
          onGoRegister={() => navigate('register')}
          activeUsername={activeUser?.username || null}
          onGoDashboard={activeUser ? () => navigate('dashboard') : undefined}
        />
      )}

      {(route === 'login' || route === 'register') && (
        <AuthView
          mode={route}
          authBusy={authBusy}
          authError={authError}
          onBackHome={() => navigate('home')}
          onSwitchMode={(m) => {
            setAuthError(null);
            navigate(m);
          }}
          onEmailRegister={handleUserRegister}
          onEmailLogin={handleUserLogin}
          savedAccounts={savedAccounts}
          onRemoveSavedAccount={handleRemoveSavedAccount}
          initialReferralCode={referralCodeParam}
        />
      )}

      {route === 'dashboard' && activeUser && isAccountRestricted && (
        <div className="farm-page-bg min-h-screen flex items-center justify-center p-4">
          <section className="gold-frame-soft rounded-[28px] p-6 max-w-md w-full text-center space-y-4">
            <h1 className="font-display font-black text-2xl text-[#8f2410]">
              {activeUser.accountStatus === 'blocked' ? 'Account Blocked' : 'Account Suspended'}
            </h1>
            <p className="text-sm text-[#4a2e10]">
              Your <strong>{SITE_NAME}</strong> account has been{' '}
              <strong>{activeUser.accountStatus}</strong> by the administrator. You cannot place
              orders, collect eggs, or submit withdrawals right now.
            </p>
            {activeUser.statusNote && (
              <p className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3 py-2 text-xs font-semibold text-[#8f2410]">
                Reason: {activeUser.statusNote}
              </p>
            )}
            <div className="flex flex-col gap-2.5 pt-1">
              {supportWaNumber.length >= 10 && (
                <a
                  href={`https://wa.me/${supportWaNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full rounded-full surface-green border-2 border-[#f2c33d] py-3 text-sm font-display font-extrabold text-white no-underline"
                >
                  Contact Support on WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full rounded-full surface-amber border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#4d2100] cursor-pointer"
              >
                Logout
              </button>
            </div>
          </section>
        </div>
      )}

      {route === 'dashboard' && activeUser && !isAccountRestricted && (
        <DashboardView
          user={activeUser}
          farm={farm}
          cart={cart}
          henOrders={henOrders}
          depositRequests={depositRequests}
          withdrawRequests={withdrawRequests}
          refundRequests={refundRequests}
          teamSummary={teamSummary}
          claimedBonusTaskIds={claimedBonusTaskIds}
          onClaimBonusTask={handleClaimBonusTask}
          savedAccounts={savedAccounts}
          onRefreshTeam={() => {
            if (activeUser.uid) {
              void refreshTeam(activeUser.uid);
              showToast('Team details refreshed.');
            }
          }}
          onSubmitDirectOrder={handleSubmitDirectOrder}
          onSubmitRefundRequest={handleSubmitRefundRequest}
          onCollectEggs={handleCollectEggs}
          onSubmitMarketEggSale={handleSubmitMarketEggSale}
          onDeposit={handleDeposit}
          onUpdateProfileInfo={handleUpdateProfileInfo}
          onUpdatePassword={handleUpdatePassword}
          onRemoveSavedAccount={handleRemoveSavedAccount}
          onLogout={() => void handleLogout()}
          onBackHome={() => navigate('home')}
          onOpenWhatsAppChannel={() => setWaPopup({ open: true, trigger: 'manual' })}
          externalSupportModal={externalSupportModal}
          onClearExternalSupportModal={() => setExternalSupportModal(null)}
          appSettings={appSettings}
        />
      )}

      {route === 'admin' && (
        <AdminDashboardView
          firebaseEmail={adminFirebaseUser?.email || null}
          isVerifiedAdmin={isVerifiedAdmin}
          authBusy={adminAuthBusy}
          authError={adminAuthError}
          onAdminGoogleSignIn={async () => {
            setAdminAuthBusy(true);
            setAdminAuthError(null);
            try {
              await signInWithPopup(adminAuth, googleProvider);
            } catch (error) {
              const code = (error as { code?: string })?.code || '';
              if (code === 'auth/popup-closed-by-user') {
                setAdminAuthError('Sign-in window was closed. Please try again.');
              } else if (code === 'auth/popup-blocked') {
                setAdminAuthError('Popup was blocked by your browser. Please allow popups and retry.');
              } else {
                setAdminAuthError('Admin Google sign-in failed. Please try again.');
              }
            } finally {
              setAdminAuthBusy(false);
            }
          }}
          onLogout={() => {
            void signOut(adminAuth).then(() => {
              showToast('Signed out of Admin Control (your main user session stays active).');
            });
          }}
          onBackApp={() => navigate(activeUser ? 'dashboard' : 'home')}
          onSettingsSaved={(next) => setAppSettings(next)}
          onToast={showToast}
        />
      )}

      <WhatsAppChannelModal
        open={waPopup.open}
        username={activeUser?.username}
        triggerAction={waPopup.trigger}
        onClose={() => setWaPopup((prev) => ({ ...prev, open: false }))}
        onContactAdmin={() => setExternalSupportModal('admin')}
        onJoined={() => {
          setWaPopup((prev) => ({ ...prev, open: false }));
          showToast(`Opening ${SITE_NAME} WhatsApp Channel...`);
        }}
      />
    </>
  );
}
