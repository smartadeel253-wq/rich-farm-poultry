import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  increment,
} from 'firebase/firestore';
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  DepositRequestRecord,
  FarmState,
  FarmUserAccount,
  HenBreedId,
  HenOrderRecord,
  PaymentMethod,
  WithdrawRequestRecord,
  createInitialFarmState,
} from '../utils/farmLogic';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function toMillis(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  return fallback;
}

export interface AdminTeamEdge {
  id: string;
  referrerUid: string;
  memberUid: string;
  memberUsername: string;
  referralCode: string;
  level: 1 | 2 | 3;
  createdAtMs: number;
}

export interface AdminUserFarmRow {
  user: FarmUserAccount;
  farm: FarmState;
  l1Count: number;
  l2Count: number;
  l3Count: number;
  totalHens: number;
}

export interface AdminSnapshot {
  users: FarmUserAccount[];
  farmsByUid: Record<string, FarmState>;
  teamEdges: AdminTeamEdge[];
  henOrders: HenOrderRecord[];
  depositRequests: DepositRequestRecord[];
  withdrawRequests: WithdrawRequestRecord[];
  settings: AppSettings;
}

export async function recordUserLogin(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastLoginAt: serverTimestamp(),
      loginCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical login telemetry; do not block sign-in if skipped.
  }
}

export async function fetchPublicAppSettings(): Promise<AppSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) return { ...DEFAULT_APP_SETTINGS };
    const d = snap.data();
    return {
      henPriceRs:
        typeof d.henPriceRs === 'number' && Number.isFinite(d.henPriceRs)
          ? d.henPriceRs
          : DEFAULT_APP_SETTINGS.henPriceRs,
      dailyEggsPerHen:
        typeof d.dailyEggsPerHen === 'number' && Number.isFinite(d.dailyEggsPerHen)
          ? d.dailyEggsPerHen
          : DEFAULT_APP_SETTINGS.dailyEggsPerHen,
      referEggsBonus:
        typeof d.referEggsBonus === 'number' && Number.isFinite(d.referEggsBonus)
          ? d.referEggsBonus
          : DEFAULT_APP_SETTINGS.referEggsBonus,
      easyPaisaAccountName:
        typeof d.easyPaisaAccountName === 'string' && d.easyPaisaAccountName.trim()
          ? d.easyPaisaAccountName.trim()
          : DEFAULT_APP_SETTINGS.easyPaisaAccountName,
      easyPaisaAccountNumber:
        typeof d.easyPaisaAccountNumber === 'string' && d.easyPaisaAccountNumber.trim()
          ? d.easyPaisaAccountNumber.trim()
          : DEFAULT_APP_SETTINGS.easyPaisaAccountNumber,
      ceoWhatsappNumber:
        typeof d.ceoWhatsappNumber === 'string' && d.ceoWhatsappNumber.trim()
          ? d.ceoWhatsappNumber.trim()
          : DEFAULT_APP_SETTINGS.ceoWhatsappNumber,
      whatsappChannelUrl:
        typeof d.whatsappChannelUrl === 'string' && d.whatsappChannelUrl.trim()
          ? d.whatsappChannelUrl.trim()
          : DEFAULT_APP_SETTINGS.whatsappChannelUrl,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function savePublicAppSettings(settings: AppSettings): Promise<void> {
  const path = 'settings/public';
  const payload = {
    henPriceRs: Math.min(100000, Math.max(50, Math.round(settings.henPriceRs))),
    dailyEggsPerHen: Math.min(50, Math.max(0, Math.round(settings.dailyEggsPerHen))),
    referEggsBonus: Math.min(50, Math.max(0, Math.round(settings.referEggsBonus))),
    easyPaisaAccountName: settings.easyPaisaAccountName.trim().slice(0, 80) || 'Account Name (Placeholder)',
    easyPaisaAccountNumber: settings.easyPaisaAccountNumber.trim().slice(0, 30) || '03XX-XXXXXXX',
    ceoWhatsappNumber: settings.ceoWhatsappNumber.trim().slice(0, 25) || '923358852782',
    whatsappChannelUrl: settings.whatsappChannelUrl.trim().slice(0, 200),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'public'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function parseFarm(data: Record<string, unknown>): FarmState {
  const base = createInitialFarmState();
  const rawHens = (data.ownedHens || {}) as Record<string, unknown>;
  return {
    ...base,
    coins: typeof data.coins === 'number' ? data.coins : 0,
    withdrawableCoins: typeof data.withdrawableCoins === 'number' ? data.withdrawableCoins : 0,
    eggBasket: typeof data.eggBasket === 'number' ? data.eggBasket : 0,
    pendingEggs: typeof data.pendingEggs === 'number' ? data.pendingEggs : 0,
    totalEggsCollected: typeof data.totalEggsCollected === 'number' ? data.totalEggsCollected : 0,
    totalEarnedCoins: typeof data.totalEarnedCoins === 'number' ? data.totalEarnedCoins : 0,
    totalWithdrawnCoins: typeof data.totalWithdrawnCoins === 'number' ? data.totalWithdrawnCoins : 0,
    pendingWithdrawCoins:
      typeof data.pendingWithdrawCoins === 'number' ? data.pendingWithdrawCoins : 0,
    happiness: typeof data.happiness === 'number' ? data.happiness : 100,
    feedCount: typeof data.feedCount === 'number' ? data.feedCount : 0,
    waterRefreshes: typeof data.waterRefreshes === 'number' ? data.waterRefreshes : 0,
    ownedHens: {
      'classic-white': typeof rawHens['classic-white'] === 'number' ? rawHens['classic-white'] : 0,
      'golden-layer': typeof rawHens['golden-layer'] === 'number' ? rawHens['golden-layer'] : 0,
      'brahma-queen': typeof rawHens['brahma-queen'] === 'number' ? rawHens['brahma-queen'] : 0,
      'alpha-royal': typeof rawHens['alpha-royal'] === 'number' ? rawHens['alpha-royal'] : 0,
    },
    lastCollectedAt: typeof data.lastCollectedAt === 'number' ? data.lastCollectedAt : 0,
    lastFedAt: typeof data.lastFedAt === 'number' ? data.lastFedAt : 0,
    lastCheckInDay: typeof data.lastCheckInDay === 'string' && data.lastCheckInDay ? data.lastCheckInDay : null,
  };
}

export async function loadAdminSnapshot(): Promise<AdminSnapshot> {
  try {
    const [usersSnap, farmsSnap, edgesSnap, ordersSnap, depSnap, wdSnap, settings] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'farms'), limit(200))),
      getDocs(query(collection(db, 'teamEdges'), limit(300))),
      getDocs(query(collection(db, 'henOrders'), limit(150))),
      getDocs(query(collection(db, 'depositRequests'), limit(150))),
      getDocs(query(collection(db, 'withdrawRequests'), limit(150))),
      fetchPublicAppSettings(),
    ]);

    const users: FarmUserAccount[] = usersSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          email: typeof data.email === 'string' ? data.email : '',
          username: String(data.username || ''),
          usernameKey: String(data.usernameKey || ''),
          whatsapp: String(data.whatsapp || ''),
          passwordDigest: '',
          createdAt: toMillis(data.createdAt, Date.now()),
          referralCode: String(data.referralCode || ''),
          referredByCode: typeof data.referredByCode === 'string' ? data.referredByCode : '',
          referredByUid: typeof data.referredByUid === 'string' ? data.referredByUid : '',
          lastLoginAt: data.lastLoginAt ? toMillis(data.lastLoginAt) : undefined,
          loginCount: typeof data.loginCount === 'number' ? data.loginCount : 0,
        };
      })
      .sort((a, b) => (b.lastLoginAt || b.createdAt) - (a.lastLoginAt || a.createdAt));

    const farmsByUid: Record<string, FarmState> = {};
    for (const d of farmsSnap.docs) {
      farmsByUid[d.id] = parseFarm(d.data() as Record<string, unknown>);
    }

    const teamEdges: AdminTeamEdge[] = edgesSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          referrerUid: String(data.referrerUid || ''),
          memberUid: String(data.memberUid || ''),
          memberUsername: String(data.memberUsername || ''),
          referralCode: String(data.referralCode || ''),
          level: (data.level === 2 ? 2 : data.level === 3 ? 3 : 1) as 1 | 2 | 3,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);

    const henOrders: HenOrderRecord[] = ordersSnap.docs
      .map((d) => {
        const data = d.data();
        const rawItems = Array.isArray(data.items) ? data.items : [];
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          username: String(data.username || ''),
          items: rawItems.map((it: Record<string, unknown>) => ({
            breedId: (it.breedId as HenBreedId) || 'classic-white',
            name: String(it.name || 'FARMI HEN'),
            unitPrice: typeof it.unitPrice === 'number' ? it.unitPrice : 0,
            qty: typeof it.qty === 'number' ? it.qty : 1,
          })),
          totalQty: typeof data.totalQty === 'number' ? data.totalQty : 0,
          totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
          paymentMethod: 'Easypaisa' as const,
          trxReference: String(data.trxReference || ''),
          mobileHint: String(data.mobileHint || ''),
          status: (data.status as HenOrderRecord['status']) || 'Pending Easypaisa Verification',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const depositRequests: DepositRequestRecord[] = depSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          username: String(data.username || ''),
          method: (data.method as PaymentMethod) || 'Easypaisa (Coming Soon)',
          amountCoins: typeof data.amountCoins === 'number' ? data.amountCoins : 0,
          trxReference: String(data.trxReference || ''),
          note: String(data.note || ''),
          status: (data.status as DepositRequestRecord['status']) || 'Pending Integration',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const withdrawRequests: WithdrawRequestRecord[] = wdSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          username: String(data.username || ''),
          method: (data.method as PaymentMethod) || 'Easypaisa (Coming Soon)',
          amountCoins: typeof data.amountCoins === 'number' ? data.amountCoins : 0,
          accountHolder: String(data.accountHolder || ''),
          accountMasked: String(data.accountMasked || '****'),
          status: (data.status as WithdrawRequestRecord['status']) || 'Pending Withdrawal',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    return {
      users,
      farmsByUid,
      teamEdges,
      henOrders,
      depositRequests,
      withdrawRequests,
      settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-snapshot');
  }
}

function buildCompactFarm(uid: string, farm: FarmState) {
  return {
    ownerUid: uid,
    coins: Math.max(0, Math.min(100000000, Math.round(farm.coins))),
    withdrawableCoins: Math.max(0, Math.min(100000000, Math.round(farm.withdrawableCoins || 0))),
    eggBasket: Math.max(0, Math.min(1000000, Math.round(farm.eggBasket))),
    pendingEggs: Math.max(0, Math.min(1000000, Math.round(farm.pendingEggs))),
    totalEggsCollected: Math.max(0, Math.min(10000000, Math.round(farm.totalEggsCollected))),
    totalEarnedCoins: Math.max(0, Math.min(100000000, Math.round(farm.totalEarnedCoins))),
    totalWithdrawnCoins: Math.max(0, Math.min(100000000, Math.round(farm.totalWithdrawnCoins))),
    pendingWithdrawCoins: Math.max(0, Math.min(100000000, Math.round(farm.pendingWithdrawCoins))),
    happiness: Math.min(100, Math.max(0, Math.round(farm.happiness))),
    feedCount: Math.max(0, Math.min(1000000, Math.round(farm.feedCount))),
    waterRefreshes: Math.max(0, Math.min(1000000, Math.round(farm.waterRefreshes))),
    ownedHens: {
      'classic-white': Math.max(0, Math.min(10000, Math.floor(farm.ownedHens['classic-white'] || 0))),
      'golden-layer': Math.max(0, Math.min(10000, Math.floor(farm.ownedHens['golden-layer'] || 0))),
      'brahma-queen': Math.max(0, Math.min(10000, Math.floor(farm.ownedHens['brahma-queen'] || 0))),
      'alpha-royal': Math.max(0, Math.min(10000, Math.floor(farm.ownedHens['alpha-royal'] || 0))),
    },
    lastCollectedAt: farm.lastCollectedAt || Date.now(),
    lastFedAt: farm.lastFedAt || Date.now(),
    lastCheckInDay: (farm.lastCheckInDay || '').slice(0, 16),
    updatedAt: serverTimestamp(),
  };
}

export async function adminAdjustUserFarm(params: {
  uid: string;
  currentFarm: FarmState;
  breedId: HenBreedId;
  henDelta: number;
  eggDelta: number;
  coinsDelta: number;
  withdrawableDelta: number;
  note: string;
}): Promise<FarmState> {
  const { uid, currentFarm, breedId, henDelta, eggDelta, coinsDelta, withdrawableDelta, note } = params;
  const nextFarm: FarmState = {
    ...currentFarm,
    coins: Math.max(0, Math.round(currentFarm.coins + coinsDelta)),
    withdrawableCoins: Math.max(0, Math.round((currentFarm.withdrawableCoins || 0) + withdrawableDelta)),
    eggBasket: Math.max(0, Math.round(currentFarm.eggBasket + eggDelta)),
    ownedHens: {
      ...currentFarm.ownedHens,
      [breedId]: Math.max(0, Math.min(10000, Math.floor((currentFarm.ownedHens[breedId] || 0) + henDelta))),
    },
  };

  const parts: string[] = [];
  if (henDelta !== 0) parts.push(`${henDelta > 0 ? '+' : ''}${henDelta} hen(s)`);
  if (eggDelta !== 0) parts.push(`${eggDelta > 0 ? '+' : ''}${eggDelta} egg(s)`);
  if (coinsDelta !== 0) parts.push(`${coinsDelta > 0 ? '+' : ''}${coinsDelta} wallet Rs.`);
  if (withdrawableDelta !== 0) parts.push(`${withdrawableDelta > 0 ? '+' : ''}${withdrawableDelta} withdrawable Rs.`);
  const summary = (parts.join(', ') || 'Adjustment') + (note.trim() ? ` · ${note.trim()}` : '');

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), buildCompactFarm(uid, nextFarm));
  batch.set(doc(db, 'farms', uid, 'transactions', makeId('tx-adm')), {
    ownerUid: uid,
    type: 'bonus',
    title: 'Admin Release / Adjustment',
    detail: summary.slice(0, 200),
    amountCoins: Math.round(coinsDelta + withdrawableDelta),
    eggs: Math.round(eggDelta),
    method: 'Admin Control',
    status: 'Approved',
    timestampMs: Date.now(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `farms/${uid}`);
  }
  return nextFarm;
}

export async function adminResolveHenOrder(
  order: HenOrderRecord,
  currentFarm: FarmState,
  action: 'approve' | 'cancel',
): Promise<FarmState> {
  const nextFarm: FarmState = {
    ...currentFarm,
    ownedHens: { ...currentFarm.ownedHens },
  };
  const batch = writeBatch(db);

  if (action === 'approve') {
    for (const item of order.items) {
      const bId: HenBreedId = item.breedId || 'classic-white';
      nextFarm.ownedHens[bId] = Math.min(10000, Math.floor((nextFarm.ownedHens[bId] || 0) + item.qty));
    }
    batch.update(doc(db, 'farms', order.ownerUid), buildCompactFarm(order.ownerUid, nextFarm));
    batch.update(doc(db, 'henOrders', order.id), {
      status: 'Paid',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'farms', order.ownerUid, 'transactions', makeId('tx-rel')), {
      ownerUid: order.ownerUid,
      type: 'buy',
      title: `Hens Released #${order.id.slice(-6).toUpperCase()}`,
      detail: `${order.totalQty} hen(s) approved & released by Admin`.slice(0, 200),
      amountCoins: -Math.round(order.totalAmount),
      eggs: 0,
      method: 'Easypaisa Verified',
      status: 'Paid',
      timestampMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(doc(db, 'henOrders', order.id), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'farms', order.ownerUid, 'transactions', makeId('tx-can')), {
      ownerUid: order.ownerUid,
      type: 'buy',
      title: `Order Cancelled #${order.id.slice(-6).toUpperCase()}`,
      detail: `Order for ${order.totalQty} hen(s) cancelled by Admin`.slice(0, 200),
      amountCoins: 0,
      eggs: 0,
      method: 'Admin Control',
      status: 'Cancelled',
      timestampMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `henOrders/${order.id}`);
  }
  return nextFarm;
}

export async function adminResolveWithdrawRequest(
  wd: WithdrawRequestRecord,
  currentFarm: FarmState,
  action: 'approve' | 'reject',
): Promise<FarmState> {
  const amt = Math.round(wd.amountCoins);
  const nextFarm: FarmState = {
    ...currentFarm,
    pendingWithdrawCoins: Math.max(0, Math.round(currentFarm.pendingWithdrawCoins - amt)),
    totalWithdrawnCoins:
      action === 'approve'
        ? Math.round(currentFarm.totalWithdrawnCoins + amt)
        : currentFarm.totalWithdrawnCoins,
    withdrawableCoins:
      action === 'reject'
        ? Math.round((currentFarm.withdrawableCoins || 0) + amt)
        : currentFarm.withdrawableCoins || 0,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', wd.ownerUid), buildCompactFarm(wd.ownerUid, nextFarm));
  batch.update(doc(db, 'withdrawRequests', wd.id), {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'farms', wd.ownerUid, 'transactions', makeId('tx-wdr')), {
    ownerUid: wd.ownerUid,
    type: 'withdraw',
    title: action === 'approve' ? 'Withdrawal Paid' : 'Withdrawal Refunded',
    detail: `${wd.method} · ${wd.accountHolder} (${wd.accountMasked})`.slice(0, 200),
    amountCoins: action === 'approve' ? -amt : amt,
    eggs: 0,
    method: wd.method.slice(0, 40),
    status: action === 'approve' ? 'Approved' : 'Rejected',
    timestampMs: Date.now(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `withdrawRequests/${wd.id}`);
  }
  return nextFarm;
}

export async function adminResolveDepositRequest(
  dep: DepositRequestRecord,
  currentFarm: FarmState,
  action: 'approve' | 'reject',
): Promise<FarmState> {
  const amt = Math.round(dep.amountCoins);
  const nextFarm: FarmState = {
    ...currentFarm,
    coins: action === 'approve' ? Math.round(currentFarm.coins + amt) : currentFarm.coins,
  };

  const batch = writeBatch(db);
  if (action === 'approve') {
    batch.update(doc(db, 'farms', dep.ownerUid), buildCompactFarm(dep.ownerUid, nextFarm));
  }
  batch.update(doc(db, 'depositRequests', dep.id), {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    note: action === 'approve' ? 'Approved & credited by Admin' : 'Rejected by Admin',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'farms', dep.ownerUid, 'transactions', makeId('tx-dpr')), {
    ownerUid: dep.ownerUid,
    type: 'deposit',
    title: action === 'approve' ? 'Deposit Approved' : 'Deposit Rejected',
    detail: `${dep.method}${dep.trxReference ? ` · Ref ${dep.trxReference}` : ''}`.slice(0, 200),
    amountCoins: action === 'approve' ? amt : 0,
    eggs: 0,
    method: dep.method.slice(0, 40),
    status: action === 'approve' ? 'Approved' : 'Rejected',
    timestampMs: Date.now(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `depositRequests/${dep.id}`);
  }
  return nextFarm;
}
