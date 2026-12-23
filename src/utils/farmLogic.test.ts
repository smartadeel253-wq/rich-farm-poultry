import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDemoDeposit,
  addToCart,
  ADMIN_EMAIL,
  applyBonusTaskReward,
  BONUS_TASKS,
  buildReferralUrl,
  buyHen,
  claimDailyBonus,
  collectEggs,
  computeBonusTaskProgress,
  computeDueEggsFromCycle,
  computeLocalDigest,
  computeReferralBonuses,
  CONTACT_PLACEHOLDERS,
  createInitialFarmState,
  DAILY_BONUS_COINS,
  EASYPAISA_PLACEHOLDER,
  EGG_MARKET_STORES,
  EGG_STORES,
  EGG_VALUE_COINS,
  FARMI_HEN_PLAN,
  FEED_COST_COINS,
  feedFlock,
  formatCycleCountdown,
  formatEggCountdown,
  generateReferralCode,
  getBaseEggYield,
  getCartTotals,
  getEffectiveEggYield,
  getTotalHens,
  getValidReferralCount,
  normalizeWhatsappDigits,
  ONE_DAY_MS,
  PAKISTAN_TOP_BANKS,
  refreshCoopWater,
  removeFromCart,
  requestDemoWithdraw,
  requestPendingWithdrawal,
  sanitizeReferralCode,
  sellEggs,
  sellEggsAndWithdrawMarket,
  sellEggsToStore,
  SITE_DOMAIN,
  SITE_NAME,
  SITE_URL,
  STARTER_COINS,
  toAlnumUsername,
  updateCartItemQty,
  validateFullName,
  validateEmailOptional,
  validatePassword,
  validateProfileFullName,
  validateUsername,
  validateWhatsApp,
  isSyntheticAuthEmail,
  WHATSAPP_CHANNEL_URL,
  whatsappToAuthEmail,
} from './farmLogic';

test('validateUsername rejects spaces/symbols and accepts alphanumeric', () => {
  assert.equal(validateUsername('').valid, false);
  assert.equal(validateUsername('ab').valid, false);
  assert.equal(validateUsername('john doe').valid, false);
  assert.equal(validateUsername('john_doe!').valid, false);
  const ok = validateUsername('RichFarmer99');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'RichFarmer99');
});

test('validateWhatsApp validates digit length and rejects letters', () => {
  assert.equal(validateWhatsApp('').valid, false);
  assert.equal(validateWhatsApp('12345').valid, false);
  assert.equal(validateWhatsApp('not-a-phone').valid, false);
  assert.equal(validateWhatsApp('+92 300 1234567').valid, true);
});

test('validatePassword enforces minimum length', () => {
  assert.equal(validatePassword('').valid, false);
  assert.equal(validatePassword('12345').valid, false);
  assert.equal(validatePassword('secret12').valid, true);
});

test('computeLocalDigest is deterministic and salted by username', () => {
  const a1 = computeLocalDigest('alice', 'pass123');
  const a2 = computeLocalDigest('alice', 'pass123');
  const b1 = computeLocalDigest('bob', 'pass123');
  assert.equal(a1, a2);
  assert.notEqual(a1, b1);
});

test('createInitialFarmState starts with zero hens, eggs, coins, and withdrawable balance', () => {
  const initial = createInitialFarmState(1000);
  assert.equal(STARTER_COINS, 0);
  assert.equal(initial.coins, 0);
  assert.equal(initial.withdrawableCoins, 0);
  assert.equal(initial.eggBasket, 0);
  assert.equal(initial.pendingEggs, 0);
  assert.equal(initial.totalEggsCollected, 0);
  assert.equal(initial.totalEarnedCoins, 0);
  assert.equal(getTotalHens(initial), 0);
  assert.equal(initial.transactions[0].title, 'Account Created');
  assert.equal(initial.transactions[0].amountCoins, 0);
});

test('buyHen credits 1 starter egg per hen immediately and records transaction', () => {
  const seeded = {
    ...createInitialFarmState(1000),
    coins: 1200,
    ownedHens: {
      'classic-white': 1,
      'golden-layer': 0,
      'brahma-queen': 0,
      'alpha-royal': 0,
    },
  };
  const tooExpensive = buyHen({ ...seeded, coins: 350 }, 'alpha-royal', 1, 2000);
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.state.coins, 350);

  const boughtTwo = buyHen(seeded, 'classic-white', 2, 2000);
  assert.equal(boughtTwo.ok, true);
  assert.equal(boughtTwo.state.coins, 1000);
  assert.equal(getTotalHens(boughtTwo.state), 3);
  assert.equal(boughtTwo.state.eggBasket, 2);
  assert.equal(boughtTwo.state.totalEggsCollected, 2);
  assert.equal(boughtTwo.state.lastCollectedAt, 2000);
  assert.equal(boughtTwo.state.transactions[0].type, 'buy');
  assert.equal(boughtTwo.state.transactions[0].eggs, 2);

  const boughtTen = buyHen(boughtTwo.state, 'classic-white', 10, 3000);
  assert.equal(boughtTen.ok, true);
  assert.equal(boughtTen.state.eggBasket, 12);
  assert.equal(boughtTen.state.totalEggsCollected, 12);
});

test('collectEggs enforces strict 24h cycle (0 eggs due otherwise) and partial/full sellEggs work', () => {
  const emptyInitial = createInitialFarmState(1000);
  assert.equal(collectEggs(emptyInitial, 2000).ok, false);
  const emptyDue = computeDueEggsFromCycle(emptyInitial, 1, 2000);
  assert.equal(emptyDue.dueEggs, 0);
  assert.equal(emptyDue.nextDropMs, 0);

  const activeRecent = {
    ...emptyInitial,
    coins: 350,
    eggBasket: 4,
    pendingEggs: 0,
    lastCollectedAt: 1000,
    ownedHens: {
      'classic-white': 3,
      'golden-layer': 0,
      'brahma-queen': 0,
      'alpha-royal': 0,
    },
  };
  // Before 24h has passed -> dueEggs shows 1 egg per active hen (3), while collectableEggs stays 0 until 24h completes
  const early = computeDueEggsFromCycle(activeRecent, 1, 1000 + ONE_DAY_MS / 2);
  assert.equal(early.dueEggs, 3);
  assert.equal(early.collectableEggs, 0);
  assert.equal(early.nextDropMs, ONE_DAY_MS / 2);
  assert.equal(collectEggs(activeRecent, 1000 + ONE_DAY_MS / 2, 1).ok, false);
  assert.equal(formatCycleCountdown(early.remainingMs), '12:00:00');
  assert.equal(formatCycleCountdown(early.nextDropMs), '12:00:00');

  // After full 24h cycle -> 3 hens * 1 egg = 3 eggs due, countdown restarts at 24:00:00
  const due = computeDueEggsFromCycle(activeRecent, 1, 1000 + ONE_DAY_MS);
  assert.equal(due.dueEggs, 3);
  assert.equal(due.nextDropMs, ONE_DAY_MS);
  assert.equal(formatCycleCountdown(due.nextDropMs), '24:00:00');

  // At 25h elapsed -> 3 eggs still due, countdown ticks continuously at 23:00:00
  const dueLater = computeDueEggsFromCycle(activeRecent, 1, 1000 + ONE_DAY_MS + 3600 * 1000);
  assert.equal(dueLater.dueEggs, 3);
  assert.equal(dueLater.nextDropMs, 23 * 3600 * 1000);
  assert.equal(formatCycleCountdown(dueLater.nextDropMs), '23:00:00');

  const collected = collectEggs(activeRecent, 1000 + ONE_DAY_MS, 1);
  assert.equal(collected.ok, true);
  assert.equal(collected.collected, 3);
  assert.equal(collected.state.eggBasket, 7);

  // Manual pendingEggs override is immediately collectable
  const manualPending = { ...collected.state, pendingEggs: 2, eggBasket: 4 };
  const collectedPending = collectEggs(manualPending, 1000 + ONE_DAY_MS + 5000, 1);
  assert.equal(collectedPending.ok, true);
  assert.equal(collectedPending.collected, 2);
  assert.equal(collectedPending.state.eggBasket, 6);

  const partialSell = sellEggs(collectedPending.state, 2, 3000);
  assert.equal(partialSell.ok, true);
  assert.equal(partialSell.sold, 2);
  assert.equal(partialSell.earned, 2 * EGG_VALUE_COINS);
  assert.equal(partialSell.state.eggBasket, 4);

  const sellAll = sellEggs(partialSell.state, undefined, 4000);
  assert.equal(sellAll.ok, true);
  assert.equal(sellAll.sold, 4);
  assert.equal(sellAll.state.eggBasket, 0);
  assert.equal(sellAll.state.coins, 350 + 6 * EGG_VALUE_COINS);
});

test('addDemoDeposit and requestDemoWithdraw validate amounts and log history', () => {
  const seeded = { ...createInitialFarmState(1000), coins: 350 };
  assert.equal(addDemoDeposit(seeded, 0, 'Easypaisa (Coming Soon)', 'ref', 2000).ok, false);

  const deposited = addDemoDeposit(seeded, 250, 'Easypaisa (Coming Soon)', 'REF-101', 2000);
  assert.equal(deposited.ok, true);
  assert.equal(deposited.state.coins, 600);
  assert.equal(deposited.state.transactions[0].type, 'deposit');

  // Minimum withdrawal limit removed — 0 rejected, small amounts (>= 1) allowed
  assert.equal(
    requestDemoWithdraw(deposited.state, 0, 'JazzCash', 'Ali', '03001234567', 3000).ok,
    false,
  );
  assert.equal(
    requestDemoWithdraw(deposited.state, 50, 'JazzCash', 'Ali', '03001234567', 3000).ok,
    true,
  );
  assert.equal(
    requestDemoWithdraw(deposited.state, 9999, 'JazzCash', 'Ali', '03001234567', 3000).ok,
    false,
  );

  const withdrawn = requestDemoWithdraw(
    deposited.state,
    200,
    'JazzCash',
    'Ali Khan',
    '03001234567',
    3000,
  );
  assert.equal(withdrawn.ok, true);
  assert.equal(withdrawn.state.coins, 400);
  assert.equal(withdrawn.state.pendingWithdrawCoins, 200);
  assert.equal(withdrawn.state.transactions[0].type, 'withdraw');
  assert.equal(withdrawn.state.transactions[0].status, 'Pending Withdrawal');
});

test('cart helpers add, update, remove, and compute totals accurately', () => {
  let cart = addToCart([], 'classic-white', 2);
  cart = addToCart(cart, 'golden-layer', 1);
  assert.equal(getCartTotals(cart).totalQty, 3);
  assert.equal(getCartTotals(cart).totalAmount, 420);

  cart = updateCartItemQty(cart, 'classic-white', 3);
  assert.equal(getCartTotals(cart).totalAmount, 520);

  cart = removeFromCart(cart, 'golden-layer');
  assert.equal(getCartTotals(cart).totalQty, 3);
  assert.equal(getCartTotals(cart).totalAmount, 300);

  // Unlimited hen purchases allowed
  cart = addToCart([], 'classic-white', 250);
  assert.equal(getCartTotals(cart).totalQty, 250);
  assert.equal(getCartTotals(cart).totalAmount, 25000);
});

test('sellEggsToStore enforces store minimums, credits withdrawableCoins, and enables Pending Withdrawal', () => {
  assert.equal(EGG_STORES.length, 3);
  const start = { ...createInitialFarmState(1000), eggBasket: 12, withdrawableCoins: 0 };

  const blockedMin = sellEggsToStore(start, 'chief-wholesale', 4, 2000);
  assert.equal(blockedMin.ok, false);

  const soldBulk = sellEggsToStore(start, 'chief-wholesale', 10, 3000);
  assert.equal(soldBulk.ok, true);
  assert.equal(soldBulk.earned, 180);
  assert.equal(soldBulk.state.withdrawableCoins, 180);
  assert.equal(soldBulk.state.eggBasket, 2);

  const cannotWithdrawMore = requestPendingWithdrawal(
    soldBulk.state,
    250,
    'Easypaisa (Coming Soon)',
    'Ali Khan',
    '03001234567',
    4000,
  );
  assert.equal(cannotWithdrawMore.ok, false);

  const wd = requestPendingWithdrawal(
    soldBulk.state,
    150,
    'Easypaisa (Coming Soon)',
    'Ali Khan',
    '03001234567',
    4000,
  );
  assert.equal(wd.ok, true);
  assert.equal(wd.state.withdrawableCoins, 30);
  assert.equal(wd.state.pendingWithdrawCoins, 150);
  assert.equal(wd.state.transactions[0].status, 'Pending Withdrawal');
});

test('claimDailyBonus works once per UTC day', () => {
  const seeded = { ...createInitialFarmState(1000), coins: 350 };
  const first = claimDailyBonus(seeded, Date.UTC(2026, 11, 19, 8, 0, 0));
  assert.equal(first.ok, true);
  assert.equal(first.state.coins, 350 + DAILY_BONUS_COINS);

  const secondSameDay = claimDailyBonus(first.state, Date.UTC(2026, 11, 19, 20, 0, 0));
  assert.equal(secondSameDay.ok, false);

  const nextDay = claimDailyBonus(first.state, Date.UTC(2026, 11, 20, 8, 0, 0));
  assert.equal(nextDay.ok, true);
});

test('feedFlock and refreshCoopWater increase happiness and boost yield', () => {
  const seeded = {
    ...createInitialFarmState(1000),
    coins: 350,
    ownedHens: {
      'classic-white': 1,
      'golden-layer': 0,
      'brahma-queen': 0,
      'alpha-royal': 0,
    },
  };
  const fed = feedFlock(seeded, 2000);
  assert.equal(fed.ok, true);
  assert.equal(fed.state.coins, 350 - FEED_COST_COINS);
  assert.equal(fed.state.happiness, 100);
  assert.equal(getEffectiveEggYield(fed.state), 3);

  const watered = refreshCoopWater({ ...seeded, happiness: 70 }, 3000);
  assert.equal(watered.state.happiness, 78);
});

test('branding constants, admin email, CEO/Admin WhatsApp, channel URL, and referral URLs are valid', () => {
  assert.equal(ADMIN_EMAIL, 'richpoultryfarm33@gmail.com');
  assert.equal(SITE_NAME, 'Rich Poultry Farm');
  assert.equal(SITE_DOMAIN, 'richpoultryfarm.com');
  assert.equal(SITE_URL, 'https://richpoultryfarm.com');
  assert.equal(WHATSAPP_CHANNEL_URL, 'https://whatsapp.com/channel/0029Vb9r7Dn6mYPK20ROIi12');
  assert.equal(CONTACT_PLACEHOLDERS.ceoWhatsappNumber, '923358852782');
  assert.equal(CONTACT_PLACEHOLDERS.adminWhatsappNumber, '923358852782');
  const code = generateReferralCode('RichUser');
  assert.equal(sanitizeReferralCode(`  ${code.toLowerCase()}  `), code);
  assert.equal(sanitizeReferralCode('bad!'), '');
  assert.equal(buildReferralUrl(code), `https://richpoultryfarm.com/user/register?ref=${code}`);
  assert.equal(
    buildReferralUrl(code, 'https://preview.example.app/'),
    `https://preview.example.app/user/register?ref=${code}`,
  );
});

test('FARMI_HEN_PLAN, EASYPAISA_PLACEHOLDER, and formatEggCountdown match reference specs', () => {
  assert.equal(FARMI_HEN_PLAN.priceRs, 500);
  assert.equal(FARMI_HEN_PLAN.dailyEggs, 1);
  assert.equal(FARMI_HEN_PLAN.referEggs, 2);
  assert.equal(FARMI_HEN_PLAN.durationDays, 300);
  assert.ok(EASYPAISA_PLACEHOLDER.accountName.includes('Placeholder'));
  assert.ok(EASYPAISA_PLACEHOLDER.accountNumber.includes('XX'));
  assert.match(formatEggCountdown(Date.UTC(2026, 11, 19, 12, 0, 0)), /^12:00:00$/);
});

test('EGG_MARKET_STORES defines exactly 4 seller stock options (25, 30, 35, 40)', () => {
  assert.equal(EGG_MARKET_STORES.length, 4);
  assert.deepEqual(
    EGG_MARKET_STORES.map((s) => s.pricePerEgg),
    [25, 30, 35, 40],
  );
  assert.equal(EGG_MARKET_STORES[0].name, 'Fresh Valley Eggs');
  assert.equal(EGG_MARKET_STORES[3].name, 'Rich Traders');
  assert.equal(EGG_MARKET_STORES.some((s) => /alpha|chief|\bpak\b/i.test(s.name)), false);
});

test('computeReferralBonuses calculates L1 (2/hen) and L2 (1/hen) proportionally', () => {
  assert.deepEqual(computeReferralBonuses(1, 2, 1), { l1Eggs: 2, l2Eggs: 1 });
  assert.deepEqual(computeReferralBonuses(2, 2, 1), { l1Eggs: 4, l2Eggs: 2 });
  assert.deepEqual(computeReferralBonuses(10, 2, 1), { l1Eggs: 20, l2Eggs: 10 });
  assert.deepEqual(computeReferralBonuses(0, 2, 1), { l1Eggs: 0, l2Eggs: 0 });
});

test('sellEggsAndWithdrawMarket sells single egg to Fresh Valley Eggs and validates inputs', () => {
  const empty = createInitialFarmState(1000);
  assert.equal(
    sellEggsAndWithdrawMarket(empty, 'fresh-eggs-hub', 1, 'EasyPaisa', 'Asad', '03123456789', 2000).ok,
    false,
  );

  const withEgg = { ...empty, eggBasket: 3 };
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'fresh-eggs-hub', 1, 'EasyPaisa', 'A', '03123456789', 2000).ok,
    false,
  );
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'fresh-eggs-hub', 1, 'EasyPaisa', 'Asad', '12', 2000).ok,
    false,
  );
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'fresh-eggs-hub', 4, 'EasyPaisa', 'Asad', '03123456789', 2000).ok,
    false,
  );

  const sold = sellEggsAndWithdrawMarket(
    withEgg,
    'fresh-eggs-hub',
    1,
    'EasyPaisa',
    'Asad',
    '03123456789',
    3000,
  );
  assert.equal(sold.ok, true);
  assert.equal(sold.sold, 1);
  assert.equal(sold.payout, 25);
  assert.equal(sold.storeName, 'Fresh Valley Eggs');
  assert.equal(sold.state.eggBasket, 2);
  assert.equal(sold.state.totalEarnedCoins, 25);
  assert.equal(sold.state.totalWithdrawnCoins, 25);
  assert.equal(sold.state.pendingWithdrawCoins, 25);
  assert.equal(sold.state.transactions[0].type, 'sell');
  assert.equal(sold.state.transactions[0].status, 'Pending Withdrawal');
  assert.match(sold.state.transactions[0].detail, /••••6789/);
});

test('Bank Transfer requires Bank Holder Name, Bank Name, and Bank Account Number', () => {
  const withEgg = { ...createInitialFarmState(1000), eggBasket: 2, withdrawableCoins: 300 };

  // Missing bank name
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'fresh-eggs-hub', 1, 'Bank Transfer', 'Ali Khan', '0102030405', 2000, {
      bankHolderName: 'Ali Khan',
      bankName: '',
      bankAccountNo: '0102030405',
    }).ok,
    false,
  );

  const bankSold = sellEggsAndWithdrawMarket(
    withEgg,
    'fresh-eggs-hub',
    1,
    'Bank Transfer',
    'Ali Khan',
    '0102030405',
    2000,
    {
      bankHolderName: 'Ali Khan',
      bankName: 'Meezan Bank',
      bankAccountNo: '0102030405',
    },
  );
  assert.equal(bankSold.ok, true);
  assert.match(bankSold.state.transactions[0].detail, /Meezan Bank/);

  assert.equal(
    requestPendingWithdrawal(withEgg, 200, 'Bank Transfer', 'Ali Khan', '0102030405', 3000, {
      bankHolderName: 'Ali Khan',
      bankName: '',
      bankAccountNo: '0102030405',
    }).ok,
    false,
  );
  const bankWd = requestPendingWithdrawal(
    withEgg,
    200,
    'Bank Transfer',
    'Ali Khan',
    '0102030405',
    3000,
    {
      bankHolderName: 'Ali Khan',
      bankName: 'HBL',
      bankAccountNo: '0102030405',
    },
  );
  assert.equal(bankWd.ok, true);
  assert.match(bankWd.state.transactions[0].detail, /HBL/);
});

test('PAKISTAN_TOP_BANKS contains 10 unique reputable Pakistani banks', () => {
  assert.equal(PAKISTAN_TOP_BANKS.length, 10);
  assert.equal(new Set(PAKISTAN_TOP_BANKS).size, 10);
  assert.ok(PAKISTAN_TOP_BANKS.some((b) => b.includes('HBL')));
  assert.ok(PAKISTAN_TOP_BANKS.some((b) => b.includes('Meezan Bank')));
  assert.ok(PAKISTAN_TOP_BANKS.some((b) => b.includes('UBL')));
  assert.ok(PAKISTAN_TOP_BANKS.some((b) => b.includes('NBP')));
  assert.ok(PAKISTAN_TOP_BANKS.some((b) => b.includes('MCB')));
});

test('validateFullName, whatsappToAuthEmail, and toAlnumUsername handle spaces and PK formats', () => {
  assert.equal(validateFullName('  ').valid, false);
  assert.equal(validateFullName('A').valid, false);
  assert.equal(validateFullName('Ali@123').valid, false);
  const full = validateFullName('  Muhammad   Ali  ');
  assert.equal(full.valid, true);
  assert.equal(full.normalized, 'Muhammad Ali');
  assert.equal(toAlnumUsername(full.normalized), 'MuhammadAli');

  assert.equal(normalizeWhatsappDigits('0300-1234567'), '923001234567');
  assert.equal(normalizeWhatsappDigits('+92 335 8852782'), '923358852782');
  assert.equal(normalizeWhatsappDigits('3001234567'), '923001234567');
  assert.equal(whatsappToAuthEmail('0300-1234567'), 'wa923001234567@users.richpoultryfarm.com');
  assert.equal(whatsappToAuthEmail('+92 300 1234567'), 'wa923001234567@users.richpoultryfarm.com');
});

test('validateProfileFullName, validateEmailOptional, and isSyntheticAuthEmail work correctly', () => {
  assert.equal(validateProfileFullName('').valid, false);
  assert.equal(validateProfileFullName('Muhammad Ali').valid, true);
  assert.equal(validateProfileFullName("O'Brien Jr.").valid, true);
  assert.equal(validateProfileFullName('A'.repeat(41)).valid, false);

  assert.equal(validateEmailOptional('').valid, true);
  assert.equal(validateEmailOptional('user@example.com').valid, true);
  assert.equal(validateEmailOptional('bad-email').valid, false);
  assert.equal(validateEmailOptional('USER@EXAMPLE.COM').normalized, 'user@example.com');

  assert.equal(isSyntheticAuthEmail('wa923001234567@users.richpoultryfarm.com'), true);
  assert.equal(isSyntheticAuthEmail('uid@richpoultryfarm.com'), true);
  assert.equal(isSyntheticAuthEmail('farmer@gmail.com'), false);
});

test('BONUS_TASKS calculates valid referral progress (20 -> Rs. 1000) and flock reward (10 hens -> 1 free hen)', () => {
  const ref20 = BONUS_TASKS.find((t) => t.id === 'ref-20-cash')!;
  const buy10 = BONUS_TASKS.find((t) => t.id === 'buy-10-hen')!;
  assert.equal(ref20.rewardCoins, 1000);
  assert.equal(buy10.rewardHens, 1);
  assert.equal(buy10.rewardEggs, 1);

  const members = Array.from({ length: 22 }, (_, i) => ({
    id: `m-${i}`,
    memberUsername: `User${i}`,
    level: (i === 21 ? 2 : 1) as 1 | 2 | 3,
    createdAtMs: 1000,
    totalHensPurchased: i < 20 ? 1 : 0, // 20 valid L1, 1 unpaid L1, 1 L2
  }));
  const team = { level1: 21, level2: 1, level3: 0, totalBonusEggs: 40, members };
  assert.equal(getValidReferralCount(team), 20);

  const baseFarm = createInitialFarmState(1000);
  const pRef = computeBonusTaskProgress(ref20, team, baseFarm);
  assert.equal(pRef.current, 20);
  assert.equal(pRef.pct, 100);
  assert.equal(pRef.eligible, true);

  const rewardedCash = applyBonusTaskReward(baseFarm, ref20, 5000);
  assert.equal(rewardedCash.coins, 1000);
  assert.equal(rewardedCash.totalEarnedCoins, 1000);

  const tenHenFarm = {
    ...baseFarm,
    ownedHens: { ...baseFarm.ownedHens, 'classic-white': 10 },
  };
  const pFlock = computeBonusTaskProgress(buy10, team, tenHenFarm);
  assert.equal(pFlock.eligible, true);
  const rewardedHen = applyBonusTaskReward(tenHenFarm, buy10, 6000);
  assert.equal(getTotalHens(rewardedHen), 11);
  assert.equal(rewardedHen.eggBasket, 1);
});
