export type HenBreedId = 'classic-white' | 'golden-layer' | 'brahma-queen' | 'alpha-royal';

export type PaymentMethod = 'Easypaisa (Coming Soon)' | 'JazzCash' | 'Bank Transfer';

export type TransactionType = 'buy' | 'sell' | 'deposit' | 'withdraw' | 'feed' | 'bonus' | 'collect';

export type TransactionStatus =
  | 'Completed'
  | 'Pending Review'
  | 'Pending Withdrawal'
  | 'Pending Integration'
  | 'Pending Easypaisa Verification'
  | 'Approved'
  | 'Paid'
  | 'Rejected'
  | 'Cancelled'
  | 'Refund Requested'
  | 'Refunded'
  | 'Refund Rejected';

export type EggStoreId = 'village-mart' | 'city-fresh' | 'chief-wholesale';

export interface EggStore {
  id: EggStoreId;
  name: string;
  tagline: string;
  pricePerEgg: number;
  minEggs: number;
  badge: string;
  surfaceClass: string;
  textClass: string;
}

export interface CartItem {
  breedId: HenBreedId;
  name: string;
  unitPrice: number;
  qty: number;
  imageUrl: string;
}

export interface HenOrderRecord {
  id: string;
  ownerUid: string;
  username: string;
  items: { breedId: HenBreedId; name: string; unitPrice: number; qty: number }[];
  totalQty: number;
  totalAmount: number;
  paymentMethod: 'Easypaisa';
  trxReference: string;
  mobileHint: string;
  txId?: string;
  proofId?: string;
  status: 'Pending Easypaisa Verification' | 'Paid' | 'Cancelled';
  timestampMs: number;
}

export interface PaymentProofRecord {
  id: string;
  orderId: string;
  ownerUid: string;
  username: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  timestampMs: number;
}

export interface RefundRequestRecord {
  id: string;
  ownerUid: string;
  username: string;
  txId: string;
  txTitle: string;
  eggsCount: number;
  amountCoins: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  timestampMs: number;
}

export interface AdminActivityLogRecord {
  id: string;
  activityType: string;
  actor: 'user' | 'admin' | 'system';
  username: string;
  userContact?: string;
  amountOrQty?: string;
  reference?: string;
  summary: string;
  emailStatus?: 'sent' | 'unconfigured' | 'failed';
  timestampMs: number;
}

export interface HenBreed {
  id: HenBreedId;
  name: string;
  tagline: string;
  costCoins: number;
  eggsPerCollect: number;
  eggType: string;
  careNote: string;
  imageUrl: string;
  accentClass: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: number;
  message: string;
  deltaCoins?: number;
  deltaEggs?: number;
}

export interface TransactionEntry {
  id: string;
  type: TransactionType;
  timestamp: number;
  title: string;
  detail: string;
  amountCoins: number;
  eggs?: number;
  method?: PaymentMethod | '';
  status: TransactionStatus;
  orderId?: string;
  requestId?: string;
  proofId?: string;
  refundId?: string;
  refundStatus?: 'none' | 'Pending' | 'Approved' | 'Rejected';
  unitPrice?: number;
  qty?: number;
  storeName?: string;
  trxReference?: string;
  accountHolder?: string;
  accountMasked?: string;
  bankHolderName?: string;
  bankName?: string;
  bankAccountNo?: string;
}

export interface DepositRequestRecord {
  id: string;
  ownerUid: string;
  username: string;
  method: PaymentMethod;
  amountCoins: number;
  trxReference: string;
  note: string;
  txId?: string;
  proofId?: string;
  status: 'Pending Integration' | 'Approved' | 'Rejected';
  timestampMs: number;
}

export interface BankTransferDetails {
  bankHolderName: string;
  bankName: string;
  bankAccountNo: string;
}

export interface WithdrawRequestRecord {
  id: string;
  ownerUid: string;
  username: string;
  method: PaymentMethod;
  amountCoins: number;
  accountHolder: string;
  accountMasked: string;
  bankHolderName?: string;
  bankName?: string;
  bankAccountNo?: string;
  accountNumber?: string;
  storeName?: string;
  eggsSold?: number;
  unitPrice?: number;
  txId?: string;
  status: 'Pending Withdrawal' | 'Pending Review' | 'Approved' | 'Rejected';
  timestampMs: number;
}

export interface TeamPurchaseDetail {
  orderId: string;
  dateMs: number;
  qty: number;
  amountRs: number;
  status: string;
}

export interface TeamMemberRecord {
  id: string;
  memberUid?: string;
  memberUsername: string;
  level: 1 | 2 | 3;
  createdAtMs: number;
  referralCode?: string;
  parentUid?: string;
  parentUsername?: string;
  totalHensPurchased?: number;
  totalSpentRs?: number;
  bonusEggsGenerated?: number;
  purchases?: TeamPurchaseDetail[];
}

export interface TeamSummary {
  level1: number;
  level2: number;
  level3: number;
  totalBonusEggs?: number;
  members: TeamMemberRecord[];
}

export interface FarmState {
  coins: number;
  withdrawableCoins: number;
  eggBasket: number;
  pendingEggs: number;
  totalEggsCollected: number;
  referralEggsEarned?: number;
  totalEarnedCoins: number;
  totalWithdrawnCoins: number;
  pendingWithdrawCoins: number;
  happiness: number; // 0..100
  feedCount: number;
  waterRefreshes: number;
  ownedHens: Record<HenBreedId, number>;
  lastCollectedAt: number;
  lastFedAt: number;
  lastCheckInDay: string | null;
  activity: ActivityEntry[];
  transactions: TransactionEntry[];
}

export type UserAccountStatus = 'active' | 'suspended' | 'blocked';

export interface FarmUserAccount {
  uid?: string;
  fullName?: string;
  email?: string;
  username: string;
  usernameKey: string;
  whatsapp: string;
  passwordDigest: string;
  createdAt: number;
  referralCode: string;
  referredByCode?: string;
  referredByUid?: string;
  lastLoginAt?: number;
  loginCount?: number;
  accountStatus?: UserAccountStatus;
  statusNote?: string;
}

export interface SavedDeviceAccount {
  username: string;
  usernameKey: string;
  whatsapp?: string;
  email?: string;
  savedAt: number;
  expiresAt: number;
}

export const ADMIN_EMAIL = 'richpoultryfarm33@gmail.com';
export const SITE_NAME = 'Rich Poultry Farm';
export const SITE_DOMAIN = 'richpoultryfarm.com';
export const SITE_URL = `https://${SITE_DOMAIN}`;
export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb9r7Dn6mYPK20ROIi12';

export interface AppSettings {
  henPriceRs: number;
  dailyEggsPerHen: number;
  referEggsBonus: number;
  easyPaisaAccountName: string;
  easyPaisaAccountNumber: string;
  ceoWhatsappNumber: string;
  whatsappChannelUrl: string;
  bankHolderName?: string;
  bankName?: string;
  bankAccountNo?: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  henPriceRs: 500,
  dailyEggsPerHen: 1,
  referEggsBonus: 2,
  easyPaisaAccountName: 'Account Name (Placeholder)',
  easyPaisaAccountNumber: '03XX-XXXXXXX',
  ceoWhatsappNumber: '923358852782',
  whatsappChannelUrl: WHATSAPP_CHANNEL_URL,
  bankHolderName: '',
  bankName: '',
  bankAccountNo: '',
};

export const FARMI_HEN_PLAN = {
  breedId: 'classic-white' as HenBreedId,
  name: 'FARMI HEN',
  priceRs: 500,
  dailyEggs: 1,
  referEggs: 2,
  durationDays: 300,
  imageUrl: '/src/assets/images/farmi_white_hen_1797678620484.jpg',
};

export const EASYPAISA_PLACEHOLDER = {
  provider: 'EasyPaisa',
  accountName: 'Account Name (Placeholder)',
  accountNumber: '03XX-XXXXXXX',
  note: 'Placeholder EasyPaisa account details — will be updated later.',
};

export const CONTACT_PLACEHOLDERS = {
  adminWhatsappDisplay: '+92 335 8852782',
  adminWhatsappNumber: '923358852782',
  ceoName: 'CEO Admin',
  ceoWhatsappDisplay: '+92 335 8852782',
  ceoWhatsappNumber: '923358852782',
  whatsappGroupUrl: 'https://whatsapp.com/channel/0029Vb9r7Dn6mYPK20ROIi12',
  whatsappChannelUrl: WHATSAPP_CHANNEL_URL,
};

export interface CertificateSlot {
  id: 'fbr' | 'secp';
  title: string;
  subtitle: string;
  imageUrl: string;
}

export const CERTIFICATE_SLOTS: CertificateSlot[] = [
  {
    id: 'fbr',
    title: 'FBR Certificate',
    subtitle: 'Place fbr.png inside public/certificates/ to display it here.',
    imageUrl: '/certificates/fbr.png',
  },
  {
    id: 'secp',
    title: 'SECP Certificate',
    subtitle: 'Place secp.jpg inside public/certificates/ to display it here.',
    imageUrl: '/certificates/secp.jpg',
  },
];

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function formatEggCountdown(now = Date.now()): string {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((next - now) / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatCycleCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return 'Ready!';
  const diffSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const STARTER_COINS = 0;
export const EGG_VALUE_COINS = 12;
export const FEED_COST_COINS = 15;
export const DAILY_BONUS_COINS = 50;
export const MIN_DEPOSIT_COINS = 1;
export const MAX_DEPOSIT_COINS = 100000000;
export const MIN_WITHDRAW_COINS = 1;
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
export const REFERRAL_L1_EGGS_PER_HEN = 2;
export const REFERRAL_L2_EGGS_PER_HEN = 1;

export function computeReferralBonuses(
  henQty: number,
  directEggsPerHen = REFERRAL_L1_EGGS_PER_HEN,
  secondLevelEggsPerHen = REFERRAL_L2_EGGS_PER_HEN,
): { l1Eggs: number; l2Eggs: number } {
  const qty = Math.max(0, Math.floor(Number.isFinite(henQty) ? henQty : 0));
  const dRate = Math.max(0, Math.floor(directEggsPerHen));
  const l2Rate = Math.max(0, Math.floor(secondLevelEggsPerHen));
  return {
    l1Eggs: qty * dRate,
    l2Eggs: qty * l2Rate,
  };
}

export type BonusTaskId = 'ref-5-eggs' | 'ref-20-cash' | 'buy-10-hen' | 'buy-25-hens';

export interface BonusTaskDefinition {
  id: BonusTaskId;
  category: 'referral' | 'flock';
  title: string;
  description: string;
  target: number;
  unitLabel: string;
  rewardLabel: string;
  rewardCoins: number;
  rewardHens: number;
  rewardEggs: number;
}

export const BONUS_TASKS: readonly BonusTaskDefinition[] = [
  {
    id: 'ref-20-cash',
    category: 'referral',
    title: '20 Valid Referrals Challenge',
    description: 'Invite 20 direct members who each buy at least 1 hen to earn an instant Rs. 1,000 bonus.',
    target: 20,
    unitLabel: 'valid referrals',
    rewardLabel: 'Rs. 1,000 Cash Bonus',
    rewardCoins: 1000,
    rewardHens: 0,
    rewardEggs: 0,
  },
  {
    id: 'ref-5-eggs',
    category: 'referral',
    title: '5 Valid Referrals Starter',
    description: 'Bring 5 direct referrals who buy at least 1 hen to unlock 10 extra bonus eggs.',
    target: 5,
    unitLabel: 'valid referrals',
    rewardLabel: '+10 Bonus Eggs',
    rewardCoins: 0,
    rewardHens: 0,
    rewardEggs: 10,
  },
  {
    id: 'buy-10-hen',
    category: 'flock',
    title: 'Buy 10 Hens — Get 1 Free',
    description: 'Own 10 active hens in your flock and claim 1 free Farmi Hen plus 1 starter egg.',
    target: 10,
    unitLabel: 'active hens',
    rewardLabel: '1 Free Hen (+1 Egg)',
    rewardCoins: 0,
    rewardHens: 1,
    rewardEggs: 1,
  },
  {
    id: 'buy-25-hens',
    category: 'flock',
    title: 'Flock Leader (25 Hens)',
    description: 'Grow your active flock to 25 hens to receive 3 free Farmi Hens plus 3 starter eggs.',
    target: 25,
    unitLabel: 'active hens',
    rewardLabel: '3 Free Hens (+3 Eggs)',
    rewardCoins: 0,
    rewardHens: 3,
    rewardEggs: 3,
  },
] as const;

export function getValidReferralCount(teamSummary: TeamSummary): number {
  return teamSummary.members.filter((m) => m.level === 1 && (m.totalHensPurchased || 0) > 0).length;
}

export function computeBonusTaskProgress(
  task: BonusTaskDefinition,
  teamSummary: TeamSummary,
  farm: FarmState,
): { current: number; target: number; pct: number; eligible: boolean } {
  const current =
    task.category === 'referral' ? getValidReferralCount(teamSummary) : getTotalHens(farm);
  const clamped = Math.min(task.target, Math.max(0, current));
  return {
    current,
    target: task.target,
    pct: task.target > 0 ? Math.round((clamped / task.target) * 100) : 0,
    eligible: current >= task.target,
  };
}

export function applyBonusTaskReward(
  state: FarmState,
  task: BonusTaskDefinition,
  now = Date.now(),
): FarmState {
  const hadHensBefore = getTotalHens(state) > 0;
  const nextCoins = state.coins + task.rewardCoins;
  const nextEggs = state.eggBasket + task.rewardEggs;
  const nextEarned = state.totalEarnedCoins + task.rewardCoins;
  const nextHens =
    task.rewardHens > 0
      ? {
          ...state.ownedHens,
          'classic-white': (state.ownedHens['classic-white'] || 0) + task.rewardHens,
        }
      : state.ownedHens;

  return {
    ...state,
    coins: nextCoins,
    eggBasket: nextEggs,
    totalEarnedCoins: nextEarned,
    ownedHens: nextHens,
    lastCollectedAt: !hadHensBefore && task.rewardHens > 0 ? now : state.lastCollectedAt,
    activity: [
      {
        id: `act-task-${task.id}-${now}`,
        timestamp: now,
        message: `Claimed challenge reward: ${task.title} (${task.rewardLabel}).`,
        deltaCoins: task.rewardCoins || undefined,
        deltaEggs: task.rewardEggs || undefined,
      },
      ...state.activity,
    ].slice(0, 20),
  };
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Easypaisa (Coming Soon)',
  'JazzCash',
  'Bank Transfer',
];

export const PAKISTAN_TOP_BANKS: readonly string[] = [
  'Habib Bank Limited (HBL)',
  'Meezan Bank',
  'National Bank of Pakistan (NBP)',
  'United Bank Limited (UBL)',
  'MCB Bank Limited (MCB)',
  'Allied Bank Limited (ABL)',
  'Bank Alfalah',
  'Faysal Bank',
  'Askari Bank',
  'Standard Chartered Bank Pakistan',
] as const;

export type MarketPayoutMethod = 'EasyPaisa' | 'Bank Transfer' | 'JazzCash';

export interface MarketStore {
  id: string;
  name: string;
  pricePerEgg: number;
  minEggs: number;
  maxEggs: number;
  awningTone: 'teal' | 'orange' | 'green';
}

export const EGG_MARKET_STORES: MarketStore[] = [
  { id: 'fresh-eggs-hub', name: 'Fresh Valley Eggs', pricePerEgg: 25, minEggs: 1, maxEggs: 1000000, awningTone: 'teal' },
  { id: 'green-valley-mart', name: 'Prime Harvest Egg Mart', pricePerEgg: 30, minEggs: 1, maxEggs: 1000000, awningTone: 'green' },
  { id: 'golden-poultry-store', name: 'Golden Crest Poultry Traders', pricePerEgg: 35, minEggs: 1, maxEggs: 1000000, awningTone: 'orange' },
  { id: 'rich-traders', name: 'Rich Traders', pricePerEgg: 40, minEggs: 1, maxEggs: 1000000, awningTone: 'teal' },
];

export function sellEggsAndWithdrawMarket(
  state: FarmState,
  storeId: string,
  quantity: number,
  payoutMethod: MarketPayoutMethod,
  accountHolder: string,
  accountNumber: string,
  now = Date.now(),
  bankDetails?: BankTransferDetails,
): {
  ok: boolean;
  error?: string;
  sold: number;
  payout: number;
  storeName: string;
  state: FarmState;
} {
  const store = EGG_MARKET_STORES.find((s) => s.id === storeId);
  if (!store) {
    return { ok: false, error: 'Selected market store not found.', sold: 0, payout: 0, storeName: '', state };
  }
  if (state.eggBasket <= 0) {
    return {
      ok: false,
      error: 'No eggs available in your basket. Collect eggs from My Farm first.',
      sold: 0,
      payout: 0,
      storeName: store.name,
      state,
    };
  }
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < store.minEggs) {
    return {
      ok: false,
      error: `Minimum quantity for ${store.name} is ${store.minEggs} egg(s).`,
      sold: 0,
      payout: 0,
      storeName: store.name,
      state,
    };
  }
  if (qty > Math.min(state.eggBasket, store.maxEggs)) {
    return {
      ok: false,
      error: `You can sell up to ${Math.min(state.eggBasket, store.maxEggs)} eggs here.`,
      sold: 0,
      payout: 0,
      storeName: store.name,
      state,
    };
  }
  const effectiveHolder =
    payoutMethod === 'Bank Transfer' ? (bankDetails?.bankHolderName ?? accountHolder).trim() : accountHolder.trim();
  const effectiveNumber =
    payoutMethod === 'Bank Transfer' ? (bankDetails?.bankAccountNo ?? accountNumber).trim() : accountNumber.trim();
  const effectiveBankName =
    payoutMethod === 'Bank Transfer' ? (bankDetails?.bankName ?? '').trim() : '';

  if (payoutMethod === 'Bank Transfer') {
    if (effectiveHolder.length < 2) {
      return { ok: false, error: 'Please enter the Bank Holder Name.', sold: 0, payout: 0, storeName: store.name, state };
    }
    if (effectiveBankName.length < 2) {
      return { ok: false, error: 'Please enter the Bank Name.', sold: 0, payout: 0, storeName: store.name, state };
    }
    if (effectiveNumber.replace(/[\s\-]/g, '').length < 4) {
      return { ok: false, error: 'Please enter a valid Bank Account Number.', sold: 0, payout: 0, storeName: store.name, state };
    }
  } else {
    if (effectiveHolder.length < 2) {
      return { ok: false, error: 'Please enter the Account Holder Name.', sold: 0, payout: 0, storeName: store.name, state };
    }
    const cleanDigits = effectiveNumber.replace(/[\s\-]/g, '');
    if (cleanDigits.length < 4) {
      return { ok: false, error: 'Please enter a valid Account Number.', sold: 0, payout: 0, storeName: store.name, state };
    }
  }
  const payout = qty * store.pricePerEgg;
  const mappedMethod: PaymentMethod =
    payoutMethod === 'EasyPaisa'
      ? 'Easypaisa (Coming Soon)'
      : payoutMethod === 'JazzCash'
        ? 'JazzCash'
        : 'Bank Transfer';
  const masked = maskAccountReference(effectiveNumber);
  const bankLabel = effectiveBankName ? `${effectiveBankName} · ` : '';
  const next: FarmState = {
    ...state,
    eggBasket: state.eggBasket - qty,
    totalEarnedCoins: state.totalEarnedCoins + payout,
    totalWithdrawnCoins: state.totalWithdrawnCoins + payout,
    pendingWithdrawCoins: state.pendingWithdrawCoins + payout,
    activity: [
      {
        id: `act-${now}-${Math.floor(Math.random() * 10000)}`,
        timestamp: now,
        message: `Sold ${qty} egg(s) to ${store.name} for Rs. ${payout.toFixed(2)} (${payoutMethod}).`,
        deltaCoins: payout,
        deltaEggs: -qty,
      },
      ...state.activity,
    ].slice(0, 20),
    transactions: [
      {
        id: `tx-${now}-${Math.floor(Math.random() * 10000)}`,
        type: 'sell' as const,
        timestamp: now,
        title: `Sold to ${store.name}`,
        detail: `${qty} eggs × Rs. ${store.pricePerEgg}.00 · ${payoutMethod} (${bankLabel}${masked})`,
        amountCoins: payout,
        eggs: -qty,
        method: mappedMethod,
        status: 'Pending Withdrawal' as const,
      },
      ...state.transactions,
    ].slice(0, 40),
  };
  return { ok: true, sold: qty, payout, storeName: store.name, state: next };
}

export const HEN_BREEDS: HenBreed[] = [
  {
    id: 'classic-white',
    name: 'Classic White Hen',
    tagline: 'Dependable daily layer for every sunny coop.',
    costCoins: 100,
    eggsPerCollect: 2,
    eggType: 'Cream Farm Eggs',
    careNote: 'Thrives on morning grain scatter and fresh sunlit straw.',
    imageUrl: '/src/assets/images/farmi_white_hen_1797678620484.jpg',
    accentClass: 'surface-amber',
  },
  {
    id: 'golden-layer',
    name: 'Golden Layer Hen',
    tagline: 'Hardy heritage breed producing rich golden yolks.',
    costCoins: 220,
    eggsPerCollect: 4,
    eggType: 'Golden Meadow Eggs',
    careNote: 'Loves free-range grass runs and leafy green treats.',
    imageUrl: '/src/assets/images/hen_golden_layer_1797678620488.jpg',
    accentClass: 'surface-green',
  },
  {
    id: 'brahma-queen',
    name: 'Brahma Queen',
    tagline: 'Calm feathered beauty with generous basket yields.',
    costCoins: 380,
    eggsPerCollect: 7,
    eggType: 'Large Brown Eggs',
    careNote: 'Prefers roomy nest boxes and extra dry bedding.',
    imageUrl: '/src/assets/images/hen_brahma_queen_1797678620544.jpg',
    accentClass: 'surface-amber',
  },
  {
    id: 'alpha-royal',
    name: 'Rich Royal Hen',
    tagline: 'Prize emerald-laced flock leader with peak harvests.',
    costCoins: 600,
    eggsPerCollect: 12,
    eggType: 'Rich Heritage Eggs',
    careNote: 'Flourishes with clean spring water and balanced mash.',
    imageUrl: '/src/assets/images/hen_alpha_royal_1797678620999.jpg',
    accentClass: 'surface-teal',
  },
];

export function getBreedById(id: HenBreedId): HenBreed | undefined {
  return HEN_BREEDS.find((b) => b.id === id);
}

export function validateUsername(raw: string): { valid: boolean; error?: string; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a username.', normalized: '' };
  }
  if (trimmed.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters.', normalized: trimmed };
  }
  if (trimmed.length > 20) {
    return { valid: false, error: 'Username must be 20 characters or fewer.', normalized: trimmed };
  }
  if (!/^[a-zA-Z0-9]+$/.test(trimmed)) {
    return { valid: false, error: 'Letters and numbers only. No spaces or symbols.', normalized: trimmed };
  }
  return { valid: true, normalized: trimmed };
}

export function validateFullName(raw: string): { valid: boolean; error?: string; normalized: string } {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) {
    return { valid: false, error: 'Please enter your name.', normalized: '' };
  }
  if (collapsed.length < 3) {
    return { valid: false, error: 'Name must be at least 3 characters.', normalized: collapsed };
  }
  if (collapsed.length > 20) {
    return { valid: false, error: 'Name must be 20 characters or fewer.', normalized: collapsed };
  }
  if (!/^[a-zA-Z0-9 ]+$/.test(collapsed)) {
    return { valid: false, error: 'Use letters, numbers, and spaces only.', normalized: collapsed };
  }
  const alnum = collapsed.replace(/\s+/g, '');
  if (alnum.length < 3) {
    return { valid: false, error: 'Name must include at least 3 letters or numbers.', normalized: collapsed };
  }
  return { valid: true, normalized: collapsed };
}

export function normalizeWhatsappDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('03') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits;
}

export function whatsappToAuthEmail(raw: string): string {
  const digits = normalizeWhatsappDigits(raw);
  return `wa${digits}@users.${SITE_DOMAIN}`;
}

export function toAlnumUsername(raw: string, fallback = 'Member'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
  if (cleaned.length >= 3) return cleaned;
  return `${cleaned}${fallback}`.slice(0, 20);
}

export function validateWhatsApp(raw: string): { valid: boolean; error?: string; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter your WhatsApp number.', normalized: '' };
  }
  const digitsOnly = trimmed.replace(/[\s\-()+]/g, '');
  if (!/^\d{7,15}$/.test(digitsOnly)) {
    return { valid: false, error: 'Enter a valid WhatsApp number (7 to 15 digits).', normalized: trimmed };
  }
  return { valid: true, normalized: trimmed };
}

export function validatePassword(raw: string): { valid: boolean; error?: string } {
  if (!raw) {
    return { valid: false, error: 'Please enter a password.' };
  }
  if (raw.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters.' };
  }
  return { valid: true };
}

export function validateProfileFullName(raw: string): {
  valid: boolean;
  error?: string;
  normalized: string;
} {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) {
    return { valid: false, error: 'Please enter your name.', normalized: '' };
  }
  if (collapsed.length > 40) {
    return { valid: false, error: 'Name must be 40 characters or fewer.', normalized: collapsed };
  }
  if (!/^[a-zA-Z0-9 .'-]+$/.test(collapsed)) {
    return {
      valid: false,
      error: "Use letters, numbers, spaces, dots, hyphens, or apostrophes only.",
      normalized: collapsed,
    };
  }
  return { valid: true, normalized: collapsed };
}

export function validateEmailOptional(raw: string): {
  valid: boolean;
  error?: string;
  normalized: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  if (trimmed.length > 120) {
    return { valid: false, error: 'Email must be 120 characters or fewer.', normalized: trimmed };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid email address.', normalized: trimmed };
  }
  return { valid: true, normalized: trimmed.toLowerCase() };
}

export function isSyntheticAuthEmail(email?: string): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return lower.endsWith('@users.richpoultryfarm.com') || lower.endsWith('@richpoultryfarm.com');
}

// Lightweight non-reversible local digest for demo account storage in browser localStorage.
export function computeLocalDigest(usernameKey: string, password: string): string {
  const input = `rich-farm::${usernameKey}::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function sanitizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 24);
  return cleaned.length >= 5 ? cleaned : '';
}

export function generateReferralCode(username: string): string {
  const clean = username.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'RICH';
  let sum = 0;
  for (let i = 0; i < username.length; i++) {
    sum = (sum + username.charCodeAt(i) * (i + 3)) % 9000;
  }
  return `${clean}-${1000 + sum}`;
}

export function getActiveReferralOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (/^https?:\/\//i.test(origin)) {
      return origin.replace(/\/+$/, '');
    }
  }
  return SITE_URL;
}

export function buildReferralUrl(referralCode: string, origin?: string): string {
  const code = sanitizeReferralCode(referralCode) || referralCode.trim();
  const base =
    origin && /^https?:\/\//i.test(origin.trim())
      ? origin.trim().replace(/\/+$/, '')
      : `https://${SITE_DOMAIN}`;
  return `${base}/user/register?ref=${encodeURIComponent(code)}`;
}

export function formatDayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function createInitialFarmState(now = Date.now()): FarmState {
  return {
    coins: 0,
    withdrawableCoins: 0,
    eggBasket: 0,
    pendingEggs: 0,
    totalEggsCollected: 0,
    referralEggsEarned: 0,
    totalEarnedCoins: 0,
    totalWithdrawnCoins: 0,
    pendingWithdrawCoins: 0,
    happiness: 100,
    feedCount: 0,
    waterRefreshes: 0,
    ownedHens: {
      'classic-white': 0,
      'golden-layer': 0,
      'brahma-queen': 0,
      'alpha-royal': 0,
    },
    lastCollectedAt: now,
    lastFedAt: now,
    lastCheckInDay: null,
    activity: [
      {
        id: `init-${now}`,
        timestamp: now,
        message: 'Account created. Deposit or invite referrals to acquire hens & eggs.',
      },
    ],
    transactions: [
      {
        id: `tx-init-${now}`,
        type: 'bonus',
        timestamp: now,
        title: 'Account Created',
        detail: 'Deposit or invite referrals to acquire hens & eggs',
        amountCoins: 0,
        status: 'Completed',
      },
    ],
  };
}

export function ensureFarmDefaults(raw: Partial<FarmState> & { ownedHens: Record<HenBreedId, number> }): FarmState {
  const base = createInitialFarmState();
  return {
    ...base,
    ...raw,
    withdrawableCoins: typeof raw.withdrawableCoins === 'number' ? raw.withdrawableCoins : 0,
    totalEarnedCoins: typeof raw.totalEarnedCoins === 'number' ? raw.totalEarnedCoins : base.totalEarnedCoins,
    totalWithdrawnCoins: typeof raw.totalWithdrawnCoins === 'number' ? raw.totalWithdrawnCoins : 0,
    pendingWithdrawCoins: typeof raw.pendingWithdrawCoins === 'number' ? raw.pendingWithdrawCoins : 0,
    lastCheckInDay: raw.lastCheckInDay ?? null,
    transactions: Array.isArray(raw.transactions) ? raw.transactions : base.transactions,
    activity: Array.isArray(raw.activity) ? raw.activity : base.activity,
  };
}

export function getTotalHens(state: FarmState): number {
  return Object.values(state.ownedHens).reduce((acc, count) => acc + count, 0);
}

export function getBaseEggYield(state: FarmState): number {
  return HEN_BREEDS.reduce((total, breed) => {
    const qty = state.ownedHens[breed.id] || 0;
    return total + qty * breed.eggsPerCollect;
  }, 0);
}

export function getHappinessMultiplier(happiness: number): number {
  if (happiness >= 90) return 1.25;
  if (happiness >= 70) return 1.0;
  if (happiness >= 40) return 0.75;
  return 0.5;
}

export function getEffectiveEggYield(state: FarmState): number {
  const base = getBaseEggYield(state);
  if (base === 0) return 0;
  return Math.max(1, Math.round(base * getHappinessMultiplier(state.happiness)));
}

export function computeDueEggsFromCycle(
  state: FarmState,
  dailyEggsPerHen = FARMI_HEN_PLAN.dailyEggs,
  now = Date.now(),
): {
  dueEggs: number;
  collectableEggs: number;
  cycleEggs: number;
  remainingMs: number;
  nextDropMs: number;
  completedCycles: number;
} {
  const totalHens = getTotalHens(state);
  const manualPending = Math.max(0, Math.floor(state.pendingEggs || 0));
  if (totalHens === 0) {
    return {
      dueEggs: manualPending,
      collectableEggs: manualPending,
      cycleEggs: 0,
      remainingMs: 0,
      nextDropMs: 0,
      completedCycles: 0,
    };
  }
  const anchor = state.lastCollectedAt > 0 ? state.lastCollectedAt : now;
  const elapsed = Math.max(0, now - anchor);
  const completedCycles = Math.floor(elapsed / ONE_DAY_MS);
  const perHen = Math.max(0, dailyEggsPerHen);
  const cycleEggs = completedCycles * totalHens * perHen;
  // Requirement #13: 1 active hen with countdown started displays 1 egg due (2 hens = 2, 5 = 5, etc.).
  const activeCountdownDue = Math.max(1, completedCycles) * totalHens * perHen;
  const remainingMs = completedCycles > 0 ? 0 : Math.max(0, ONE_DAY_MS - elapsed);
  const nextDropMs = Math.max(1000, ONE_DAY_MS - (elapsed % ONE_DAY_MS));
  return {
    dueEggs: manualPending + activeCountdownDue,
    collectableEggs: manualPending + cycleEggs,
    cycleEggs,
    remainingMs,
    nextDropMs,
    completedCycles,
  };
}

function appendActivity(
  state: FarmState,
  entry: Omit<ActivityEntry, 'id' | 'timestamp'>,
  now: number,
): ActivityEntry[] {
  const next: ActivityEntry = {
    id: `act-${now}-${Math.floor(Math.random() * 10000)}`,
    timestamp: now,
    ...entry,
  };
  return [next, ...state.activity].slice(0, 20);
}

function appendTransaction(
  state: FarmState,
  tx: Omit<TransactionEntry, 'id' | 'timestamp'>,
  now: number,
): TransactionEntry[] {
  const next: TransactionEntry = {
    id: `tx-${now}-${Math.floor(Math.random() * 10000)}`,
    timestamp: now,
    ...tx,
  };
  return [next, ...state.transactions].slice(0, 40);
}

export function buyHen(
  state: FarmState,
  breedId: HenBreedId,
  quantity = 1,
  now = Date.now(),
): { ok: boolean; error?: string; state: FarmState } {
  const breed = getBreedById(breedId);
  if (!breed) {
    return { ok: false, error: 'Selected hen breed was not found.', state };
  }
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false, error: 'Please enter a valid quantity of at least 1 hen.', state };
  }
  const totalCost = breed.costCoins * qty;
  if (state.coins < totalCost) {
    return {
      ok: false,
      error: `Not enough Demo Coins. You need ${totalCost} coins for ${qty} ${breed.name}.`,
      state,
    };
  }
  const next: FarmState = {
    ...state,
    coins: state.coins - totalCost,
    eggBasket: state.eggBasket + qty,
    totalEggsCollected: state.totalEggsCollected + qty,
    lastCollectedAt: now,
    ownedHens: {
      ...state.ownedHens,
      [breedId]: (state.ownedHens[breedId] || 0) + qty,
    },
    activity: appendActivity(
      state,
      {
        message: `Bought ${qty} ${breed.name}${qty > 1 ? 's' : ''} (+${qty} starter ${qty === 1 ? 'egg' : 'eggs'} credited).`,
        deltaCoins: -totalCost,
        deltaEggs: qty,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'buy',
        title: `Bought ${breed.name}`,
        detail: `${qty} × ${breed.costCoins} Coins · +${qty} starter ${qty === 1 ? 'egg' : 'eggs'}`,
        amountCoins: -totalCost,
        eggs: qty,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function collectEggs(
  state: FarmState,
  now = Date.now(),
  dailyEggsPerHen = FARMI_HEN_PLAN.dailyEggs,
): { ok: boolean; collected: number; error?: string; state: FarmState } {
  const totalHens = getTotalHens(state);
  const { collectableEggs, dueEggs, remainingMs } = computeDueEggsFromCycle(state, dailyEggsPerHen, now);
  if (totalHens === 0 && collectableEggs === 0) {
    return {
      ok: false,
      collected: 0,
      error: 'Buy a Farmi Hen first to start collecting eggs.',
      state,
    };
  }
  if (collectableEggs <= 0) {
    return {
      ok: false,
      collected: 0,
      error: `${dueEggs} ${dueEggs === 1 ? 'egg is' : 'eggs are'} due in this 24h cycle. Collect in ${formatCycleCountdown(remainingMs)}.`,
      state,
    };
  }
  const next: FarmState = {
    ...state,
    eggBasket: state.eggBasket + collectableEggs,
    pendingEggs: 0,
    totalEggsCollected: state.totalEggsCollected + collectableEggs,
    lastCollectedAt: now,
    happiness: Math.max(40, state.happiness - 4),
    activity: appendActivity(
      state,
      {
        message: `Collected ${collectableEggs} farm-fresh ${collectableEggs === 1 ? 'egg' : 'eggs'} from the coop.`,
        deltaEggs: collectableEggs,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'collect',
        title: 'Collected Eggs',
        detail: `${collectableEggs} ${collectableEggs === 1 ? 'egg' : 'eggs'} moved to basket`,
        amountCoins: 0,
        eggs: collectableEggs,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, collected: collectableEggs, state: next };
}

export const EGG_STORES: EggStore[] = [
  {
    id: 'village-mart',
    name: 'Village Egg Mart',
    tagline: 'Instant pickup for daily small baskets.',
    pricePerEgg: 12,
    minEggs: 1,
    badge: 'Instant Pickup',
    surfaceClass: 'surface-teal',
    textClass: 'text-white',
  },
  {
    id: 'city-fresh',
    name: 'City Fresh Grocers',
    tagline: 'Neighborhood grocery buyer with higher payout.',
    pricePerEgg: 15,
    minEggs: 5,
    badge: 'Popular Rate',
    surfaceClass: 'surface-green',
    textClass: 'text-white',
  },
  {
    id: 'chief-wholesale',
    name: 'Rich Wholesale Market',
    tagline: 'Best bulk buyer payout for larger harvests.',
    pricePerEgg: 18,
    minEggs: 10,
    badge: 'Best Value',
    surfaceClass: 'surface-amber',
    textClass: 'text-[#4d2100]',
  },
];

export function getEggStoreById(storeId: EggStoreId): EggStore | undefined {
  return EGG_STORES.find((s) => s.id === storeId);
}

export function addToCart(cart: CartItem[], breedId: HenBreedId, qty = 1): CartItem[] {
  const breed = getBreedById(breedId);
  if (!breed) return cart;
  const cleanQty = Math.max(1, Math.floor(qty));
  const existing = cart.find((item) => item.breedId === breedId);
  if (existing) {
    return cart.map((item) =>
      item.breedId === breedId ? { ...item, qty: item.qty + cleanQty } : item,
    );
  }
  return [
    ...cart,
    {
      breedId: breed.id,
      name: breed.name,
      unitPrice: breed.costCoins,
      qty: cleanQty,
      imageUrl: breed.imageUrl,
    },
  ];
}

export function updateCartItemQty(cart: CartItem[], breedId: HenBreedId, nextQty: number): CartItem[] {
  const clean = Math.floor(nextQty);
  if (clean <= 0) {
    return cart.filter((item) => item.breedId !== breedId);
  }
  return cart.map((item) => (item.breedId === breedId ? { ...item, qty: clean } : item));
}

export function removeFromCart(cart: CartItem[], breedId: HenBreedId): CartItem[] {
  return cart.filter((item) => item.breedId !== breedId);
}

export function getCartTotals(cart: CartItem[]): { totalQty: number; totalAmount: number } {
  return cart.reduce(
    (acc, item) => ({
      totalQty: acc.totalQty + item.qty,
      totalAmount: acc.totalAmount + item.unitPrice * item.qty,
    }),
    { totalQty: 0, totalAmount: 0 },
  );
}

export function sellEggsToStore(
  state: FarmState,
  storeId: EggStoreId,
  quantity?: number,
  now = Date.now(),
): { ok: boolean; sold: number; earned: number; storeName: string; error?: string; state: FarmState } {
  const store = getEggStoreById(storeId);
  if (!store) {
    return {
      ok: false,
      sold: 0,
      earned: 0,
      storeName: '',
      error: 'Selected egg store was not found.',
      state,
    };
  }
  if (state.eggBasket <= 0) {
    return {
      ok: false,
      sold: 0,
      earned: 0,
      storeName: store.name,
      error: 'Your egg basket is empty. Collect eggs from your hens first.',
      state,
    };
  }
  const sold = quantity === undefined ? state.eggBasket : Math.floor(quantity);
  if (!Number.isFinite(sold) || sold < 1 || sold > state.eggBasket) {
    return {
      ok: false,
      sold: 0,
      earned: 0,
      storeName: store.name,
      error: `Enter an egg amount between 1 and ${state.eggBasket}.`,
      state,
    };
  }
  if (sold < store.minEggs) {
    return {
      ok: false,
      sold: 0,
      earned: 0,
      storeName: store.name,
      error: `${store.name} requires at least ${store.minEggs} eggs per sale.`,
      state,
    };
  }
  const earned = sold * store.pricePerEgg;
  const currentWithdrawable =
    typeof state.withdrawableCoins === 'number' ? state.withdrawableCoins : 0;
  const next: FarmState = {
    ...state,
    eggBasket: state.eggBasket - sold,
    coins: state.coins + earned,
    withdrawableCoins: currentWithdrawable + earned,
    totalEarnedCoins: state.totalEarnedCoins + earned,
    activity: appendActivity(
      state,
      {
        message: `Sold ${sold} eggs to ${store.name} (+${earned} withdrawable).`,
        deltaCoins: earned,
        deltaEggs: -sold,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'sell',
        title: `Sold to ${store.name}`,
        detail: `${sold} eggs × ${store.pricePerEgg} PKR (Withdrawable)`,
        amountCoins: earned,
        eggs: -sold,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, sold, earned, storeName: store.name, state: next };
}

export function sellEggs(
  state: FarmState,
  quantity?: number,
  now = Date.now(),
): { ok: boolean; sold: number; earned: number; error?: string; state: FarmState } {
  const res = sellEggsToStore(state, 'village-mart', quantity, now);
  return { ok: res.ok, sold: res.sold, earned: res.earned, error: res.error, state: res.state };
}

export function maskAccountReference(accountNumber: string): string {
  const numClean = accountNumber.trim().replace(/[\s\-]/g, '');
  if (!numClean) return '****';
  return numClean.length > 4 ? `••••${numClean.slice(-4)}` : numClean;
}

export function addDemoDeposit(
  state: FarmState,
  rawAmount: number,
  method: PaymentMethod,
  referenceNote: string,
  now = Date.now(),
): { ok: boolean; error?: string; state: FarmState } {
  const amount = Math.floor(rawAmount);
  if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_COINS) {
    return {
      ok: false,
      error: `Minimum deposit request is ${MIN_DEPOSIT_COINS} coins.`,
      state,
    };
  }
  if (amount > MAX_DEPOSIT_COINS) {
    return {
      ok: false,
      error: `Maximum deposit per entry is ${MAX_DEPOSIT_COINS} coins.`,
      state,
    };
  }
  const trimmedNote = referenceNote.trim() || 'Deposit request';
  const next: FarmState = {
    ...state,
    coins: state.coins + amount,
    totalEarnedCoins: state.totalEarnedCoins + amount,
    activity: appendActivity(
      state,
      {
        message: `Added ${amount} Farm Coins via ${method}.`,
        deltaCoins: amount,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'deposit',
        title: 'Deposit Request',
        detail: `${method} · ${trimmedNote}`,
        amountCoins: amount,
        method,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function requestPendingWithdrawal(
  state: FarmState,
  rawAmount: number,
  method: PaymentMethod,
  accountHolder: string,
  accountNumber: string,
  now = Date.now(),
  bankDetails?: BankTransferDetails,
): { ok: boolean; error?: string; state: FarmState } {
  const amount = Math.floor(rawAmount);
  if (!Number.isFinite(amount) || amount < 1) {
    return {
      ok: false,
      error: 'Please enter a valid withdrawal amount of at least 1 PKR/Coin.',
      state,
    };
  }
  const withdrawable =
    typeof state.withdrawableCoins === 'number' ? state.withdrawableCoins : 0;
  if (amount > withdrawable) {
    return {
      ok: false,
      error: `Only ${withdrawable} PKR/Coins from egg store sales are eligible for withdrawal. Sell eggs to a store first.`,
      state,
    };
  }
  const holder =
    method === 'Bank Transfer' ? (bankDetails?.bankHolderName ?? accountHolder).trim() : accountHolder.trim();
  const rawNum =
    method === 'Bank Transfer' ? (bankDetails?.bankAccountNo ?? accountNumber).trim() : accountNumber.trim();
  const bankName =
    method === 'Bank Transfer' ? (bankDetails?.bankName ?? '').trim() : '';

  if (method === 'Bank Transfer') {
    if (holder.length < 2) {
      return { ok: false, error: 'Please enter the Bank Holder Name.', state };
    }
    if (bankName.length < 2) {
      return { ok: false, error: 'Please enter the Bank Name.', state };
    }
    if (rawNum.replace(/[\s\-]/g, '').length < 4) {
      return { ok: false, error: 'Please enter a valid Bank Account Number.', state };
    }
  } else {
    if (holder.length < 2) {
      return { ok: false, error: 'Please enter the Account Holder Name.', state };
    }
    const numClean = rawNum.replace(/[\s\-]/g, '');
    if (numClean.length < 4) {
      return { ok: false, error: 'Please enter a valid Account Number (at least 4 digits).', state };
    }
  }
  const masked = maskAccountReference(rawNum);
  const bankLabel = bankName ? `${bankName} · ` : '';
  const next: FarmState = {
    ...state,
    coins: Math.max(0, state.coins - amount),
    withdrawableCoins: withdrawable - amount,
    totalWithdrawnCoins: state.totalWithdrawnCoins + amount,
    pendingWithdrawCoins: state.pendingWithdrawCoins + amount,
    activity: appendActivity(
      state,
      {
        message: `Pending withdrawal submitted for ${amount} PKR/Coins (${method}).`,
        deltaCoins: -amount,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'withdraw',
        title: 'Pending Withdrawal',
        detail: `${method} · ${bankLabel}${holder} (${masked})`,
        amountCoins: -amount,
        method,
        status: 'Pending Withdrawal',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function requestDemoWithdraw(
  state: FarmState,
  rawAmount: number,
  method: PaymentMethod,
  accountHolder: string,
  accountNumber: string,
  now = Date.now(),
): { ok: boolean; error?: string; state: FarmState } {
  const amount = Math.floor(rawAmount);
  if (!Number.isFinite(amount) || amount < 1) {
    return {
      ok: false,
      error: 'Please enter a valid withdrawal amount of at least 1 coin.',
      state,
    };
  }
  if (amount > state.coins) {
    return {
      ok: false,
      error: `Insufficient balance. You have ${state.coins} Coins available.`,
      state,
    };
  }
  const holder = accountHolder.trim();
  if (holder.length < 2) {
    return { ok: false, error: 'Please enter the account holder name.', state };
  }
  const numClean = accountNumber.trim().replace(/[\s\-]/g, '');
  if (numClean.length < 4) {
    return { ok: false, error: 'Please enter at least the last 4 digits or account number.', state };
  }
  const masked = maskAccountReference(accountNumber);
  const next: FarmState = {
    ...state,
    coins: state.coins - amount,
    totalWithdrawnCoins: state.totalWithdrawnCoins + amount,
    pendingWithdrawCoins: state.pendingWithdrawCoins + amount,
    activity: appendActivity(
      state,
      {
        message: `Submitted withdraw request for ${amount} coins (${method}).`,
        deltaCoins: -amount,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'withdraw',
        title: 'Pending Withdrawal',
        detail: `${method} · ${holder} (${masked})`,
        amountCoins: -amount,
        method,
        status: 'Pending Withdrawal',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function claimDailyBonus(
  state: FarmState,
  now = Date.now(),
): { ok: boolean; error?: string; state: FarmState } {
  const today = formatDayKey(now);
  if (state.lastCheckInDay === today) {
    return {
      ok: false,
      error: 'You already claimed today’s daily bonus. Come back tomorrow!',
      state,
    };
  }
  const next: FarmState = {
    ...state,
    coins: state.coins + DAILY_BONUS_COINS,
    totalEarnedCoins: state.totalEarnedCoins + DAILY_BONUS_COINS,
    lastCheckInDay: today,
    activity: appendActivity(
      state,
      {
        message: `Claimed daily check-in bonus (+${DAILY_BONUS_COINS} Demo Coins).`,
        deltaCoins: DAILY_BONUS_COINS,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'bonus',
        title: 'Daily Check-In Bonus',
        detail: `Checked in on ${today}`,
        amountCoins: DAILY_BONUS_COINS,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function feedFlock(
  state: FarmState,
  now = Date.now(),
): { ok: boolean; error?: string; state: FarmState } {
  if (state.coins < FEED_COST_COINS) {
    return {
      ok: false,
      error: `You need ${FEED_COST_COINS} Demo Coins for a bag of grain feed.`,
      state,
    };
  }
  const bonusEgg = getTotalHens(state) > 0 ? 1 : 0;
  const next: FarmState = {
    ...state,
    coins: state.coins - FEED_COST_COINS,
    happiness: Math.min(100, state.happiness + 15),
    feedCount: state.feedCount + 1,
    pendingEggs: state.pendingEggs + bonusEgg,
    lastFedAt: now,
    activity: appendActivity(
      state,
      {
        message: bonusEgg
          ? 'Scattered golden grain feed. Flock happiness boosted & +1 bonus egg laid.'
          : 'Scattered golden grain feed around the yard.',
        deltaCoins: -FEED_COST_COINS,
      },
      now,
    ),
    transactions: appendTransaction(
      state,
      {
        type: 'feed',
        title: 'Grain Feed Bag',
        detail: bonusEgg ? '+15% happiness & +1 bonus egg' : '+15% happiness',
        amountCoins: -FEED_COST_COINS,
        status: 'Completed',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}

export function refreshCoopWater(
  state: FarmState,
  now = Date.now(),
): { ok: boolean; state: FarmState } {
  const next: FarmState = {
    ...state,
    happiness: Math.min(100, state.happiness + 8),
    waterRefreshes: state.waterRefreshes + 1,
    activity: appendActivity(
      state,
      {
        message: 'Refilled fresh spring water drinkers for your flock.',
      },
      now,
    ),
  };
  return { ok: true, state: next };
}
