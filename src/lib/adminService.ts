import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminActivityLogRecord,
  AppSettings,
  DEFAULT_APP_SETTINGS,
  DepositRequestRecord,
  FarmState,
  FarmUserAccount,
  HenBreedId,
  HenOrderRecord,
  PaymentMethod,
  PaymentProofRecord,
  RefundRequestRecord,
  TeamPurchaseDetail,
  UserAccountStatus,
  WithdrawRequestRecord,
  computeReferralBonuses,
  createInitialFarmState,
  getTotalHens,
} from '../utils/farmLogic';
import { adminAuth, adminDb, db, handleFirestoreError, OperationType } from './firebase';
import { notifyAdminActivity } from './notifyAdmin';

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
  parentUid?: string;
  parentUsername?: string;
  level: 1 | 2 | 3;
  totalHensPurchased?: number;
  totalSpentRs?: number;
  bonusEggsGenerated?: number;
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
  refundRequests: RefundRequestRecord[];
  activityLogs: AdminActivityLogRecord[];
  settings: AppSettings;
}

export async function recordUserLogin(uid: string, username?: string, whatsapp?: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastLoginAt: serverTimestamp(),
      loginCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical login telemetry.
  }
  if (username) {
    void notifyAdminActivity({
      activityType: 'Member Login',
      actor: 'user',
      username,
      userContact: whatsapp || '',
      summary: `${username} logged into Rich Poultry Farm.`,
    });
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
      bankHolderName: typeof d.bankHolderName === 'string' ? d.bankHolderName.trim() : '',
      bankName: typeof d.bankName === 'string' ? d.bankName.trim() : '',
      bankAccountNo: typeof d.bankAccountNo === 'string' ? d.bankAccountNo.trim() : '',
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function savePublicAppSettings(settings: AppSettings): Promise<void> {
  const path = 'settings/public';
  const payload = {
    henPriceRs: Math.min(1000000, Math.max(50, Math.round(settings.henPriceRs))),
    dailyEggsPerHen: Math.min(50, Math.max(0, Math.round(settings.dailyEggsPerHen))),
    referEggsBonus: Math.min(50, Math.max(0, Math.round(settings.referEggsBonus))),
    easyPaisaAccountName: settings.easyPaisaAccountName.trim().slice(0, 80) || 'Account Name (Placeholder)',
    easyPaisaAccountNumber: settings.easyPaisaAccountNumber.trim().slice(0, 30) || '03XX-XXXXXXX',
    ceoWhatsappNumber: settings.ceoWhatsappNumber.trim().slice(0, 25) || '923358852782',
    whatsappChannelUrl: settings.whatsappChannelUrl.trim().slice(0, 200),
    bankHolderName: (settings.bankHolderName || '').trim().slice(0, 80),
    bankName: (settings.bankName || '').trim().slice(0, 80),
    bankAccountNo: (settings.bankAccountNo || '').trim().slice(0, 40),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(adminDb, 'settings', 'public'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, adminAuth);
  }
  void notifyAdminActivity({
    activityType: 'Admin Settings Updated',
    actor: 'admin',
    username: 'Admin',
    summary: `Updated settings (Hen Rs. ${payload.henPriceRs}, Daily Eggs ${payload.dailyEggsPerHen}, Direct Referral ${payload.referEggsBonus} eggs/hen).`,
    targetDb: adminDb,
  });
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
    referralEggsEarned: typeof data.referralEggsEarned === 'number' ? data.referralEggsEarned : 0,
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

export async function fetchAdminPaymentProof(orderId: string): Promise<PaymentProofRecord | null> {
  if (!orderId) return null;
  try {
    const snap = await getDoc(doc(adminDb, 'paymentProofs', orderId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      orderId: String(d.orderId || orderId),
      ownerUid: String(d.ownerUid || ''),
      username: String(d.username || ''),
      fileName: String(d.fileName || 'payment-proof.jpg'),
      mimeType: String(d.mimeType || 'image/jpeg'),
      dataUrl: String(d.dataUrl || ''),
      timestampMs: toMillis(d.timestampMs ?? d.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `paymentProofs/${orderId}`, adminAuth);
  }
}

export async function loadAdminSnapshot(): Promise<AdminSnapshot> {
  try {
    const [
      usersSnap,
      farmsSnap,
      edgesSnap,
      ordersSnap,
      depSnap,
      wdSnap,
      refSnap,
      logsSnap,
      settingsSnap,
    ] = await Promise.all([
      getDocs(query(collection(adminDb, 'users'), limit(300))),
      getDocs(query(collection(adminDb, 'farms'), limit(300))),
      getDocs(query(collection(adminDb, 'teamEdges'), limit(500))),
      getDocs(query(collection(adminDb, 'henOrders'), limit(200))),
      getDocs(query(collection(adminDb, 'depositRequests'), limit(200))),
      getDocs(query(collection(adminDb, 'withdrawRequests'), limit(200))),
      getDocs(query(collection(adminDb, 'refundRequests'), limit(200))).catch(() => null),
      getDocs(query(collection(adminDb, 'adminActivityLogs'), limit(150))).catch(() => null),
      getDoc(doc(adminDb, 'settings', 'public')).catch(() => null),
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
          accountStatus:
            data.accountStatus === 'suspended' || data.accountStatus === 'blocked'
              ? (data.accountStatus as UserAccountStatus)
              : 'active',
          statusNote: typeof data.statusNote === 'string' ? data.statusNote : '',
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
          parentUid: typeof data.parentUid === 'string' ? data.parentUid : '',
          parentUsername: typeof data.parentUsername === 'string' ? data.parentUsername : '',
          level: (data.level === 2 ? 2 : data.level === 3 ? 3 : 1) as 1 | 2 | 3,
          totalHensPurchased: typeof data.totalHensPurchased === 'number' ? data.totalHensPurchased : 0,
          totalSpentRs: typeof data.totalSpentRs === 'number' ? data.totalSpentRs : 0,
          bonusEggsGenerated: typeof data.bonusEggsGenerated === 'number' ? data.bonusEggsGenerated : 0,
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
          txId: typeof data.txId === 'string' ? data.txId : undefined,
          proofId: typeof data.proofId === 'string' ? data.proofId : undefined,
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
          txId: typeof data.txId === 'string' ? data.txId : undefined,
          proofId: typeof data.proofId === 'string' ? data.proofId : undefined,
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
          bankHolderName: typeof data.bankHolderName === 'string' ? data.bankHolderName : '',
          bankName: typeof data.bankName === 'string' ? data.bankName : '',
          bankAccountNo: typeof data.bankAccountNo === 'string' ? data.bankAccountNo : '',
          accountNumber: typeof data.accountNumber === 'string' ? data.accountNumber : '',
          storeName: typeof data.storeName === 'string' ? data.storeName : '',
          eggsSold: typeof data.eggsSold === 'number' ? data.eggsSold : undefined,
          unitPrice: typeof data.unitPrice === 'number' ? data.unitPrice : undefined,
          txId: typeof data.txId === 'string' ? data.txId : undefined,
          status: (data.status as WithdrawRequestRecord['status']) || 'Pending Withdrawal',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const refundRequests: RefundRequestRecord[] = (refSnap?.docs || [])
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          username: String(data.username || ''),
          txId: String(data.txId || ''),
          txTitle: String(data.txTitle || 'Egg Sale'),
          eggsCount: typeof data.eggsCount === 'number' ? data.eggsCount : 0,
          amountCoins: typeof data.amountCoins === 'number' ? data.amountCoins : 0,
          reason: String(data.reason || ''),
          status: (data.status as RefundRequestRecord['status']) || 'Pending',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const activityLogs: AdminActivityLogRecord[] = (logsSnap?.docs || [])
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          activityType: String(data.activityType || 'Activity'),
          actor: (data.actor === 'admin' || data.actor === 'system' ? data.actor : 'user') as
            | 'user'
            | 'admin'
            | 'system',
          username: String(data.username || 'Member'),
          userContact: typeof data.userContact === 'string' ? data.userContact : '',
          amountOrQty: typeof data.amountOrQty === 'string' ? data.amountOrQty : '',
          reference: typeof data.reference === 'string' ? data.reference : '',
          summary: String(data.summary || ''),
          emailStatus:
            data.emailStatus === 'sent' || data.emailStatus === 'failed'
              ? data.emailStatus
              : 'unconfigured',
          timestampMs: toMillis(data.timestampMs ?? data.createdAt),
        };
      })
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const sData = settingsSnap && settingsSnap.exists() ? settingsSnap.data() : null;
    const settings: AppSettings = sData
      ? {
          henPriceRs: typeof sData.henPriceRs === 'number' ? sData.henPriceRs : DEFAULT_APP_SETTINGS.henPriceRs,
          dailyEggsPerHen:
            typeof sData.dailyEggsPerHen === 'number'
              ? sData.dailyEggsPerHen
              : DEFAULT_APP_SETTINGS.dailyEggsPerHen,
          referEggsBonus:
            typeof sData.referEggsBonus === 'number'
              ? sData.referEggsBonus
              : DEFAULT_APP_SETTINGS.referEggsBonus,
          easyPaisaAccountName:
            typeof sData.easyPaisaAccountName === 'string' && sData.easyPaisaAccountName.trim()
              ? sData.easyPaisaAccountName.trim()
              : DEFAULT_APP_SETTINGS.easyPaisaAccountName,
          easyPaisaAccountNumber:
            typeof sData.easyPaisaAccountNumber === 'string' && sData.easyPaisaAccountNumber.trim()
              ? sData.easyPaisaAccountNumber.trim()
              : DEFAULT_APP_SETTINGS.easyPaisaAccountNumber,
          ceoWhatsappNumber:
            typeof sData.ceoWhatsappNumber === 'string' && sData.ceoWhatsappNumber.trim()
              ? sData.ceoWhatsappNumber.trim()
              : DEFAULT_APP_SETTINGS.ceoWhatsappNumber,
          whatsappChannelUrl:
            typeof sData.whatsappChannelUrl === 'string' && sData.whatsappChannelUrl.trim()
              ? sData.whatsappChannelUrl.trim()
              : DEFAULT_APP_SETTINGS.whatsappChannelUrl,
          bankHolderName: typeof sData.bankHolderName === 'string' ? sData.bankHolderName.trim() : '',
          bankName: typeof sData.bankName === 'string' ? sData.bankName.trim() : '',
          bankAccountNo: typeof sData.bankAccountNo === 'string' ? sData.bankAccountNo.trim() : '',
        }
      : { ...DEFAULT_APP_SETTINGS };

    return {
      users,
      farmsByUid,
      teamEdges,
      henOrders,
      depositRequests,
      withdrawRequests,
      refundRequests,
      activityLogs,
      settings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-snapshot', adminAuth);
  }
}

function buildCompactFarm(uid: string, farm: FarmState) {
  return {
    ownerUid: uid,
    coins: Math.max(0, Math.round(farm.coins)),
    withdrawableCoins: Math.max(0, Math.round(farm.withdrawableCoins || 0)),
    eggBasket: Math.max(0, Math.round(farm.eggBasket)),
    pendingEggs: Math.max(0, Math.round(farm.pendingEggs)),
    totalEggsCollected: Math.max(0, Math.round(farm.totalEggsCollected)),
    referralEggsEarned: Math.max(0, Math.round(farm.referralEggsEarned || 0)),
    totalEarnedCoins: Math.max(0, Math.round(farm.totalEarnedCoins)),
    totalWithdrawnCoins: Math.max(0, Math.round(farm.totalWithdrawnCoins)),
    pendingWithdrawCoins: Math.max(0, Math.round(farm.pendingWithdrawCoins)),
    happiness: Math.min(100, Math.max(0, Math.round(farm.happiness))),
    feedCount: Math.max(0, Math.round(farm.feedCount)),
    waterRefreshes: Math.max(0, Math.round(farm.waterRefreshes)),
    ownedHens: {
      'classic-white': Math.max(0, Math.floor(farm.ownedHens['classic-white'] || 0)),
      'golden-layer': Math.max(0, Math.floor(farm.ownedHens['golden-layer'] || 0)),
      'brahma-queen': Math.max(0, Math.floor(farm.ownedHens['brahma-queen'] || 0)),
      'alpha-royal': Math.max(0, Math.floor(farm.ownedHens['alpha-royal'] || 0)),
    },
    lastCollectedAt: farm.lastCollectedAt || Date.now(),
    lastFedAt: farm.lastFedAt || Date.now(),
    lastCheckInDay: (farm.lastCheckInDay || '').slice(0, 16),
    updatedAt: serverTimestamp(),
  };
}

async function findFallbackTxDocId(
  ownerUid: string,
  opts: { txId?: string; orderId?: string; requestId?: string; timestampMs?: number; types?: string[] },
): Promise<string | null> {
  if (opts.txId) {
    try {
      const snap = await getDoc(doc(adminDb, 'farms', ownerUid, 'transactions', opts.txId));
      if (snap.exists()) return snap.id;
    } catch {
      // Fallback below.
    }
  }
  try {
    const snap = await getDocs(
      query(collection(adminDb, 'farms', ownerUid, 'transactions'), limit(80)),
    );
    for (const d of snap.docs) {
      const data = d.data();
      if (opts.orderId && data.orderId === opts.orderId) return d.id;
      if (opts.requestId && data.requestId === opts.requestId) return d.id;
    }
    if (opts.timestampMs && opts.types) {
      for (const d of snap.docs) {
        const data = d.data();
        const ts = toMillis(data.timestampMs ?? data.createdAt);
        if (opts.types.includes(String(data.type || '')) && Math.abs(ts - opts.timestampMs) <= 5000) {
          return d.id;
        }
      }
    }
  } catch {
    // Ignore lookup failure.
  }
  return null;
}

export async function adminAdjustUserFarm(params: {
  uid: string;
  username?: string;
  currentFarm: FarmState;
  breedId: HenBreedId;
  henDelta: number;
  eggDelta: number;
  coinsDelta: number;
  withdrawableDelta: number;
  note: string;
}): Promise<FarmState> {
  const { uid, username, currentFarm, breedId, henDelta, eggDelta, coinsDelta, withdrawableDelta, note } =
    params;
  const prevTotalHens = getTotalHens(currentFarm);
  const nextOwnedHens = {
    ...currentFarm.ownedHens,
    [breedId]: Math.max(0, Math.floor((currentFarm.ownedHens[breedId] || 0) + henDelta)),
  };
  const nextTotalHens = Object.values(nextOwnedHens).reduce((acc, v) => acc + v, 0);
  const nextFarm: FarmState = {
    ...currentFarm,
    coins: Math.max(0, Math.round(currentFarm.coins + coinsDelta)),
    withdrawableCoins: Math.max(0, Math.round((currentFarm.withdrawableCoins || 0) + withdrawableDelta)),
    eggBasket: Math.max(0, Math.round(currentFarm.eggBasket + eggDelta)),
    ownedHens: nextOwnedHens,
    lastCollectedAt:
      prevTotalHens === 0 && nextTotalHens > 0 ? Date.now() : currentFarm.lastCollectedAt,
  };

  const parts: string[] = [];
  if (henDelta !== 0) parts.push(`${henDelta > 0 ? '+' : ''}${henDelta} hen(s)`);
  if (eggDelta !== 0) parts.push(`${eggDelta > 0 ? '+' : ''}${eggDelta} egg(s)`);
  if (coinsDelta !== 0) parts.push(`${coinsDelta > 0 ? '+' : ''}${coinsDelta} wallet Rs.`);
  if (withdrawableDelta !== 0) parts.push(`${withdrawableDelta > 0 ? '+' : ''}${withdrawableDelta} withdrawable Rs.`);
  const summary = (parts.join(', ') || 'Adjustment') + (note.trim() ? ` · ${note.trim()}` : '');

  const batch = writeBatch(adminDb);
  batch.update(doc(adminDb, 'farms', uid), buildCompactFarm(uid, nextFarm));
  batch.set(doc(adminDb, 'farms', uid, 'transactions', makeId('tx-adm')), {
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
    handleFirestoreError(error, OperationType.WRITE, `farms/${uid}`, adminAuth);
  }

  void notifyAdminActivity({
    activityType: 'Admin Release / Adjustment',
    actor: 'admin',
    username: username || uid,
    amountOrQty: parts.join(', '),
    summary,
    targetDb: adminDb,
  });

  return nextFarm;
}

async function updateTeamEdgePurchaseStats(
  batch: ReturnType<typeof writeBatch>,
  edgeId: string,
  order: HenOrderRecord,
  bonusEggs: number,
  now: number,
) {
  try {
    const edgeRef = doc(adminDb, 'teamEdges', edgeId);
    const snap = await getDoc(edgeRef);
    if (!snap.exists()) return;
    const d = snap.data();
    const prevQty = typeof d.totalHensPurchased === 'number' ? d.totalHensPurchased : 0;
    const prevSpent = typeof d.totalSpentRs === 'number' ? d.totalSpentRs : 0;
    const prevBonus = typeof d.bonusEggsGenerated === 'number' ? d.bonusEggsGenerated : 0;
    const prevPurchases = Array.isArray(d.purchases) ? (d.purchases as TeamPurchaseDetail[]) : [];
    const nextPurchases: TeamPurchaseDetail[] = [
      {
        orderId: order.id.slice(-8).toUpperCase(),
        dateMs: now,
        qty: Math.round(order.totalQty),
        amountRs: Math.round(order.totalAmount),
        status: 'Paid',
      },
      ...prevPurchases,
    ].slice(0, 20);
    batch.update(edgeRef, {
      totalHensPurchased: prevQty + Math.round(order.totalQty),
      totalSpentRs: prevSpent + Math.round(order.totalAmount),
      bonusEggsGenerated: prevBonus + Math.round(bonusEggs),
      purchases: nextPurchases,
    });
  } catch {
    // Non-blocking team stats sync.
  }
}

export async function adminResolveHenOrder(
  order: HenOrderRecord,
  currentFarm: FarmState,
  action: 'approve' | 'cancel',
  settings?: AppSettings,
): Promise<{
  nextFarm: FarmState;
  starterEggsCredited: number;
  referrerUid?: string;
  referrerNextFarm?: FarmState;
  referrerBonusEggs: number;
  masterUid?: string;
  masterBonusEggs: number;
}> {
  const now = Date.now();
  const nextFarm: FarmState = {
    ...currentFarm,
    ownedHens: { ...currentFarm.ownedHens },
  };
  const batch = writeBatch(adminDb);
  let starterEggsCredited = 0;
  let referrerUid: string | undefined;
  let referrerNextFarm: FarmState | undefined;
  let referrerBonusEggs = 0;
  let masterUid: string | undefined;
  let masterBonusEggs = 0;

  const existingTxId = await findFallbackTxDocId(order.ownerUid, {
    txId: order.txId,
    orderId: order.id,
    timestampMs: order.timestampMs,
    types: ['buy'],
  });

  if (action === 'approve') {
    for (const item of order.items) {
      const bId: HenBreedId = item.breedId || 'classic-white';
      nextFarm.ownedHens[bId] = Math.floor((nextFarm.ownedHens[bId] || 0) + item.qty);
    }
    // 1 starter egg credited immediately per hen purchased; 24h cycle begins now.
    starterEggsCredited = Math.max(0, Math.round(order.totalQty));
    nextFarm.eggBasket = Math.round(nextFarm.eggBasket + starterEggsCredited);
    nextFarm.totalEggsCollected = Math.round(nextFarm.totalEggsCollected + starterEggsCredited);
    nextFarm.lastCollectedAt = now;

    batch.update(doc(adminDb, 'farms', order.ownerUid), buildCompactFarm(order.ownerUid, nextFarm));
    batch.update(doc(adminDb, 'henOrders', order.id), {
      status: 'Paid',
      updatedAt: serverTimestamp(),
    });

    if (existingTxId) {
      batch.update(doc(adminDb, 'farms', order.ownerUid, 'transactions', existingTxId), {
        status: 'Paid',
        eggs: starterEggsCredited,
        detail: `${order.totalQty} hen(s) released + ${starterEggsCredited} starter egg(s) credited · Easypaisa`.slice(0, 200),
      });
    } else {
      batch.set(doc(adminDb, 'farms', order.ownerUid, 'transactions', makeId('tx-rel')), {
        ownerUid: order.ownerUid,
        type: 'buy',
        title: `Hens Released #${order.id.slice(-6).toUpperCase()}`,
        detail: `${order.totalQty} hen(s) released + ${starterEggsCredited} starter egg(s) credited`.slice(0, 200),
        amountCoins: -Math.round(order.totalAmount),
        eggs: starterEggsCredited,
        method: 'Easypaisa Verified',
        status: 'Paid',
        orderId: order.id,
        qty: Math.round(order.totalQty),
        timestampMs: now,
        createdAt: serverTimestamp(),
      });
    }

    // Multi-level referral bonus (Req #3):
    // Direct referrer (L1) receives 2 eggs/hen; Original master (L2 upline) receives 1 egg/hen.
    const l1Rate = Math.max(0, Math.round(settings?.referEggsBonus ?? DEFAULT_APP_SETTINGS.referEggsBonus));
    const bonuses = computeReferralBonuses(starterEggsCredited, l1Rate, 1);

    if (starterEggsCredited > 0 && (bonuses.l1Eggs > 0 || bonuses.l2Eggs > 0)) {
      const buyerSnap = await getDoc(doc(adminDb, 'users', order.ownerUid));
      const buyerData = buyerSnap.exists() ? (buyerSnap.data() as Record<string, unknown>) : null;
      const directRefUid =
        buyerData && typeof buyerData.referredByUid === 'string' ? buyerData.referredByUid.trim() : '';

      if (directRefUid && directRefUid !== order.ownerUid) {
        const [refFarmSnap, refUserSnap] = await Promise.all([
          getDoc(doc(adminDb, 'farms', directRefUid)),
          getDoc(doc(adminDb, 'users', directRefUid)),
        ]);

        if (refFarmSnap.exists() && bonuses.l1Eggs > 0) {
          const refFarm = parseFarm(refFarmSnap.data() as Record<string, unknown>);
          referrerBonusEggs = bonuses.l1Eggs;
          referrerUid = directRefUid;
          referrerNextFarm = {
            ...refFarm,
            eggBasket: Math.round(refFarm.eggBasket + referrerBonusEggs),
            totalEggsCollected: Math.round(refFarm.totalEggsCollected + referrerBonusEggs),
            referralEggsEarned: Math.round((refFarm.referralEggsEarned || 0) + referrerBonusEggs),
          };
          batch.update(doc(adminDb, 'farms', directRefUid), buildCompactFarm(directRefUid, referrerNextFarm));
          batch.set(doc(adminDb, 'farms', directRefUid, 'transactions', makeId('tx-ref1')), {
            ownerUid: directRefUid,
            type: 'bonus',
            title: 'Direct Referral Egg Bonus (L1)',
            detail: `${order.username} bought ${order.totalQty} hen(s) · +${referrerBonusEggs} egg(s) (${l1Rate}/hen)`.slice(0, 200),
            amountCoins: 0,
            eggs: referrerBonusEggs,
            method: 'Affiliate L1',
            status: 'Completed',
            qty: Math.round(order.totalQty),
            timestampMs: now,
            createdAt: serverTimestamp(),
          });
          await updateTeamEdgePurchaseStats(batch, `L1-${directRefUid}-${order.ownerUid}`, order, referrerBonusEggs, now);
        }

        const refUserData = refUserSnap.exists() ? (refUserSnap.data() as Record<string, unknown>) : null;
        const uplineMasterUid =
          refUserData && typeof refUserData.referredByUid === 'string'
            ? refUserData.referredByUid.trim()
            : '';

        if (
          uplineMasterUid &&
          uplineMasterUid !== order.ownerUid &&
          uplineMasterUid !== directRefUid &&
          bonuses.l2Eggs > 0
        ) {
          const masterFarmSnap = await getDoc(doc(adminDb, 'farms', uplineMasterUid));
          if (masterFarmSnap.exists()) {
            const masterFarm = parseFarm(masterFarmSnap.data() as Record<string, unknown>);
            masterBonusEggs = bonuses.l2Eggs;
            masterUid = uplineMasterUid;
            const masterNextFarm: FarmState = {
              ...masterFarm,
              eggBasket: Math.round(masterFarm.eggBasket + masterBonusEggs),
              totalEggsCollected: Math.round(masterFarm.totalEggsCollected + masterBonusEggs),
              referralEggsEarned: Math.round((masterFarm.referralEggsEarned || 0) + masterBonusEggs),
            };
            batch.update(doc(adminDb, 'farms', uplineMasterUid), buildCompactFarm(uplineMasterUid, masterNextFarm));
            batch.set(doc(adminDb, 'farms', uplineMasterUid, 'transactions', makeId('tx-ref2')), {
              ownerUid: uplineMasterUid,
              type: 'bonus',
              title: '2nd-Level Referral Bonus (L2)',
              detail: `${order.username} bought ${order.totalQty} hen(s) · +${masterBonusEggs} egg(s) (1/hen)`.slice(0, 200),
              amountCoins: 0,
              eggs: masterBonusEggs,
              method: 'Affiliate L2',
              status: 'Completed',
              qty: Math.round(order.totalQty),
              timestampMs: now,
              createdAt: serverTimestamp(),
            });
            await updateTeamEdgePurchaseStats(batch, `L2-${uplineMasterUid}-${order.ownerUid}`, order, masterBonusEggs, now);
          }
        }
      }
    }
  } else {
    batch.update(doc(adminDb, 'henOrders', order.id), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    if (existingTxId) {
      batch.update(doc(adminDb, 'farms', order.ownerUid, 'transactions', existingTxId), {
        status: 'Cancelled',
        detail: `Order for ${order.totalQty} hen(s) cancelled by Admin`.slice(0, 200),
      });
    } else {
      batch.set(doc(adminDb, 'farms', order.ownerUid, 'transactions', makeId('tx-can')), {
        ownerUid: order.ownerUid,
        type: 'buy',
        title: `Order Cancelled #${order.id.slice(-6).toUpperCase()}`,
        detail: `Order for ${order.totalQty} hen(s) cancelled by Admin`.slice(0, 200),
        amountCoins: 0,
        eggs: 0,
        method: 'Admin Control',
        status: 'Cancelled',
        orderId: order.id,
        timestampMs: now,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `henOrders/${order.id}`, adminAuth);
  }

  void notifyAdminActivity({
    activityType: action === 'approve' ? 'Hen Order Approved & Released' : 'Hen Order Cancelled',
    actor: 'admin',
    username: order.username,
    amountOrQty: `${order.totalQty} hen(s) · Rs. ${order.totalAmount}`,
    reference: order.trxReference || order.id,
    summary:
      action === 'approve'
        ? `Released ${order.totalQty} hen(s) + ${starterEggsCredited} starter eggs.${referrerBonusEggs > 0 ? ` L1 bonus: +${referrerBonusEggs} eggs.` : ''}${masterBonusEggs > 0 ? ` L2 master bonus: +${masterBonusEggs} eggs.` : ''}`
        : `Cancelled hen order #${order.id.slice(-6).toUpperCase()}.`,
    targetDb: adminDb,
  });

  return {
    nextFarm,
    starterEggsCredited,
    referrerUid,
    referrerNextFarm,
    referrerBonusEggs,
    masterUid,
    masterBonusEggs,
  };
}

export async function adminSetUserAccountStatus(
  uid: string,
  status: UserAccountStatus,
  note = '',
  username?: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(adminDb, 'users', uid), {
      accountStatus: status,
      statusNote: note.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, adminAuth);
  }
  void notifyAdminActivity({
    activityType: `User Account Status → ${status.toUpperCase()}`,
    actor: 'admin',
    username: username || uid,
    summary: `Account status changed to ${status}.${note.trim() ? ` Note: ${note.trim()}` : ''}`,
    targetDb: adminDb,
  });
}

export async function adminRemoveUser(user: FarmUserAccount): Promise<void> {
  const uid = user.uid;
  if (!uid) return;
  try {
    const [txSnap, ordSnap, depSnap, wdSnap, refSnap, proofSnap, edgeMemberSnap, edgeRefSnap] =
      await Promise.all([
        getDocs(collection(adminDb, 'farms', uid, 'transactions')),
        getDocs(query(collection(adminDb, 'henOrders'), where('ownerUid', '==', uid))),
        getDocs(query(collection(adminDb, 'depositRequests'), where('ownerUid', '==', uid))),
        getDocs(query(collection(adminDb, 'withdrawRequests'), where('ownerUid', '==', uid))),
        getDocs(query(collection(adminDb, 'refundRequests'), where('ownerUid', '==', uid))).catch(() => null),
        getDocs(query(collection(adminDb, 'paymentProofs'), where('ownerUid', '==', uid))).catch(() => null),
        getDocs(query(collection(adminDb, 'teamEdges'), where('memberUid', '==', uid))),
        getDocs(query(collection(adminDb, 'teamEdges'), where('referrerUid', '==', uid))),
      ]);

    const targets: ReturnType<typeof doc>[] = [];
    txSnap.docs.forEach((d) => targets.push(d.ref));
    ordSnap.docs.forEach((d) => targets.push(d.ref));
    depSnap.docs.forEach((d) => targets.push(d.ref));
    wdSnap.docs.forEach((d) => targets.push(d.ref));
    refSnap?.docs.forEach((d) => targets.push(d.ref));
    proofSnap?.docs.forEach((d) => targets.push(d.ref));

    const seenEdgeIds = new Set<string>();
    [...edgeMemberSnap.docs, ...edgeRefSnap.docs].forEach((d) => {
      if (!seenEdgeIds.has(d.id)) {
        seenEdgeIds.add(d.id);
        targets.push(d.ref);
      }
    });

    if (user.referralCode) {
      targets.push(doc(adminDb, 'referrals', user.referralCode.trim().toUpperCase()));
    }
    targets.push(doc(adminDb, 'farms', uid));
    targets.push(doc(adminDb, 'users', uid));

    for (let i = 0; i < targets.length; i += 400) {
      const chunk = targets.slice(i, i + 400);
      const batch = writeBatch(adminDb);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    try {
      await deleteDoc(doc(adminDb, 'users', uid));
    } catch {
      // Ignore secondary error.
    }
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`, adminAuth);
  }
  void notifyAdminActivity({
    activityType: 'User Account Removed',
    actor: 'admin',
    username: user.username || uid,
    userContact: user.whatsapp || user.email || '',
    summary: `Removed user account and related records.`,
    targetDb: adminDb,
  });
}

export async function adminResolveWithdrawRequest(
  wd: WithdrawRequestRecord,
  currentFarm: FarmState,
  action: 'approve' | 'reject',
): Promise<FarmState> {
  const amt = Math.round(wd.amountCoins);
  const eggsToRestore = wd.eggsSold && wd.eggsSold > 0 ? Math.round(wd.eggsSold) : 0;
  const isEggSale = eggsToRestore > 0;
  const displayMethod = wd.method === 'Easypaisa (Coming Soon)' ? 'Easypaisa' : wd.method;
  const bankPrefix = wd.bankName ? `${wd.bankName} · ` : '';
  const payoutRef = wd.accountNumber || wd.bankAccountNo || wd.accountMasked;

  const nextFarm: FarmState = {
    ...currentFarm,
    pendingWithdrawCoins: Math.max(0, Math.round(currentFarm.pendingWithdrawCoins - amt)),
    // totalWithdrawnCoins was already incremented when the sale/withdrawal request was submitted.
    totalWithdrawnCoins:
      action === 'reject'
        ? Math.max(0, Math.round(currentFarm.totalWithdrawnCoins - amt))
        : currentFarm.totalWithdrawnCoins,
    eggBasket:
      action === 'reject' && isEggSale
        ? Math.round(currentFarm.eggBasket + eggsToRestore)
        : currentFarm.eggBasket,
    totalEarnedCoins:
      action === 'reject' && isEggSale
        ? Math.max(0, Math.round(currentFarm.totalEarnedCoins - amt))
        : currentFarm.totalEarnedCoins,
    withdrawableCoins:
      action === 'reject' && !isEggSale
        ? Math.round((currentFarm.withdrawableCoins || 0) + amt)
        : currentFarm.withdrawableCoins || 0,
  };

  const existingTxId = await findFallbackTxDocId(wd.ownerUid, {
    txId: wd.txId,
    requestId: wd.id,
    timestampMs: wd.timestampMs,
    types: ['withdraw', 'sell'],
  });

  const salePrefix = isEggSale
    ? `${eggsToRestore} egg(s)${wd.unitPrice ? ` × Rs. ${wd.unitPrice}.00` : ''} · `
    : '';
  const statusOutcome =
    action === 'approve'
      ? 'Paid by Admin'
      : isEggSale
        ? `Rejected — ${eggsToRestore} egg(s) restored`
        : 'Rejected & refunded';

  const batch = writeBatch(adminDb);
  batch.update(doc(adminDb, 'farms', wd.ownerUid), buildCompactFarm(wd.ownerUid, nextFarm));
  batch.update(doc(adminDb, 'withdrawRequests', wd.id), {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    updatedAt: serverTimestamp(),
  });

  if (existingTxId) {
    batch.update(doc(adminDb, 'farms', wd.ownerUid, 'transactions', existingTxId), {
      status: action === 'approve' ? 'Approved' : 'Rejected',
      detail: `${salePrefix}${displayMethod} · ${bankPrefix}${wd.accountHolder} (${wd.accountMasked}) · ${statusOutcome}`.slice(0, 200),
    });
  } else {
    batch.set(doc(adminDb, 'farms', wd.ownerUid, 'transactions', makeId('tx-wdr')), {
      ownerUid: wd.ownerUid,
      type: 'withdraw',
      title: action === 'approve' ? 'Egg Sale Payout Paid' : isEggSale ? 'Egg Sale Rejected' : 'Withdrawal Refunded',
      detail: `${salePrefix}${displayMethod} · ${bankPrefix}${wd.accountHolder} (${wd.accountMasked})`.slice(0, 200),
      amountCoins: action === 'approve' ? -amt : amt,
      eggs: action === 'reject' && isEggSale ? eggsToRestore : 0,
      method: wd.method.slice(0, 40),
      status: action === 'approve' ? 'Approved' : 'Rejected',
      requestId: wd.id,
      timestampMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `withdrawRequests/${wd.id}`, adminAuth);
  }

  void notifyAdminActivity({
    activityType: action === 'approve' ? 'Egg Payout Approved & Paid' : 'Egg Payout Rejected',
    actor: 'admin',
    username: wd.username,
    amountOrQty: isEggSale ? `${eggsToRestore} egg(s) · Rs. ${amt}` : `Rs. ${amt}`,
    reference: wd.id,
    summary: `${statusOutcome} | ${wd.storeName ? `Store: ${wd.storeName} | ` : ''}Method: ${displayMethod} | Holder: ${wd.accountHolder} | ${wd.bankName ? `Bank: ${wd.bankName} | ` : ''}Account No: ${payoutRef}`.slice(0, 355),
    targetDb: adminDb,
  });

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

  const existingTxId = await findFallbackTxDocId(dep.ownerUid, {
    txId: dep.txId,
    requestId: dep.id,
    timestampMs: dep.timestampMs,
    types: ['deposit'],
  });

  const batch = writeBatch(adminDb);
  if (action === 'approve') {
    batch.update(doc(adminDb, 'farms', dep.ownerUid), buildCompactFarm(dep.ownerUid, nextFarm));
  }
  batch.update(doc(adminDb, 'depositRequests', dep.id), {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    note: action === 'approve' ? 'Approved & credited by Admin' : 'Rejected by Admin',
    updatedAt: serverTimestamp(),
  });

  if (existingTxId) {
    batch.update(doc(adminDb, 'farms', dep.ownerUid, 'transactions', existingTxId), {
      status: action === 'approve' ? 'Approved' : 'Rejected',
      amountCoins: action === 'approve' ? amt : 0,
      detail: `${dep.method}${dep.trxReference ? ` · Ref ${dep.trxReference}` : ''} · ${action === 'approve' ? 'Approved & credited' : 'Rejected by Admin'}`.slice(0, 200),
    });
  } else {
    batch.set(doc(adminDb, 'farms', dep.ownerUid, 'transactions', makeId('tx-dpr')), {
      ownerUid: dep.ownerUid,
      type: 'deposit',
      title: action === 'approve' ? 'Deposit Approved' : 'Deposit Rejected',
      detail: `${dep.method}${dep.trxReference ? ` · Ref ${dep.trxReference}` : ''}`.slice(0, 200),
      amountCoins: action === 'approve' ? amt : 0,
      eggs: 0,
      method: dep.method.slice(0, 40),
      status: action === 'approve' ? 'Approved' : 'Rejected',
      requestId: dep.id,
      trxReference: dep.trxReference,
      timestampMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `depositRequests/${dep.id}`, adminAuth);
  }

  void notifyAdminActivity({
    activityType: action === 'approve' ? 'Deposit Approved' : 'Deposit Rejected',
    actor: 'admin',
    username: dep.username,
    amountOrQty: `Rs. ${amt}`,
    reference: dep.trxReference || dep.id,
    summary: `${action === 'approve' ? 'Approved & credited' : 'Rejected'} deposit via ${dep.method}.`,
    targetDb: adminDb,
  });

  return nextFarm;
}

export async function adminResolveRefundRequest(
  refund: RefundRequestRecord,
  currentFarm: FarmState,
  action: 'approve' | 'reject',
): Promise<FarmState> {
  const eggsToRestore = Math.max(0, Math.round(refund.eggsCount));
  const amtToReverse = Math.max(0, Math.round(refund.amountCoins));

  const nextFarm: FarmState =
    action === 'approve'
      ? {
          ...currentFarm,
          eggBasket: Math.round(currentFarm.eggBasket + eggsToRestore),
          pendingWithdrawCoins: Math.max(0, Math.round(currentFarm.pendingWithdrawCoins - amtToReverse)),
          totalWithdrawnCoins: Math.max(0, Math.round(currentFarm.totalWithdrawnCoins - amtToReverse)),
          totalEarnedCoins: Math.max(0, Math.round(currentFarm.totalEarnedCoins - amtToReverse)),
        }
      : { ...currentFarm };

  const batch = writeBatch(adminDb);
  batch.update(doc(adminDb, 'refundRequests', refund.id), {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    updatedAt: serverTimestamp(),
  });

  if (action === 'approve') {
    batch.update(doc(adminDb, 'farms', refund.ownerUid), buildCompactFarm(refund.ownerUid, nextFarm));
  }

  if (refund.txId) {
    batch.update(doc(adminDb, 'farms', refund.ownerUid, 'transactions', refund.txId), {
      status: action === 'approve' ? 'Refunded' : 'Refund Rejected',
      refundStatus: action === 'approve' ? 'Approved' : 'Rejected',
      detail:
        action === 'approve'
          ? `Refund approved · +${eggsToRestore} egg(s) restored to basket`
          : `Refund request declined by Admin`,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `refundRequests/${refund.id}`, adminAuth);
  }

  void notifyAdminActivity({
    activityType: action === 'approve' ? 'Refund Approved (Eggs Restored)' : 'Refund Rejected',
    actor: 'admin',
    username: refund.username,
    amountOrQty: `${eggsToRestore} egg(s) · Rs. ${amtToReverse}`,
    reference: refund.id,
    summary:
      action === 'approve'
        ? `Restored ${eggsToRestore} egg(s) back to basket for "${refund.txTitle}".`
        : `Declined refund request for "${refund.txTitle}".`,
    targetDb: adminDb,
  });

  return nextFarm;
}
