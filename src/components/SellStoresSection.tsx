import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Loader2,
  CheckCircle2,
  History,
} from 'lucide-react';
import {
  BankTransferDetails,
  EGG_MARKET_STORES,
  FARMI_HEN_PLAN,
  FarmState,
  MarketPayoutMethod,
  MarketStore,
  PAKISTAN_TOP_BANKS,
  computeDueEggsFromCycle,
  formatCycleCountdown,
  getTotalHens,
} from '../utils/farmLogic';
import { PaymentBrandIcon } from './PaymentBrandIcons';

interface SellStoresSectionProps {
  farm: FarmState;
  dailyEggsPerHen?: number;
  onCollectEggs: () => void;
  onSubmitMarketEggSale: (
    storeId: string,
    quantity: number,
    payoutMethod: MarketPayoutMethod,
    accountHolder: string,
    accountNumber: string,
    bankDetails?: BankTransferDetails,
  ) => Promise<{ ok: boolean; error?: string; payout?: number; sold?: number; storeName?: string }>;
  onGoBuyHens: () => void;
  onGoHistory: () => void;
}

const MarketStallSvg: React.FC<{ tone: MarketStore['awningTone']; className?: string }> = ({
  tone,
  className = 'w-24 h-20',
}) => {
  const palette =
    tone === 'orange'
      ? { stripeA: '#f26a1b', stripeB: '#fff6e0', trim: '#c94c0c' }
      : tone === 'green'
        ? { stripeA: '#6ab800', stripeB: '#fffbe6', trim: '#3e7300' }
        : { stripeA: '#007c74', stripeB: '#fff8e6', trim: '#004e49' };

  return (
    <svg viewBox="0 0 112 92" className={className} aria-hidden="true">
      {/* Wooden posts */}
      <rect x="18" y="34" width="6" height="46" rx="2" fill="#8d5524" />
      <rect x="88" y="34" width="6" height="46" rx="2" fill="#8d5524" />
      {/* Back stall panel */}
      <rect x="22" y="34" width="68" height="32" fill="#4f2d14" opacity="0.88" />
      {/* Wooden egg crate */}
      <rect x="24" y="54" width="64" height="26" rx="4" fill="#c7833a" stroke="#754312" strokeWidth="2" />
      <line x1="24" y1="63" x2="88" y2="63" stroke="#8a5219" strokeWidth="1.8" />
      <line x1="24" y1="71" x2="88" y2="71" stroke="#8a5219" strokeWidth="1.8" />
      {/* Pile of cream eggs */}
      <ellipse cx="42" cy="52" rx="7.5" ry="9.5" fill="#fdf1d6" stroke="#b88442" strokeWidth="1" />
      <ellipse cx="56" cy="49" rx="8" ry="10" fill="#fff7e6" stroke="#b88442" strokeWidth="1" />
      <ellipse cx="70" cy="52" rx="7.5" ry="9.5" fill="#f9e3bc" stroke="#b88442" strokeWidth="1" />
      <ellipse cx="49" cy="55" rx="7" ry="8.5" fill="#f7e0b6" stroke="#b88442" strokeWidth="1" />
      <ellipse cx="63" cy="55" rx="7" ry="8.5" fill="#fff5de" stroke="#b88442" strokeWidth="1" />
      {/* Little green leaves */}
      <path d="M18 68 Q10 56 24 58 Q22 68 18 68 Z" fill="#54a800" />
      <path d="M94 68 Q102 56 88 58 Q90 68 94 68 Z" fill="#54a800" />
      {/* Striped Awning */}
      <path d="M10 34 L20 14 H92 L102 34 Z" fill={palette.stripeB} stroke={palette.trim} strokeWidth="2" />
      <path d="M10 34 L20 14 H31 L25 34 Z" fill={palette.stripeA} />
      <path d="M40 34 L43 14 H55 L54 34 Z" fill={palette.stripeA} />
      <path d="M68 34 L67 14 H79 L84 34 Z" fill={palette.stripeA} />
      <path d="M93 34 L88 14 H92 L102 34 Z" fill={palette.stripeA} />
      {/* Scalloped valance */}
      {[10, 25, 40, 55, 70, 85].map((x, idx) => (
        <path
          key={x}
          d={`M${x} 34 H${x + 15} V38 Q${x + 7.5} 45 ${x} 38 Z`}
          fill={idx % 2 === 0 ? palette.stripeA : palette.stripeB}
          stroke={palette.trim}
          strokeWidth="1"
        />
      ))}
      {/* Signboard */}
      <rect x="38" y="4" width="36" height="14" rx="4" fill="#fff6da" stroke="#c9952a" strokeWidth="2" />
      <ellipse cx="56" cy="11" rx="4" ry="5" fill="#f3d29c" stroke="#9e6d24" strokeWidth="1" />
    </svg>
  );
};

const MethodBadge: React.FC<{ method: MarketPayoutMethod }> = ({ method }) => (
  <PaymentBrandIcon method={method} className="w-11 h-11" />
);

export const SellStoresSection: React.FC<SellStoresSectionProps> = ({
  farm,
  dailyEggsPerHen = FARMI_HEN_PLAN.dailyEggs,
  onCollectEggs,
  onSubmitMarketEggSale,
  onGoBuyHens,
  onGoHistory,
}) => {
  const totalHens = getTotalHens(farm);
  const [step, setStep] = useState<'market' | 'method' | 'submit'>('market');
  const [selectedStoreId, setSelectedStoreId] = useState<string>(EGG_MARKET_STORES[0].id);
  const [payoutMethod, setPayoutMethod] = useState<MarketPayoutMethod>('EasyPaisa');
  const [eggQty, setEggQty] = useState<string>(() => (farm.eggBasket > 0 ? '1' : '0'));
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [bankHolderName, setBankHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedStore =
    EGG_MARKET_STORES.find((s) => s.id === selectedStoreId) || EGG_MARKET_STORES[0];

  const numericQty = Math.max(0, Math.floor(Number(eggQty) || 0));
  const receiveAmount = numericQty * selectedStore.pricePerEgg;
  const { collectableEggs, remainingMs } = computeDueEggsFromCycle(farm, dailyEggsPerHen, Date.now());

  // Empty state (Screenshot 5 from previous turn) when no hens AND no eggs exist
  if (totalHens === 0 && farm.eggBasket === 0) {
    return (
      <section className="space-y-3 md:max-w-[540px] md:mx-auto" aria-label="Egg Sell Market empty state">
        <div className="flex flex-col items-center gap-1.5">
          <span className="inline-flex items-center rounded-full topbar-gloss-teal px-4 py-0.5 text-[11px] font-display font-extrabold tracking-wider text-white">
            STEP 1 OF 3
          </span>
          <div className="w-full max-w-[300px] rounded-full topbar-gloss-teal px-5 py-2 text-center">
            <h1 className="font-display font-extrabold text-[1.45rem] text-white leading-tight">
              Egg Sell Market
            </h1>
          </div>
        </div>

        <div className="rounded-[24px] border-2 border-[#c8e0a5] bg-[#f4fce9] p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-center py-4">
            <span
              className="w-40 h-40 rounded-full bg-[#3f6200] flex items-center justify-center shadow-inner"
              aria-hidden="true"
            >
              <span className="font-display font-black text-[6.5rem] leading-none text-white select-none">
                !
              </span>
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="font-display font-extrabold text-sm text-[#2c4a00]">Select Murghi</h2>
            <p className="text-xs font-medium text-[#4a6226]">No active plan found.</p>
          </div>

          <button
            type="button"
            onClick={onGoBuyHens}
            className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-[#0c3f00] font-display font-black text-base cursor-pointer flex items-center justify-center gap-2 min-h-[48px]"
          >
            Buy Farmi Hens
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const isBank = payoutMethod === 'Bank Transfer';
      const bankDetails: BankTransferDetails | undefined = isBank
        ? {
            bankHolderName: bankHolderName.trim(),
            bankName: bankName.trim(),
            bankAccountNo: bankAccountNo.trim(),
          }
        : undefined;
      const res = await onSubmitMarketEggSale(
        selectedStore.id,
        numericQty,
        payoutMethod,
        isBank ? bankHolderName : accountName,
        isBank ? bankAccountNo : accountNumber,
        bankDetails,
      );
      if (!res.ok) {
        setError(res.error || 'Could not submit sell request.');
        return;
      }
      setSuccessMsg(
        `Sold ${res.sold} egg(s) to ${res.storeName} for Rs. ${(res.payout || 0).toFixed(2)}. Status: Pending Withdrawal.`,
      );
      setAccountNumber('');
      setAccountName('');
      setBankHolderName('');
      setBankName('');
      setBankAccountNo('');
      setEggQty(farm.eggBasket - (res.sold || 0) > 0 ? '1' : '0');
      setStep('market');
    } finally {
      setBusy(false);
    }
  };

  const stepNumber = step === 'method' ? 2 : step === 'submit' ? 3 : 1;
  const heading =
    step === 'method' ? 'Payment Method' : step === 'submit' ? 'Sell Eggs' : 'Egg Sell Market';

  return (
    <section
      className={`space-y-3 ${step === 'market' ? 'md:max-w-[820px] md:mx-auto' : 'md:max-w-[540px] md:mx-auto'}`}
      aria-label={heading}
    >
      {/* Step Pill + Glossy Teal Header Pill */}
      <div className="flex flex-col items-center gap-1.5">
        <span className="inline-flex items-center rounded-full topbar-gloss-teal px-4 py-0.5 text-[11px] font-display font-extrabold tracking-wider text-white">
          STEP {stepNumber} OF 3
        </span>
        <div className="w-full max-w-[300px] rounded-full topbar-gloss-teal px-5 py-2 text-center">
          <h1 className="font-display font-extrabold text-[1.45rem] text-white leading-tight">
            {heading}
          </h1>
        </div>
      </div>

      {/* Selected Hen Selector Card (present on all 3 steps) */}
      <div className="farm-card-cream rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#735225]">
            Selected Hen
          </p>
          <p className="font-display font-black text-sm text-[#004f4a] leading-tight">
            {FARMI_HEN_PLAN.name}
          </p>
        </div>
        <ChevronDown className="w-4 h-4 text-[#00746d] shrink-0" aria-hidden="true" />
      </div>

      {/* Success Banner */}
      {successMsg && step === 'market' && (
        <div className="rounded-2xl bg-[#e9fbf0] border-2 border-[#39b54a] p-3 flex items-start gap-2.5 text-xs text-[#14532d]">
          <CheckCircle2 className="w-5 h-5 text-[#249c3d] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-display font-extrabold text-sm">Sell Request Submitted!</p>
            <p>{successMsg}</p>
            <button
              type="button"
              onClick={onGoHistory}
              className="mt-1 inline-flex items-center gap-1 font-extrabold text-[#006962] underline cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              View in Transaction History
            </button>
          </div>
        </div>
      )}

      {/* Helpful Collect prompt only when eggs are actually due or show 24h cycle countdown */}
      {step === 'market' && farm.eggBasket === 0 && totalHens > 0 && (
        <div className="farm-card-teal rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-white">
          <span className="text-xs font-semibold tabular-nums">
            {collectableEggs > 0
              ? `Basket empty · ${collectableEggs} egg(s) ready to collect`
              : `Next egg ready in ${formatCycleCountdown(remainingMs)}`}
          </span>
          {collectableEggs > 0 && (
            <button
              type="button"
              onClick={onCollectEggs}
              className="rounded-full surface-lime border border-[#f2c33d] px-3 py-1 text-xs font-display font-black text-[#0f3800] cursor-pointer whitespace-nowrap"
            >
              Collect Eggs
            </button>
          )}
        </div>
      )}

      {/* ===================== STEP 1 OF 3 — MULTIPLE STORES ===================== */}
      {step === 'market' && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-[#6c4820] ml-1">Regular Market</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3">
          {EGG_MARKET_STORES.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => {
                setSelectedStoreId(store.id);
                setError(null);
                setSuccessMsg(null);
                if (farm.eggBasket > 0 && numericQty === 0) {
                  setEggQty('1');
                }
                setStep('method');
              }}
              className="w-full farm-card-cream rounded-[22px] px-3 sm:px-3.5 py-2.5 flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer hover:brightness-[0.98] active:scale-[0.99] transition"
            >
              <MarketStallSvg tone={store.awningTone} className="w-20 h-16 min-[380px]:w-24 min-[380px]:h-20 shrink-0" />
              <div className="flex-1 min-w-0 space-y-1.5">
                <h2 className="font-display font-black text-lg text-[#004f4a] leading-tight">
                  {store.name}
                </h2>
                <div className="inline-flex items-center justify-center rounded-full bg-gradient-to-b from-[#fff2b2] to-[#f4ca53] border-2 border-[#d99d1c] px-4 py-1 shadow-xs">
                  <span className="font-display font-black text-sm text-[#0f3a36] tabular-nums whitespace-nowrap">
                    Rs. {store.pricePerEgg}.00 / egg
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#6c4820] tabular-nums">
                  {store.minEggs}–{store.maxEggs} eggs
                </p>
              </div>
            </button>
          ))}
          </div>
        </div>
      )}

      {/* ===================== STEP 2 OF 3 — PAYMENT METHOD ===================== */}
      {step === 'method' && (
        <div className="space-y-3">
          {/* Selected Store Card (clean non-overlapping layout) */}
          <div className="farm-card-cream rounded-2xl p-3 flex items-center gap-3">
            <MarketStallSvg tone={selectedStore.awningTone} className="w-16 h-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-display font-black text-base text-[#004f4a] leading-tight">
                {selectedStore.name}
              </p>
              <p className="text-xs font-extrabold text-[#2c7a00] tabular-nums">
                Rs. {selectedStore.pricePerEgg}.00 / egg
              </p>
              <p className="text-[10px] font-semibold text-[#6c4820] tabular-nums">
                Limit: {selectedStore.minEggs}–{selectedStore.maxEggs} eggs
              </p>
            </div>
          </div>

          {/* 3 Radio Payment Method Cards */}
          <div className="space-y-2.5" role="radiogroup" aria-label="Select payout method">
            {(['EasyPaisa', 'Bank Transfer', 'JazzCash'] as MarketPayoutMethod[]).map((method) => {
              const active = payoutMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPayoutMethod(method)}
                  className={`w-full rounded-2xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer border-2 transition ${
                    active
                      ? 'surface-lime border-[#d8b400]'
                      : 'farm-card-cream border-[#e3b74c]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <MethodBadge method={method} />
                    <span className="h-7 w-[1.5px] bg-[#004f4a]/25" aria-hidden="true" />
                    <span
                      className={`font-display font-black text-lg ${
                        active ? 'text-[#0f3800]' : 'text-[#004f4a]'
                      }`}
                    >
                      {method}
                    </span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active ? 'bg-white border-[#006962]' : 'bg-white border-[#9e9482]'
                    }`}
                  >
                    {active && <span className="w-2.5 h-2.5 rounded-full bg-[#00746d]" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setStep('market')}
              className="text-xs font-bold text-[#006962] underline cursor-pointer"
            >
              Change Market
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              if (farm.eggBasket > 0 && numericQty === 0) setEggQty('1');
              setStep('submit');
            }}
            className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-[#0c3f00] font-display font-black text-lg cursor-pointer min-h-[52px]"
          >
            Continue
          </button>
        </div>
      )}

      {/* ===================== STEP 3 OF 3 — SELL EGGS FORM ===================== */}
      {step === 'submit' && (
        <form onSubmit={handleSubmitSale} className="space-y-3" noValidate>
          {/* Selected Market + Payout Method Card */}
          <div className="farm-card-cream rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
            <MarketStallSvg tone={selectedStore.awningTone} className="w-14 h-12 shrink-0" />
            <div className="min-w-0 flex-1 text-center">
              <p className="font-display font-black text-base text-[#004f4a] leading-tight">
                {selectedStore.name}
              </p>
              <p className="text-[11px] font-bold text-[#5a4124] tabular-nums">
                {payoutMethod} · PKR {selectedStore.pricePerEgg}.00 per egg
              </p>
            </div>
            <PaymentBrandIcon method={payoutMethod} className="w-10 h-10" />
          </div>

          {/* Available Balance Teal Bar */}
          <div className="farm-card-teal rounded-2xl px-4 py-2.5 flex items-center justify-between">
            <span className="font-display font-extrabold text-sm text-white">
              Available Balance
            </span>
            <span className="rounded-xl bg-[#fff4d4] border border-[#e3b74c] px-3.5 py-1 font-display font-black text-base text-[#004f4a] tabular-nums">
              {farm.eggBasket} Eggs
            </span>
          </div>

          {/* Egg Quantity + Select All */}
          <div className="space-y-1.5">
            <label htmlFor="sell-egg-qty" className="text-xs font-extrabold text-[#004f4a] block ml-1">
              Egg Quantity
            </label>
            <div className="flex items-center gap-2">
              <input
                id="sell-egg-qty"
                type="number"
                min={1}
                max={Math.max(1, farm.eggBasket)}
                value={eggQty}
                onChange={(e) => {
                  setEggQty(e.target.value);
                  if (error) setError(null);
                }}
                className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border-2 border-[#e3b74c] px-4 py-2 text-center font-display font-black text-lg text-[#004f4a] tabular-nums outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setEggQty(String(farm.eggBasket));
                  setError(null);
                }}
                className="rounded-full surface-lime border-2 border-[#e6be3a] px-4 py-2 font-display font-black text-xs text-[#0f3800] cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                Select All
              </button>
            </div>
          </div>

          {/* You Receive Teal Bar */}
          <div className="farm-card-teal rounded-2xl px-4 py-2.5 flex items-center justify-between">
            <span className="font-display font-extrabold text-sm text-white">You Receive</span>
            <span className="rounded-xl bg-[#fff4d4] border border-[#e3b74c] px-3.5 py-1 font-display font-black text-base text-[#004f4a] tabular-nums">
              Rs. {receiveAmount.toFixed(2)}
            </span>
          </div>

          {/* Payout Account Inputs */}
          <div className="farm-card-cream rounded-2xl p-4 space-y-3">
            {payoutMethod === 'Bank Transfer' ? (
              <>
                <div>
                  <label htmlFor="sell-bank-holder" className="text-xs font-extrabold text-[#004f4a] block mb-1">
                    Bankholder Name
                  </label>
                  <input
                    id="sell-bank-holder"
                    type="text"
                    maxLength={80}
                    value={bankHolderName}
                    onChange={(e) => {
                      setBankHolderName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., Muhammad Ali"
                    className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] placeholder:text-[#8c7b60] outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sell-bank-name" className="text-xs font-extrabold text-[#004f4a] block mb-1">
                    Bank Name
                  </label>
                  <select
                    id="sell-bank-name"
                    value={bankName}
                    onChange={(e) => {
                      setBankName(e.target.value);
                      if (error) setError(null);
                    }}
                    className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] outline-none"
                  >
                    <option value="">Select your bank</option>
                    {PAKISTAN_TOP_BANKS.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sell-bank-acc" className="text-xs font-extrabold text-[#004f4a] block mb-1">
                    Bank Account No.
                  </label>
                  <input
                    id="sell-bank-acc"
                    type="text"
                    maxLength={40}
                    value={bankAccountNo}
                    onChange={(e) => {
                      setBankAccountNo(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., 0102-0101234567 or IBAN"
                    className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] placeholder:text-[#8c7b60] outline-none"
                  />
                </div>
                <p className="text-[10px] text-[#6c4820]">
                  Your bank details are visible only to you and the admin for payout verification.
                  Request creates a <strong>Pending Withdrawal</strong>.
                </p>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="sell-acc-num" className="text-xs font-extrabold text-[#004f4a] block mb-1">
                    Account Number
                  </label>
                  <input
                    id="sell-acc-num"
                    type="text"
                    maxLength={24}
                    value={accountNumber}
                    onChange={(e) => {
                      setAccountNumber(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., 03XXXXXXXXX"
                    className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] placeholder:text-[#8c7b60] outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sell-acc-name" className="text-xs font-extrabold text-[#004f4a] block mb-1">
                    Account Name
                  </label>
                  <input
                    id="sell-acc-name"
                    type="text"
                    maxLength={80}
                    value={accountName}
                    onChange={(e) => {
                      setAccountName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., Account Holder Name"
                    className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] placeholder:text-[#8c7b60] outline-none"
                  />
                </div>
                <p className="text-[10px] text-[#6c4820]">
                  Only the last 4 digits of your account reference are saved. Request creates a{' '}
                  <strong>Pending Withdrawal</strong>.
                </p>
              </>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3 py-2 text-xs font-semibold text-[#8f2410]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || farm.eggBasket === 0}
            className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-[#0c3f00] font-display font-black text-lg cursor-pointer min-h-[52px] flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" />}
            {busy ? 'Submitting...' : 'Submit Request'}
          </button>

          <div>
            <button
              type="button"
              onClick={() => setStep('market')}
              className="text-xs font-bold text-[#006962] underline cursor-pointer"
            >
              Change market
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
