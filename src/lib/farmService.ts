import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  BankTransferDetails,
  BonusTaskDefinition,
  BonusTaskId,
  CartItem,
  DepositRequestRecord,
  FarmState,
  FarmUserAccount,
  HenOrderRecord,
  PaymentMethod,
  PaymentProofRecord,
  RefundRequestRecord,
  TeamMemberRecord,
  TeamPurchaseDetail,
  TeamSummary,
  TransactionEntry,
  UserAccountStatus,
  WithdrawRequestRecord,
  createInitialFarmState,
  generateReferralCode,
  getCartTotals,
  maskAccountReference,
  sanitizeReferralCode,
  toAlnumUsername,
} from '../utils/farmLogic';
import { db, handleFirestoreError, OperationType } from './firebase';
import { notifyAdminActivity } from './notifyAdmin';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function toMillis(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  return fallback;
}

function compactFarmDoc(uid: string, farm: FarmState) {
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

function parseFarmState(data: Record<string, unknown>, base: FarmState): FarmState {
  const rawHens = (data.ownedHens || {}) as Record<string, unknown>;
  return {
    ...base,
    coins: typeof data.coins === 'number' ? data.coins : base.coins,
    withdrawableCoins: typeof data.withdrawableCoins === 'number' ? data.withdrawableCoins : 0,
    eggBasket: typeof data.eggBasket === 'number' ? data.eggBasket : base.eggBasket,
    pendingEggs: typeof data.pendingEggs === 'number' ? data.pendingEggs : base.pendingEggs,
    totalEggsCollected:
      typeof data.totalEggsCollected === 'number' ? data.totalEggsCollected : base.totalEggsCollected,
    referralEggsEarned:
      typeof data.referralEggsEarned === 'number' ? data.referralEggsEarned : 0,
    totalEarnedCoins:
      typeof data.totalEarnedCoins === 'number' ? data.totalEarnedCoins : base.totalEarnedCoins,
    totalWithdrawnCoins:
      typeof data.totalWithdrawnCoins === 'number' ? data.totalWithdrawnCoins : 0,
    pendingWithdrawCoins:
      typeof data.pendingWithdrawCoins === 'number' ? data.pendingWithdrawCoins : 0,
    happiness: typeof data.happiness === 'number' ? data.happiness : base.happiness,
    feedCount: typeof data.feedCount === 'number' ? data.feedCount : base.feedCount,
    waterRefreshes: typeof data.waterRefreshes === 'number' ? data.waterRefreshes : base.waterRefreshes,
    ownedHens: {
      'classic-white': typeof rawHens['classic-white'] === 'number' ? rawHens['classic-white'] : 0,
      'golden-layer': typeof rawHens['golden-layer'] === 'number' ? rawHens['golden-layer'] : 0,
      'brahma-queen': typeof rawHens['brahma-queen'] === 'number' ? rawHens['brahma-queen'] : 0,
      'alpha-royal': typeof rawHens['alpha-royal'] === 'number' ? rawHens['alpha-royal'] : 0,
    },
    lastCollectedAt:
      typeof data.lastCollectedAt === 'number' ? data.lastCollectedAt : base.lastCollectedAt,
    lastFedAt: typeof data.lastFedAt === 'number' ? data.lastFedAt : base.lastFedAt,
    lastCheckInDay:
      typeof data.lastCheckInDay === 'string' && data.lastCheckInDay.length > 0
        ? data.lastCheckInDay
        : null,
  };
}

export async function fetchUserProfile(uid: string): Promise<FarmUserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      fullName: typeof d.fullName === 'string' ? d.fullName : '',
      email: typeof d.email === 'string' ? d.email : '',
      username: String(d.username || ''),
      usernameKey: String(d.usernameKey || ''),
      whatsapp: String(d.whatsapp || ''),
      passwordDigest: '',
      createdAt: toMillis(d.createdAt),
      referralCode: String(d.referralCode || ''),
      referredByCode: typeof d.referredByCode === 'string' ? d.referredByCode : '',
      referredByUid: typeof d.referredByUid === 'string' ? d.referredByUid : '',
      lastLoginAt: d.lastLoginAt ? toMillis(d.lastLoginAt) : undefined,
      loginCount: typeof d.loginCount === 'number' ? d.loginCount : 0,
      accountStatus:
        d.accountStatus === 'suspended' || d.accountStatus === 'blocked'
          ? (d.accountStatus as UserAccountStatus)
          : 'active',
      statusNote: typeof d.statusNote === 'string' ? d.statusNote : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

interface ReferralLookupData {
  code: string;
  ownerUid: string;
  ownerUsername: string;
  uplineL2Uid: string;
  uplineL3Uid: string;
}

export async function fetchReferralLookup(rawCode: string): Promise<ReferralLookupData | null> {
  const cleanCode = sanitizeReferralCode(rawCode);
  if (!cleanCode) return null;
  const path = `referrals/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'referrals', cleanCode));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      code: cleanCode,
      ownerUid: String(d.ownerUid || ''),
      ownerUsername: String(d.ownerUsername || ''),
      uplineL2Uid: typeof d.uplineL2Uid === 'string' ? d.uplineL2Uid : '',
      uplineL3Uid: typeof d.uplineL3Uid === 'string' ? d.uplineL3Uid : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureReferralLookupExists(user: FarmUserAccount): Promise<void> {
  if (!user.uid) return;
  const code = sanitizeReferralCode(user.referralCode);
  if (!code) return;
  try {
    const refDoc = doc(db, 'referrals', code);
    const snap = await getDoc(refDoc);
    if (snap.exists()) return;
    await setDoc(refDoc, {
      code,
      ownerUid: user.uid,
      ownerUsername: user.username.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 20) || 'Member',
      uplineL2Uid: user.referredByUid || '',
      uplineL3Uid: '',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking background sync.
  }
}

export async function completeUserOnboarding(
  firebaseUser: User,
  username: string,
  whatsapp: string,
  referralCodeInput?: string | null,
): Promise<FarmUserAccount> {
  const uid = firebaseUser.uid;
  const now = Date.now();
  const baseCode = generateReferralCode(username);
  let referralCode = sanitizeReferralCode(baseCode) || generateReferralCode('RICH');
  try {
    const existingRef = await getDoc(doc(db, 'referrals', referralCode));
    if (existingRef.exists()) {
      const prefix = username.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'RICH';
      const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || '99';
      referralCode = `${prefix}-${suffix}${String((now % 900) + 100)}`.slice(0, 24);
    }
  } catch {
    // Proceed with generated code.
  }

  let refLookup: ReferralLookupData | null = null;
  const cleanRefInput = sanitizeReferralCode(referralCodeInput);
  if (cleanRefInput) {
    const found = await fetchReferralLookup(cleanRefInput);
    if (found && found.ownerUid && found.ownerUid !== uid) {
      refLookup = found;
    }
  }

  const batch = writeBatch(db);
  const email = (firebaseUser.email || `${uid}@richpoultryfarm.com`).slice(0, 120);
  const cleanUsername = username.trim().replace(/\s+/g, ' ').slice(0, 20);
  const alnumUsername = toAlnumUsername(cleanUsername);
  const usernameKey = alnumUsername.toLowerCase();
  const cleanWhatsapp = whatsapp.trim().slice(0, 25);

  batch.set(doc(db, 'users', uid), {
    uid,
    fullName: cleanUsername,
    username: cleanUsername,
    usernameKey,
    whatsapp: cleanWhatsapp,
    email,
    referralCode,
    referredByCode: refLookup ? refLookup.code : '',
    referredByUid: refLookup ? refLookup.ownerUid : '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
    loginCount: 1,
  });

  batch.set(doc(db, 'referrals', referralCode), {
    code: referralCode,
    ownerUid: uid,
    ownerUsername: alnumUsername,
    uplineL2Uid: refLookup ? refLookup.ownerUid : '',
    uplineL3Uid: refLookup ? refLookup.uplineL2Uid : '',
    createdAt: serverTimestamp(),
  });

  if (refLookup) {
    batch.set(doc(db, 'teamEdges', `L1-${refLookup.ownerUid}-${uid}`), {
      referrerUid: refLookup.ownerUid,
      memberUid: uid,
      memberUsername: alnumUsername,
      referralCode: refLookup.code,
      parentUid: refLookup.ownerUid,
      parentUsername: refLookup.ownerUsername.slice(0, 20),
      level: 1,
      totalHensPurchased: 0,
      totalSpentRs: 0,
      bonusEggsGenerated: 0,
      purchases: [],
      createdAt: serverTimestamp(),
    });
    if (refLookup.uplineL2Uid && refLookup.uplineL2Uid !== uid) {
      batch.set(doc(db, 'teamEdges', `L2-${refLookup.uplineL2Uid}-${uid}`), {
        referrerUid: refLookup.uplineL2Uid,
        memberUid: uid,
        memberUsername: alnumUsername,
        referralCode: refLookup.code,
        parentUid: refLookup.ownerUid,
        parentUsername: refLookup.ownerUsername.slice(0, 20),
        level: 2,
        totalHensPurchased: 0,
        totalSpentRs: 0,
        bonusEggsGenerated: 0,
        purchases: [],
        createdAt: serverTimestamp(),
      });
    }
    if (refLookup.uplineL3Uid && refLookup.uplineL3Uid !== uid) {
      batch.set(doc(db, 'teamEdges', `L3-${refLookup.uplineL3Uid}-${uid}`), {
        referrerUid: refLookup.uplineL3Uid,
        memberUid: uid,
        memberUsername: alnumUsername,
        referralCode: refLookup.code,
        parentUid: refLookup.uplineL2Uid,
        parentUsername: '',
        level: 3,
        totalHensPurchased: 0,
        totalSpentRs: 0,
        bonusEggsGenerated: 0,
        purchases: [],
        createdAt: serverTimestamp(),
      });
    }
  }

  const initialFarm = createInitialFarmState(now);
  batch.set(doc(db, 'farms', uid), compactFarmDoc(uid, initialFarm));

  const starterTxId = makeId('tx-init');
  batch.set(doc(db, 'farms', uid, 'transactions', starterTxId), {
    ownerUid: uid,
    type: 'bonus',
    title: 'Account Created',
    detail: 'Deposit or invite referrals to acquire hens & eggs',
    amountCoins: 0,
    eggs: 0,
    method: '',
    status: 'Completed',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  void notifyAdminActivity({
    activityType: 'New Member Registration',
    actor: 'user',
    username: cleanUsername,
    userContact: cleanWhatsapp,
    reference: referralCode,
    summary: refLookup
      ? `New account created via referral code ${refLookup.code} (referred by ${refLookup.ownerUsername}).`
      : 'New account created without a referral code.',
  });

  return {
    uid,
    fullName: cleanUsername,
    email,
    username: cleanUsername,
    usernameKey,
    whatsapp: cleanWhatsapp,
    passwordDigest: '',
    createdAt: now,
    referralCode,
    referredByCode: refLookup ? refLookup.code : '',
    referredByUid: refLookup ? refLookup.ownerUid : '',
  };
}

export async function updateUserProfileInfo(
  uid: string,
  payload: {
    fullName: string;
    username: string;
    email: string;
    whatsapp: string;
  },
): Promise<{
  fullName: string;
  username: string;
  usernameKey: string;
  email: string;
  whatsapp: string;
}> {
  const cleanFullName = payload.fullName.trim().replace(/\s+/g, ' ').slice(0, 40);
  const cleanUsername = payload.username.trim().replace(/\s+/g, ' ').slice(0, 20);
  const usernameKey = toAlnumUsername(cleanUsername).toLowerCase();
  const cleanEmail = payload.email.trim().toLowerCase().slice(0, 120);
  const cleanWhatsapp = payload.whatsapp.trim().slice(0, 25);

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: cleanFullName,
      username: cleanUsername,
      usernameKey,
      email: cleanEmail,
      whatsapp: cleanWhatsapp,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  void notifyAdminActivity({
    activityType: 'Profile Information Updated',
    actor: 'user',
    username: cleanUsername,
    userContact: cleanEmail ? `${cleanWhatsapp} · ${cleanEmail}` : cleanWhatsapp,
    reference: uid,
    summary: `Updated profile details (Name: ${cleanFullName}, Username: ${cleanUsername}, Phone: ${cleanWhatsapp}${cleanEmail ? `, Email: ${cleanEmail}` : ''}).`,
  });

  return {
    fullName: cleanFullName,
    username: cleanUsername,
    usernameKey,
    email: cleanEmail,
    whatsapp: cleanWhatsapp,
  };
}

export function subscribeFarmState(
  uid: string,
  onData: (farm: FarmState) => void,
  onError: (err: unknown) => void,
) {
  const path = `farms/${uid}`;
  return onSnapshot(
    doc(db, 'farms', uid),
    (snap) => {
      if (!snap.exists()) return;
      const base = createInitialFarmState();
      onData(parseFarmState(snap.data() as Record<string, unknown>, base));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (txs: TransactionEntry[]) => void,
) {
  const path = `farms/${uid}/transactions`;
  const q = query(
    collection(db, 'farms', uid, 'transactions'),
    orderBy('timestampMs', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: TransactionEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: (data.type as TransactionEntry['type']) || 'collect',
          timestamp: toMillis(data.timestampMs ?? data.createdAt),
          title: String(data.title || 'Farm Entry'),
          detail: String(data.detail || ''),
          amountCoins: typeof data.amountCoins === 'number' ? data.amountCoins : 0,
          eggs: typeof data.eggs === 'number' && data.eggs !== 0 ? data.eggs : undefined,
          method: (typeof data.method === 'string' && data.method ? data.method : undefined) as
            | PaymentMethod
            | undefined,
          status: (data.status as TransactionEntry['status']) || 'Completed',
          orderId: typeof data.orderId === 'string' ? data.orderId : undefined,
          requestId: typeof data.requestId === 'string' ? data.requestId : undefined,
          proofId: typeof data.proofId === 'string' ? data.proofId : undefined,
          refundId: typeof data.refundId === 'string' ? data.refundId : undefined,
          refundStatus:
            data.refundStatus === 'Pending' ||
            data.refundStatus === 'Approved' ||
            data.refundStatus === 'Rejected'
              ? data.refundStatus
              : undefined,
          unitPrice: typeof data.unitPrice === 'number' ? data.unitPrice : undefined,
          qty: typeof data.qty === 'number' ? data.qty : undefined,
          storeName: typeof data.storeName === 'string' ? data.storeName : undefined,
          trxReference: typeof data.trxReference === 'string' ? data.trxReference : undefined,
          accountHolder: typeof data.accountHolder === 'string' ? data.accountHolder : undefined,
          accountMasked: typeof data.accountMasked === 'string' ? data.accountMasked : undefined,
          bankHolderName: typeof data.bankHolderName === 'string' ? data.bankHolderName : undefined,
          bankName: typeof data.bankName === 'string' ? data.bankName : undefined,
          bankAccountNo: typeof data.bankAccountNo === 'string' ? data.bankAccountNo : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeDepositRequests(
  uid: string,
  onData: (items: DepositRequestRecord[]) => void,
) {
  const path = 'depositRequests';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items: DepositRequestRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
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
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeHenOrders(
  uid: string,
  onData: (items: HenOrderRecord[]) => void,
) {
  const path = 'henOrders';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items: HenOrderRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          const rawItems = Array.isArray(data.items) ? data.items : [];
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
            username: String(data.username || ''),
            items: rawItems.map((it: Record<string, unknown>) => ({
              breedId: (it.breedId as HenOrderRecord['items'][number]['breedId']) || 'classic-white',
              name: String(it.name || 'Farmi Hen'),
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
            status:
              (data.status as HenOrderRecord['status']) || 'Pending Easypaisa Verification',
            timestampMs: toMillis(data.timestampMs ?? data.createdAt),
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function fetchPaymentProof(orderId: string): Promise<PaymentProofRecord | null> {
  if (!orderId) return null;
  try {
    const snap = await getDoc(doc(db, 'paymentProofs', orderId));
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
  } catch {
    return null;
  }
}

export async function submitHenOrderEasypaisa(
  uid: string,
  username: string,
  cart: CartItem[],
  trxReference: string,
  mobileInput: string,
  proofData?: { dataUrl: string; fileName: string; mimeType: string } | null,
): Promise<{ orderId: string }> {
  const now = Date.now();
  const orderId = makeId('ord');
  const txId = makeId('tx-ord');
  const { totalQty, totalAmount } = getCartTotals(cart);
  const cleanUsername = toAlnumUsername(username);
  const cleanRef = trxReference.trim().slice(0, 64);
  const rawHint = mobileInput.trim();
  const cleanMobileHint = rawHint.startsWith('img:')
    ? rawHint.replace(/[^a-zA-Z0-9._:\-]/g, '').slice(0, 24)
    : rawHint
      ? maskAccountReference(rawHint).slice(0, 24)
      : '';
  const summaryNames = cart.map((i) => `${i.qty}× ${i.name}`).join(', ');
  const firstUnitPrice = cart[0]?.unitPrice || (totalQty > 0 ? Math.round(totalAmount / totalQty) : 0);
  const hasProof = Boolean(proofData && proofData.dataUrl.startsWith('data:image/'));

  const batch = writeBatch(db);
  batch.set(doc(db, 'henOrders', orderId), {
    ownerUid: uid,
    username: cleanUsername,
    items: cart.slice(0, 10).map((item) => ({
      breedId: item.breedId,
      name: item.name.slice(0, 40),
      unitPrice: Math.round(item.unitPrice),
      qty: Math.round(item.qty),
    })),
    totalQty: Math.round(totalQty),
    totalAmount: Math.round(totalAmount),
    paymentMethod: 'Easypaisa',
    trxReference: cleanRef,
    mobileHint: cleanMobileHint,
    txId,
    proofId: hasProof ? orderId : '',
    status: 'Pending Easypaisa Verification',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (hasProof && proofData) {
    batch.set(doc(db, 'paymentProofs', orderId), {
      orderId,
      ownerUid: uid,
      username: cleanUsername,
      fileName: proofData.fileName.replace(/[^a-zA-Z0-9._\- ]/g, '').slice(0, 80) || 'proof.jpg',
      mimeType: proofData.mimeType.slice(0, 40) || 'image/jpeg',
      dataUrl: proofData.dataUrl.slice(0, 700000),
      timestampMs: now,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'buy',
    title: `Hen Order #${orderId.slice(-6).toUpperCase()}`,
    detail: `Easypaisa · ${summaryNames} @ Rs. ${firstUnitPrice}`.slice(0, 200),
    amountCoins: -Math.round(totalAmount),
    eggs: 0,
    method: 'Easypaisa (Coming Soon)',
    status: 'Pending Easypaisa Verification',
    orderId,
    proofId: hasProof ? orderId : '',
    unitPrice: Math.round(firstUnitPrice),
    qty: Math.round(totalQty),
    trxReference: cleanRef,
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `henOrders/${orderId}`);
  }

  void notifyAdminActivity({
    activityType: 'Hen Purchase Order (Pending)',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: `${Math.round(totalQty)} hen(s) · Rs. ${Math.round(totalAmount)}`,
    reference: cleanRef || orderId,
    summary: `Ordered ${summaryNames}${hasProof ? ' (payment screenshot attached).' : '.'}`,
  });

  return { orderId };
}

export function subscribeWithdrawRequests(
  uid: string,
  onData: (items: WithdrawRequestRecord[]) => void,
) {
  const path = 'withdrawRequests';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items: WithdrawRequestRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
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
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeRefundRequests(
  uid: string,
  onData: (items: RefundRequestRecord[]) => void,
) {
  const path = 'refundRequests';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items: RefundRequestRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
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
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function submitRefundRequest(
  uid: string,
  username: string,
  tx: TransactionEntry,
  reason: string,
): Promise<{ refundId: string }> {
  const now = Date.now();
  const refundId = makeId('ref');
  const cleanUsername = toAlnumUsername(username);
  const eggsCount = Math.max(1, Math.abs(Math.round(tx.eggs || tx.qty || 1)));
  const amountCoins = Math.max(0, Math.abs(Math.round(tx.amountCoins || 0)));
  const cleanReason = reason.trim().slice(0, 200) || 'Requested refund for egg sale transaction';

  const batch = writeBatch(db);
  batch.set(doc(db, 'refundRequests', refundId), {
    ownerUid: uid,
    username: cleanUsername,
    txId: tx.id,
    txTitle: tx.title.slice(0, 80),
    eggsCount,
    amountCoins,
    reason: cleanReason,
    status: 'Pending',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'farms', uid, 'transactions', tx.id), {
    status: 'Refund Requested',
    refundId,
    refundStatus: 'Pending',
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `refundRequests/${refundId}`);
  }

  void notifyAdminActivity({
    activityType: 'Egg Sale Refund Request',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: `${eggsCount} egg(s) · Rs. ${amountCoins}`,
    reference: refundId,
    summary: `Refund requested on "${tx.title}" (TX: ${tx.id}). Reason: ${cleanReason}`,
  });

  return { refundId };
}

export async function loadTeamSummary(uid: string): Promise<TeamSummary> {
  const path = 'teamEdges';
  try {
    const q = query(collection(db, path), where('referrerUid', '==', uid), limit(200));
    const snap = await getDocs(q);
    let level1 = 0;
    let level2 = 0;
    let level3 = 0;
    let totalBonusEggs = 0;
    const members: TeamMemberRecord[] = snap.docs
      .map((d) => {
        const data = d.data();
        const lvl = (data.level === 2 ? 2 : data.level === 3 ? 3 : 1) as 1 | 2 | 3;
        if (lvl === 1) level1 += 1;
        else if (lvl === 2) level2 += 1;
        else level3 += 1;
        const bonus = typeof data.bonusEggsGenerated === 'number' ? data.bonusEggsGenerated : 0;
        totalBonusEggs += bonus;
        const rawPurchases = Array.isArray(data.purchases) ? data.purchases : [];
        const purchases: TeamPurchaseDetail[] = rawPurchases.map((p: Record<string, unknown>) => ({
          orderId: String(p.orderId || ''),
          dateMs: typeof p.dateMs === 'number' ? p.dateMs : toMillis(p.dateMs),
          qty: typeof p.qty === 'number' ? p.qty : 0,
          amountRs: typeof p.amountRs === 'number' ? p.amountRs : 0,
          status: String(p.status || 'Paid'),
        }));
        return {
          id: d.id,
          memberUid: typeof data.memberUid === 'string' ? data.memberUid : '',
          memberUsername: String(data.memberUsername || 'Member'),
          level: lvl,
          createdAtMs: toMillis(data.createdAt),
          referralCode: typeof data.referralCode === 'string' ? data.referralCode : '',
          parentUid: typeof data.parentUid === 'string' ? data.parentUid : '',
          parentUsername: typeof data.parentUsername === 'string' ? data.parentUsername : '',
          totalHensPurchased: typeof data.totalHensPurchased === 'number' ? data.totalHensPurchased : 0,
          totalSpentRs: typeof data.totalSpentRs === 'number' ? data.totalSpentRs : 0,
          bonusEggsGenerated: bonus,
          purchases,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { level1, level2, level3, totalBonusEggs, members };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function persistFarmMutation(
  uid: string,
  nextFarm: FarmState,
  txEntry?: Omit<TransactionEntry, 'id' | 'timestamp'>,
) {
  const path = `farms/${uid}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, nextFarm));

  if (txEntry) {
    const txId = makeId('tx');
    const now = Date.now();
    batch.set(doc(db, 'farms', uid, 'transactions', txId), {
      ownerUid: uid,
      type: txEntry.type,
      title: txEntry.title.slice(0, 80),
      detail: txEntry.detail.slice(0, 200),
      amountCoins: Math.round(txEntry.amountCoins),
      eggs: Math.round(txEntry.eggs || 0),
      method: (txEntry.method || '').slice(0, 40),
      status: txEntry.status,
      timestampMs: now,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitDepositRequest(
  uid: string,
  username: string,
  method: PaymentMethod,
  amountCoins: number,
  trxReference: string,
  note: string,
) {
  const now = Date.now();
  const reqId = makeId('dep');
  const txId = makeId('tx-dep');
  const cleanRef = trxReference.trim().slice(0, 64);
  const cleanNote = note.trim().slice(0, 160);
  const cleanUsername = toAlnumUsername(username);
  const roundedAmount = Math.max(1, Math.round(amountCoins));

  const batch = writeBatch(db);
  batch.set(doc(db, 'depositRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: roundedAmount,
    trxReference: cleanRef,
    note: cleanNote,
    txId,
    status: 'Pending Integration',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'deposit',
    title: 'Deposit Request Saved',
    detail: `${method}${cleanRef ? ` · Ref ${cleanRef}` : ''}${cleanNote ? ` · ${cleanNote}` : ''}`.slice(0, 200),
    amountCoins: roundedAmount,
    eggs: 0,
    method,
    status: 'Pending Integration',
    requestId: reqId,
    trxReference: cleanRef,
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `depositRequests/${reqId}`);
  }

  void notifyAdminActivity({
    activityType: 'Deposit Request Submitted',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: `Rs. ${roundedAmount}`,
    reference: cleanRef || reqId,
    summary: `Deposit via ${method}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
  });
}

export async function submitWithdrawRequest(
  uid: string,
  username: string,
  updatedFarm: FarmState,
  method: PaymentMethod,
  accountHolder: string,
  accountNumber: string,
  amountCoins: number,
  bankDetails?: BankTransferDetails,
) {
  const now = Date.now();
  const reqId = makeId('wd');
  const txId = makeId('tx-wd');
  const isBank = method === 'Bank Transfer';
  const cleanBankHolder = isBank ? (bankDetails?.bankHolderName ?? accountHolder).trim().slice(0, 80) : '';
  const cleanBankName = isBank ? (bankDetails?.bankName ?? '').trim().slice(0, 80) : '';
  const cleanBankAcc = isBank ? (bankDetails?.bankAccountNo ?? accountNumber).trim().slice(0, 40) : '';
  const cleanHolder = (isBank ? cleanBankHolder : accountHolder).trim().slice(0, 80);
  const fullNumber = (isBank ? cleanBankAcc : accountNumber).trim().slice(0, 40);
  const masked = maskAccountReference(fullNumber).slice(0, 32);
  const cleanUsername = toAlnumUsername(username);
  const roundedAmount = Math.round(amountCoins);
  const detailPrefix = cleanBankName ? `${cleanBankName} · ` : '';
  const displayMethod = method === 'Easypaisa (Coming Soon)' ? 'Easypaisa' : method;

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, updatedFarm));

  batch.set(doc(db, 'withdrawRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: roundedAmount,
    accountHolder: cleanHolder,
    accountMasked: masked,
    accountNumber: fullNumber,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    txId,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'withdraw',
    title: 'Pending Withdrawal',
    detail: `${displayMethod} · ${detailPrefix}${cleanHolder} (${masked})`.slice(0, 200),
    amountCoins: -roundedAmount,
    eggs: 0,
    method,
    status: 'Pending Withdrawal',
    requestId: reqId,
    accountHolder: cleanHolder,
    accountMasked: masked,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `withdrawRequests/${reqId}`);
  }

  void notifyAdminActivity({
    activityType: 'Withdrawal Request Submitted',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: `Rs. ${roundedAmount}`,
    reference: reqId,
    summary: `Payout via ${displayMethod} | Holder: ${cleanHolder} | ${cleanBankName ? `Bank: ${cleanBankName} | ` : ''}Account No: ${fullNumber}`.slice(0, 355),
  });
}

export async function submitMarketEggSale(
  uid: string,
  username: string,
  updatedFarm: FarmState,
  storeName: string,
  eggsSold: number,
  pricePerEgg: number,
  payoutAmount: number,
  method: PaymentMethod,
  accountHolder: string,
  accountNumber: string,
  bankDetails?: BankTransferDetails,
) {
  const now = Date.now();
  const reqId = makeId('wd-egg');
  const txId = makeId('tx-sell');
  const isBank = method === 'Bank Transfer';
  const cleanBankHolder = isBank ? (bankDetails?.bankHolderName ?? accountHolder).trim().slice(0, 80) : '';
  const cleanBankName = isBank ? (bankDetails?.bankName ?? '').trim().slice(0, 80) : '';
  const cleanBankAcc = isBank ? (bankDetails?.bankAccountNo ?? accountNumber).trim().slice(0, 40) : '';
  const cleanHolder = (isBank ? cleanBankHolder : accountHolder).trim().slice(0, 80);
  const fullNumber = (isBank ? cleanBankAcc : accountNumber).trim().slice(0, 40);
  const masked = maskAccountReference(fullNumber).slice(0, 32);
  const cleanUsername = toAlnumUsername(username);
  const roundedPayout = Math.round(payoutAmount);
  const roundedEggs = Math.round(eggsSold);
  const roundedUnitPrice = Math.round(pricePerEgg);
  const cleanStoreName = storeName.trim().slice(0, 60);
  const detailPrefix = cleanBankName ? `${cleanBankName} · ` : '';
  const displayMethod = method === 'Easypaisa (Coming Soon)' ? 'Easypaisa' : method;

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, updatedFarm));

  batch.set(doc(db, 'withdrawRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: roundedPayout,
    accountHolder: cleanHolder,
    accountMasked: masked,
    accountNumber: fullNumber,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    storeName: cleanStoreName,
    eggsSold: roundedEggs,
    unitPrice: roundedUnitPrice,
    txId,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'sell',
    title: `Sold to ${cleanStoreName}`.slice(0, 80),
    detail: `${roundedEggs} eggs × Rs. ${roundedUnitPrice}.00 · ${displayMethod} · ${detailPrefix}${cleanHolder} (${masked})`.slice(0, 200),
    amountCoins: roundedPayout,
    eggs: -roundedEggs,
    method,
    status: 'Pending Withdrawal',
    requestId: reqId,
    storeName: cleanStoreName,
    unitPrice: roundedUnitPrice,
    qty: roundedEggs,
    refundStatus: 'none',
    accountHolder: cleanHolder,
    accountMasked: masked,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `withdrawRequests/${reqId}`);
  }

  void notifyAdminActivity({
    activityType: 'Egg Sale & Payout Request',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: `${roundedEggs} egg(s) @ Rs. ${roundedUnitPrice} = Rs. ${roundedPayout}`,
    reference: reqId,
    summary: `Sold ${roundedEggs} egg(s) to ${cleanStoreName} | Method: ${displayMethod} | Holder: ${cleanHolder} | ${cleanBankName ? `Bank: ${cleanBankName} | ` : ''}Account No: ${fullNumber} | Payout: Rs. ${roundedPayout}`.slice(0, 355),
  });
}

export function subscribeBonusTaskClaims(
  uid: string,
  onData: (claimedIds: BonusTaskId[]) => void,
) {
  const path = 'bonusTaskClaims';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const ids: BonusTaskId[] = snap.docs
        .map((d) => String(d.data().taskId || '') as BonusTaskId)
        .filter(
          (id): id is BonusTaskId =>
            id === 'ref-5-eggs' ||
            id === 'ref-20-cash' ||
            id === 'buy-10-hen' ||
            id === 'buy-25-hens',
        );
      onData(Array.from(new Set(ids)));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function claimBonusTask(
  uid: string,
  username: string,
  task: BonusTaskDefinition,
  updatedFarm: FarmState,
): Promise<void> {
  const now = Date.now();
  const claimId = `${uid}__${task.id}`;
  const txId = makeId('tx-task');
  const cleanUsername = toAlnumUsername(username);

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, updatedFarm));

  batch.set(doc(db, 'bonusTaskClaims', claimId), {
    ownerUid: uid,
    username: cleanUsername,
    taskId: task.id,
    taskTitle: task.title.slice(0, 80),
    rewardCoins: Math.round(task.rewardCoins),
    rewardHens: Math.round(task.rewardHens),
    rewardEggs: Math.round(task.rewardEggs),
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'bonus',
    title: `Bonus: ${task.title}`.slice(0, 80),
    detail: `Challenge reward claimed — ${task.rewardLabel}`.slice(0, 200),
    amountCoins: Math.round(task.rewardCoins),
    eggs: Math.round(task.rewardEggs),
    method: '',
    status: 'Completed',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bonusTaskClaims/${claimId}`);
  }

  void notifyAdminActivity({
    activityType: 'Bonus Challenge Claimed',
    actor: 'user',
    username: cleanUsername,
    amountOrQty: task.rewardLabel,
    reference: claimId,
    summary: `${cleanUsername} claimed "${task.title}" (${task.rewardLabel}).`.slice(0, 355),
  });
}
