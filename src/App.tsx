import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { WhatsAppChannelModal } from './components/WhatsAppChannelModal';
import { SupportModalType } from './components/SupportModals';
import { auth, googleProvider } from './lib/firebase';
import { fetchPublicAppSettings, recordUserLogin } from './lib/adminService';
import {
  completeUserOnboarding,
  ensureReferralLookupExists,
  fetchUserProfile,
  loadTeamSummary,
  persistFarmMutation,
  submitDepositRequest,
  submitHenOrderEasypaisa,
  submitMarketEggSale,
  submitWithdrawRequest,
  subscribeDepositRequests,
  subscribeFarmState,
  subscribeHenOrders,
  subscribeTransactions,
  subscribeWithdrawRequests,
} from './lib/farmService';
import {
  ADMIN_EMAIL,
  AppSettings,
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
  SITE_NAME,
  SITE_URL,
  SavedDeviceAccount,
  TeamSummary,
  WithdrawRequestRecord,
  collectEggs,
  createInitialFarmState,
  requestPendingWithdrawal,
  sellEggsAndWithdrawMarket,
  validateUsername,
  validateWhatsApp,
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
  const [activeUser, setActiveUser] = useState<FarmUserAccount | null>(null);
  const [pendingUser, setPendingUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [savedAccounts, setSavedAccounts] = useState<SavedDeviceAccount[]>(() =>
    loadSavedDeviceAccounts(),
  );
  const [farm, setFarm] = useState<FarmState>(() => createInitialFarmState());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [henOrders, setHenOrders] = useState<HenOrderRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequestRecord[]>([]);
  const [withdrawRequests, setWithdrawRequests] = useState<WithdrawRequestRecord[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamSummary>({
    level1: 0,
    level2: 0,
    level3: 0,
    members: [],
  });

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [waPopup, setWaPopup] = useState<{
    open: boolean;
    trigger: 'login' | 'signup' | 'manual';
  }>({ open: false, trigger: 'manual' });
  const [externalSupportModal, setExternalSupportModal] = useState<SupportModalType>(null);

  const justSignedInRef = useRef<'login' | 'signup' | null>(null);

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
        setPendingUser(null);
        setDepositRequests([]);
        setWithdrawRequests([]);
        setTeamSummary({ level1: 0, level2: 0, level3: 0, members: [] });
        setAuthReady(true);
        return;
      }

      try {
        const profile = await fetchUserProfile(user.uid);
        if (profile) {
          setActiveUser(profile);
          setPendingUser(null);
          upsertSavedDeviceAccount(profile.username, profile.usernameKey);
          setSavedAccounts(loadSavedDeviceAccounts());
          void ensureReferralLookupExists(profile);
          void refreshTeam(user.uid);
          if (justSignedInRef.current) {
            const trig = justSignedInRef.current;
            justSignedInRef.current = null;
            void recordUserLogin(user.uid);
            if (routeFromPath() !== 'admin') {
              navigate('dashboard');
              setWaPopup({ open: true, trigger: trig });
            }
            showToast(`Welcome back, ${profile.username}!`);
          }
        } else {
          setActiveUser(null);
          setPendingUser(user);
          if (routeFromPath() === 'home' || routeFromPath() === 'dashboard') {
            navigate('register');
          }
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

  // Load non-PII public platform settings once per session
  const [appSettings, setAppSettings] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  useEffect(() => {
    void fetchPublicAppSettings().then(setAppSettings);
  }, []);

  const isVerifiedAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  // Redirect unauthenticated dashboard visits
  useEffect(() => {
    if (!authReady) return;
    if (route === 'dashboard' && !activeUser) {
      navigate(pendingUser ? 'register' : 'login');
    }
  }, [authReady, route, activeUser, pendingUser, navigate]);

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

    return () => {
      unsubFarm();
      unsubTx();
      unsubOrders();
      unsubDep();
      unsubWd();
    };
  }, [authReady, activeUid]);

  const handleGoogleSignIn = async (mode: 'login' | 'register') => {
    setAuthBusy(true);
    setAuthError(null);
    justSignedInRef.current = mode === 'register' ? 'signup' : 'login';
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      justSignedInRef.current = null;
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups and retry.');
      } else {
        setAuthError('Google sign-in failed. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompleteOnboarding = async (
    rawUsername: string,
    rawWhatsapp: string,
    rawReferralCode: string,
    saveOnDevice: boolean,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!pendingUser) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    const uCheck = validateUsername(rawUsername);
    if (!uCheck.valid) return { ok: false, error: uCheck.error };

    const wCheck = validateWhatsApp(rawWhatsapp);
    if (!wCheck.valid) return { ok: false, error: wCheck.error };

    setAuthBusy(true);
    setAuthError(null);
    try {
      const profile = await completeUserOnboarding(
        pendingUser,
        uCheck.normalized,
        wCheck.normalized,
        rawReferralCode || referralCodeParam,
      );
      setActiveUser(profile);
      setPendingUser(null);
      clearPendingReferralCode();
      setReferralCodeParam(null);
      if (saveOnDevice) {
        upsertSavedDeviceAccount(profile.username, profile.usernameKey);
        setSavedAccounts(loadSavedDeviceAccounts());
      }
      justSignedInRef.current = null;
      void refreshTeam(pendingUser.uid);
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
      return { ok: false, error: 'Could not save your profile right now. Please try again.' };
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCancelOnboarding = async () => {
    await signOut(auth);
    setPendingUser(null);
    setActiveUser(null);
    setAuthError(null);
  };

  const handleRemoveSavedAccount = (usernameKey: string) => {
    removeSavedDeviceAccount(usernameKey);
    setSavedAccounts(loadSavedDeviceAccounts());
    showToast('Saved account removed from this device.');
  };

  const handleLogout = async () => {
    setWaPopup({ open: false, trigger: 'manual' });
    await signOut(auth);
    setActiveUser(null);
    setPendingUser(null);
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
      );
      setCart([]);
      showToast('Order submitted! Status: Pending Easypaisa Verification.');
      return { ok: true, orderId };
    } catch (err) {
      console.error(err);
      return { ok: false, error: 'Could not submit EasyPaisa order. Please retry.' };
    }
  };

  const handleCollectEggs = () => {
    const res = collectEggs(farm);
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
      );
      showToast(`Sold ${res.sold} egg(s) to ${res.storeName} (Rs. ${res.payout.toFixed(2)} Pending)!`);
      return { ok: true, payout: res.payout, sold: res.sold, storeName: res.storeName };
    } catch (err) {
      console.error(err);
      setFarm(prevFarm);
      return { ok: false, error: 'Could not submit sell request. Please retry.' };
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

  const handleWithdraw = async (
    amount: number,
    method: PaymentMethod,
    accountHolder: string,
    accountNumber: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !activeUser) {
      return { ok: false, error: 'Please sign in first.' };
    }
    const res = requestPendingWithdrawal(farm, amount, method, accountHolder, accountNumber);
    if (!res.ok) return { ok: false, error: res.error };

    const prevFarm = farm;
    setFarm(res.state);
    try {
      await submitWithdrawRequest(
        firebaseUser.uid,
        activeUser.username,
        res.state,
        method,
        accountHolder,
        accountNumber,
        amount,
      );
      showToast(`Pending Withdrawal submitted for ${Math.floor(amount)} PKR.`);
      return { ok: true };
    } catch (err) {
      console.error(err);
      setFarm(prevFarm);
      return { ok: false, error: 'Could not submit pending withdrawal. Please try again.' };
    }
  };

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
          pendingUser={
            pendingUser
              ? {
                  uid: pendingUser.uid,
                  email: pendingUser.email || '',
                  displayName: pendingUser.displayName || '',
                }
              : null
          }
          onBackHome={() => navigate('home')}
          onSwitchMode={(m) => {
            setAuthError(null);
            navigate(m);
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onCompleteOnboarding={handleCompleteOnboarding}
          onCancelOnboarding={handleCancelOnboarding}
          savedAccounts={savedAccounts}
          onRemoveSavedAccount={handleRemoveSavedAccount}
          initialReferralCode={referralCodeParam}
        />
      )}

      {route === 'dashboard' && activeUser && (
        <DashboardView
          user={activeUser}
          farm={farm}
          cart={cart}
          henOrders={henOrders}
          depositRequests={depositRequests}
          withdrawRequests={withdrawRequests}
          teamSummary={teamSummary}
          savedAccounts={savedAccounts}
          onRefreshTeam={() => {
            if (activeUser.uid) {
              void refreshTeam(activeUser.uid);
              showToast('Team count refreshed.');
            }
          }}
          onSubmitDirectOrder={handleSubmitDirectOrder}
          onCollectEggs={handleCollectEggs}
          onSubmitMarketEggSale={handleSubmitMarketEggSale}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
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
          firebaseEmail={firebaseUser?.email || null}
          isVerifiedAdmin={isVerifiedAdmin}
          authBusy={authBusy}
          authError={authError}
          onAdminGoogleSignIn={async () => {
            setAuthBusy(true);
            setAuthError(null);
            try {
              await signInWithPopup(auth, googleProvider);
            } catch (error) {
              const code = (error as { code?: string })?.code || '';
              if (code === 'auth/popup-closed-by-user') {
                setAuthError('Sign-in window was closed. Please try again.');
              } else if (code === 'auth/popup-blocked') {
                setAuthError('Popup was blocked by your browser. Please allow popups and retry.');
              } else {
                setAuthError('Admin Google sign-in failed. Please try again.');
              }
            } finally {
              setAuthBusy(false);
            }
          }}
          onLogout={() => {
            void handleLogout();
            navigate('admin');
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
