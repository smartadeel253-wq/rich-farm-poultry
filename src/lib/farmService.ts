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
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  BankTransferDetails,
  CartItem,
  DepositRequestRecord,
  FarmState,
  FarmUserAccount,
  HenOrderRecord,
  PaymentMethod,
  TeamMemberRecord,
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
    // Non-blocking background sync (e.g. if already owned by another UID).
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
  // Add UID suffix if needed to prevent collisions across global members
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
      level: 1,
      createdAt: serverTimestamp(),
    });
    if (refLookup.uplineL2Uid && refLookup.uplineL2Uid !== uid) {
      batch.set(doc(db, 'teamEdges', `L2-${refLookup.uplineL2Uid}-${uid}`), {
        referrerUid: refLookup.uplineL2Uid,
        memberUid: uid,
        memberUsername: alnumUsername,
        referralCode: refLookup.code,
        level: 2,
        createdAt: serverTimestamp(),
      });
    }
    if (refLookup.uplineL3Uid && refLookup.uplineL3Uid !== uid) {
      batch.set(doc(db, 'teamEdges', `L3-${refLookup.uplineL3Uid}-${uid}`), {
        referrerUid: refLookup.uplineL3Uid,
        memberUid: uid,
        memberUsername: alnumUsername,
        referralCode: refLookup.code,
        level: 3,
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

  return {
    uid,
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
    limit(40),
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

export async function submitHenOrderEasypaisa(
  uid: string,
  username: string,
  cart: CartItem[],
  trxReference: string,
  mobileInput: string,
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
    status: 'Pending Easypaisa Verification',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'buy',
    title: `Hen Order #${orderId.slice(-6).toUpperCase()}`,
    detail: `Easypaisa · ${summaryNames}`.slice(0, 200),
    amountCoins: -Math.round(totalAmount),
    eggs: 0,
    method: 'Easypaisa (Coming Soon)',
    status: 'Pending Easypaisa Verification',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `henOrders/${orderId}`);
  }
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

export async function loadTeamSummary(uid: string): Promise<TeamSummary> {
  const path = 'teamEdges';
  try {
    const q = query(collection(db, path), where('referrerUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    let level1 = 0;
    let level2 = 0;
    let level3 = 0;
    const members: TeamMemberRecord[] = snap.docs
      .map((d) => {
        const data = d.data();
        const lvl = (data.level === 2 ? 2 : data.level === 3 ? 3 : 1) as 1 | 2 | 3;
        if (lvl === 1) level1 += 1;
        else if (lvl === 2) level2 += 1;
        else level3 += 1;
        return {
          id: d.id,
          memberUsername: String(data.memberUsername || 'Member'),
          level: lvl,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { level1, level2, level3, members };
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

  const batch = writeBatch(db);
  batch.set(doc(db, 'depositRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: Math.round(amountCoins),
    trxReference: cleanRef,
    note: cleanNote,
    status: 'Pending Integration',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'deposit',
    title: 'Deposit Request Saved',
    detail: `${method}${cleanRef ? ` · Ref ${cleanRef}` : ' · Easypaisa placeholder'}`.slice(0, 200),
    amountCoins: 0,
    eggs: 0,
    method,
    status: 'Pending Integration',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `depositRequests/${reqId}`);
  }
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
  const masked = maskAccountReference(isBank ? cleanBankAcc : accountNumber).slice(0, 32);
  const cleanUsername = toAlnumUsername(username);
  const roundedAmount = Math.round(amountCoins);
  const detailPrefix = cleanBankName ? `${cleanBankName} · ` : '';

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, updatedFarm));

  batch.set(doc(db, 'withdrawRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: roundedAmount,
    accountHolder: cleanHolder,
    accountMasked: masked,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'withdraw',
    title: 'Pending Withdrawal',
    detail: `${method} · ${detailPrefix}${cleanHolder} (${masked})`.slice(0, 200),
    amountCoins: -roundedAmount,
    eggs: 0,
    method,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `withdrawRequests/${reqId}`);
  }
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
  const masked = maskAccountReference(isBank ? cleanBankAcc : accountNumber).slice(0, 32);
  const cleanUsername = toAlnumUsername(username);
  const roundedPayout = Math.round(payoutAmount);
  const roundedEggs = Math.round(eggsSold);
  const detailPrefix = cleanBankName ? `${cleanBankName} · ` : '';

  const batch = writeBatch(db);
  batch.update(doc(db, 'farms', uid), compactFarmDoc(uid, updatedFarm));

  batch.set(doc(db, 'withdrawRequests', reqId), {
    ownerUid: uid,
    username: cleanUsername,
    method,
    amountCoins: roundedPayout,
    accountHolder: cleanHolder,
    accountMasked: masked,
    bankHolderName: cleanBankHolder,
    bankName: cleanBankName,
    bankAccountNo: cleanBankAcc,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'farms', uid, 'transactions', txId), {
    ownerUid: uid,
    type: 'sell',
    title: `Sold to ${storeName}`.slice(0, 80),
    detail: `${roundedEggs} eggs × Rs. ${pricePerEgg}.00 · ${detailPrefix}${cleanHolder} (${masked})`.slice(0, 200),
    amountCoins: roundedPayout,
    eggs: -roundedEggs,
    method,
    status: 'Pending Withdrawal',
    timestampMs: now,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `withdrawRequests/${reqId}`);
  }
}
