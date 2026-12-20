import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDemoDeposit,
  addToCart,
  ADMIN_EMAIL,
  buildReferralUrl,
  buyHen,
  claimDailyBonus,
  collectEggs,
  computeLocalDigest,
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
  formatEggCountdown,
  generateReferralCode,
  getBaseEggYield,
  getCartTotals,
  getEffectiveEggYield,
  getTotalHens,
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
  updateCartItemQty,
  validatePassword,
  validateUsername,
  validateWhatsApp,
  WHATSAPP_CHANNEL_URL,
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

test('buyHen supports quantity, deducts coins, and records transaction', () => {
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
  const tooExpensive = buyHen(seeded, 'alpha-royal', 1, 2000);
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.state.coins, 350);

  const boughtTwo = buyHen(seeded, 'classic-white', 2, 2000);
  assert.equal(boughtTwo.ok, true);
  assert.equal(boughtTwo.state.coins, 150);
  assert.equal(getTotalHens(boughtTwo.state), 3);
  assert.equal(getBaseEggYield(boughtTwo.state), 6);
  assert.equal(boughtTwo.state.transactions[0].type, 'buy');
});

test('collectEggs and partial/full sellEggs update basket, coins, and earned total', () => {
  const emptyInitial = createInitialFarmState(1000);
  assert.equal(collectEggs(emptyInitial, 2000).ok, false);

  const seeded = {
    ...emptyInitial,
    coins: 350,
    eggBasket: 4,
    pendingEggs: 2,
    ownedHens: {
      'classic-white': 1,
      'golden-layer': 0,
      'brahma-queen': 0,
      'alpha-royal': 0,
    },
  };
  const collected = collectEggs(seeded, 2000);
  assert.equal(collected.ok, true);
  assert.equal(collected.collected, 2);
  assert.equal(collected.state.eggBasket, 6);

  const partialSell = sellEggs(collected.state, 2, 3000);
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
  assert.equal(addDemoDeposit(seeded, 10, 'Easypaisa (Coming Soon)', 'ref', 2000).ok, false);

  const deposited = addDemoDeposit(seeded, 250, 'Easypaisa (Coming Soon)', 'REF-101', 2000);
  assert.equal(deposited.ok, true);
  assert.equal(deposited.state.coins, 600);
  assert.equal(deposited.state.transactions[0].type, 'deposit');

  assert.equal(
    requestDemoWithdraw(deposited.state, 50, 'JazzCash', 'Ali', '03001234567', 3000).ok,
    false,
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

test('EGG_MARKET_STORES defines all 8 market stores branded for Rich Poultry Farm', () => {
  assert.equal(EGG_MARKET_STORES.length, 8);
  assert.equal(EGG_MARKET_STORES[0].name, 'EhTraders');
  assert.equal(EGG_MARKET_STORES[0].pricePerEgg, 26);
  assert.equal(EGG_MARKET_STORES[0].minEggs, 1);
  assert.equal(EGG_MARKET_STORES[0].maxEggs, 5000);
  const last = EGG_MARKET_STORES[EGG_MARKET_STORES.length - 1];
  assert.equal(last.name, 'RICH TRADERS');
  assert.equal(last.pricePerEgg, 40);
  assert.equal(EGG_MARKET_STORES.some((s) => /alpha|chief|\bpak\b/i.test(s.name)), false);
});

test('sellEggsAndWithdrawMarket sells single egg to EhTraders and validates inputs', () => {
  const empty = createInitialFarmState(1000);
  assert.equal(
    sellEggsAndWithdrawMarket(empty, 'ehtraders', 1, 'EasyPaisa', 'Asad', '03123456789', 2000).ok,
    false,
  );

  const withEgg = { ...empty, eggBasket: 3 };
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'ehtraders', 1, 'EasyPaisa', 'A', '03123456789', 2000).ok,
    false,
  );
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'ehtraders', 1, 'EasyPaisa', 'Asad', '12', 2000).ok,
    false,
  );
  assert.equal(
    sellEggsAndWithdrawMarket(withEgg, 'ehtraders', 4, 'EasyPaisa', 'Asad', '03123456789', 2000).ok,
    false,
  );

  const sold = sellEggsAndWithdrawMarket(
    withEgg,
    'ehtraders',
    1,
    'EasyPaisa',
    'Asad',
    '03123456789',
    3000,
  );
  assert.equal(sold.ok, true);
  assert.equal(sold.sold, 1);
  assert.equal(sold.payout, 26);
  assert.equal(sold.storeName, 'EhTraders');
  assert.equal(sold.state.eggBasket, 2);
  assert.equal(sold.state.totalEarnedCoins, 26);
  assert.equal(sold.state.totalWithdrawnCoins, 26);
  assert.equal(sold.state.pendingWithdrawCoins, 26);
  assert.equal(sold.state.transactions[0].type, 'sell');
  assert.equal(sold.state.transactions[0].status, 'Pending Withdrawal');
  assert.match(sold.state.transactions[0].detail, /••••6789/);
});
