import React, { useState } from 'react';
import {
  ArrowDownLeft,
  Clock,
  Wallet,
  Hash,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  DepositRequestRecord,
  FarmState,
  MAX_DEPOSIT_COINS,
  MIN_DEPOSIT_COINS,
  PAYMENT_METHODS,
  PaymentMethod,
  TransactionType,
  WithdrawRequestRecord,
} from '../utils/farmLogic';
import { EasyPaisaLogo, PaymentBrandIcon } from './PaymentBrandIcons';

export type WalletSubTab = 'deposit' | 'history';

interface WalletSectionProps {
  farm: FarmState;
  depositRequests: DepositRequestRecord[];
  withdrawRequests: WithdrawRequestRecord[];
  subTab: WalletSubTab;
  onChangeSubTab: (tab: WalletSubTab) => void;
  onDeposit: (
    amount: number,
    method: PaymentMethod,
    trxReference: string,
    note: string,
  ) => Promise<{ ok: boolean; error?: string }>;
}

const PRESET_AMOUNTS = [100, 250, 500, 1000];
const HISTORY_FILTERS: { id: 'all' | TransactionType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'buy', label: 'Buy' },
  { id: 'sell', label: 'Sell' },
  { id: 'deposit', label: 'Deposit' },
  { id: 'withdraw', label: 'Egg Payouts' },
];

export const WalletSection: React.FC<WalletSectionProps> = ({
  farm,
  depositRequests,
  withdrawRequests,
  subTab,
  onChangeSubTab,
  onDeposit,
}) => {
  const [depositAmount, setDepositAmount] = useState('250');
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('Easypaisa (Coming Soon)');
  const [depositRef, setDepositRef] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [depositError, setDepositError] = useState<string | null>(null);
  const [depositBusy, setDepositBusy] = useState(false);

  const [historyFilter, setHistoryFilter] = useState<'all' | TransactionType>('all');

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepositError(null);
    setDepositBusy(true);
    try {
      const res = await onDeposit(Number(depositAmount), depositMethod, depositRef, depositNote);
      if (!res.ok) {
        setDepositError(res.error || 'Please check the entered amount.');
        return;
      }
      setDepositRef('');
      setDepositNote('');
    } finally {
      setDepositBusy(false);
    }
  };

  const filteredTx = farm.transactions.filter((tx) =>
    historyFilter === 'all' ? true : tx.type === historyFilter,
  );

  return (
    <div className="space-y-3.5 md:max-w-[620px] md:mx-auto">
      {/* Teal Gold-Framed Balance Overview */}
      <section className="ribbon-gold-wrap" aria-label="Wallet balance">
        <div className="surface-teal ribbon-gold-inner px-4 py-4 text-white text-center">
          <p className="text-xs font-semibold text-[#c9fff8]">Egg Sale Earnings</p>
          <p className="font-display font-black text-3xl tabular-nums mt-0.5 flex items-center justify-center gap-2">
            <Wallet className="w-6 h-6 text-[#ffe078]" />
            {farm.withdrawableCoins || 0} PKR
          </p>
          <p className="text-[11px] text-[#d6fff9] mt-1">
            Payouts are processed exclusively when you sell eggs to a store.
          </p>
          <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-white/15 text-xs tabular-nums">
            <div>
              <span className="block text-[#bceee9]">Farm Coins</span>
              <span className="font-extrabold text-white">{farm.coins}</span>
            </div>
            <div>
              <span className="block text-[#bceee9]">Pending Payout</span>
              <span className="font-extrabold text-[#ffe078]">{farm.pendingWithdrawCoins}</span>
            </div>
            <div>
              <span className="block text-[#bceee9]">Total Paid</span>
              <span className="font-extrabold text-white">{farm.totalWithdrawnCoins}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Segmented Sub-Tabs: Deposit | History (no direct money withdraw section) */}
      <div
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#f3dfbb] border border-[#dfb878]"
        role="tablist"
        aria-label="Wallet actions"
      >
        {[
          { id: 'deposit' as WalletSubTab, label: 'Deposit', icon: ArrowDownLeft },
          { id: 'history' as WalletSubTab, label: 'History', icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeSubTab(tab.id)}
              className={`rounded-xl py-2 px-2 text-xs font-display font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition min-h-[42px] ${
                active ? 'surface-teal text-white shadow-sm' : 'text-[#5a3b1f] hover:bg-[#fae8c7]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* DEPOSIT FORM (Easypaisa Placeholder + Real Persistent Request) */}
      {subTab === 'deposit' && (
        <div className="space-y-3.5">
          <section
            className="rounded-2xl bg-[#e9fbf0] border-2 border-[#39b54a] p-3.5 flex items-start gap-3"
            aria-label="Easypaisa payment gateway placeholder"
          >
            <EasyPaisaLogo className="w-11 h-11" />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm text-[#14532d] leading-tight">
                Easypaisa Gateway (Placeholder)
              </p>
              <p className="text-xs text-[#1f5c35] mt-1 leading-snug">
                Automatic Easypaisa merchant checkout will be connected here later. Deposit
                requests submitted below are saved to your account with the status{' '}
                <strong>Pending Integration</strong>.
              </p>
            </div>
          </section>

          <section className="gold-frame-soft rounded-[26px] p-4 space-y-3.5" aria-label="Submit deposit request">
            <h2 className="font-display font-extrabold text-xl text-[#005953] text-center">
              Deposit Request
            </h2>

            <div className="grid grid-cols-4 gap-2">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setDepositAmount(String(amt));
                    setDepositError(null);
                  }}
                  className={`rounded-xl py-2 text-xs font-extrabold tabular-nums border cursor-pointer min-h-[40px] transition ${
                    Number(depositAmount) === amt
                      ? 'surface-amber text-[#4d2100] border-[#d99100]'
                      : 'bg-[#fffaf0] text-[#5a3b1f] border-[#e0be86]'
                  }`}
                >
                  +{amt}
                </button>
              ))}
            </div>

            <form onSubmit={handleDepositSubmit} noValidate className="space-y-3">
              <div>
                <label
                  htmlFor="deposit-amount"
                  className="text-xs font-bold text-[#005953] block mb-1 ml-1"
                >
                  Amount (PKR / Coins)
                </label>
                <div className="farm-input-well rounded-2xl px-3.5 py-2 flex items-center gap-2.5 min-h-[50px]">
                  <Hash className="w-5 h-5 text-[#007c74] shrink-0" />
                  <span className="w-[2px] h-6 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <input
                    id="deposit-amount"
                    type="number"
                    min={MIN_DEPOSIT_COINS}
                    max={MAX_DEPOSIT_COINS}
                    value={depositAmount}
                    onChange={(e) => {
                      setDepositAmount(e.target.value);
                      if (depositError) setDepositError(null);
                    }}
                    placeholder="Enter amount"
                    className="w-full bg-transparent text-[#0a4642] font-bold text-base tabular-nums outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="deposit-method"
                  className="text-xs font-bold text-[#005953] block mb-1 ml-1"
                >
                  Payment Method
                </label>
                <div className="farm-input-well rounded-2xl px-3 py-2 flex items-center gap-2.5 min-h-[54px]">
                  <PaymentBrandIcon method={depositMethod} className="w-9 h-9" />
                  <span className="w-[2px] h-6 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <select
                    id="deposit-method"
                    value={depositMethod}
                    onChange={(e) => setDepositMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-transparent text-[#0a4642] font-semibold text-sm outline-none"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="deposit-ref"
                  className="text-xs font-bold text-[#005953] block mb-1 ml-1"
                >
                  Transaction / Payment Reference (Optional)
                </label>
                <div className="farm-input-well rounded-2xl px-3.5 py-2 flex items-center gap-2.5 min-h-[50px]">
                  <Hash className="w-5 h-5 text-[#007c74] shrink-0" />
                  <span className="w-[2px] h-6 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <input
                    id="deposit-ref"
                    type="text"
                    maxLength={64}
                    value={depositRef}
                    onChange={(e) => setDepositRef(e.target.value)}
                    placeholder="e.g., EP-PENDING-001"
                    className="w-full bg-transparent text-[#0a4642] font-semibold text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="deposit-note"
                  className="text-xs font-bold text-[#005953] block mb-1 ml-1"
                >
                  Note (Optional)
                </label>
                <div className="farm-input-well rounded-2xl px-3.5 py-2 flex items-center gap-2.5 min-h-[50px]">
                  <FileText className="w-5 h-5 text-[#007c74] shrink-0" />
                  <span className="w-[2px] h-6 bg-[#e5b32e] rounded-full shrink-0" aria-hidden="true" />
                  <input
                    id="deposit-note"
                    type="text"
                    maxLength={160}
                    value={depositNote}
                    onChange={(e) => setDepositNote(e.target.value)}
                    placeholder="Any note for payment verification"
                    className="w-full bg-transparent text-[#0a4642] font-semibold text-sm outline-none"
                  />
                </div>
              </div>

              {depositError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3 py-2 text-xs font-semibold text-[#8f2410]"
                >
                  {depositError}
                </div>
              )}

              <button
                type="submit"
                disabled={depositBusy}
                className="pill-btn-gold w-full cursor-pointer disabled:opacity-70"
              >
                <span className="w-full rounded-full surface-green flex items-center justify-center gap-2 py-3 text-white font-display font-extrabold text-base min-h-[52px]">
                  {depositBusy ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <ArrowDownLeft className="w-5 h-5" />
                  )}
                  {depositBusy ? 'Saving Request...' : 'Save Deposit Request'}
                </span>
              </button>
            </form>
          </section>

          {depositRequests.length > 0 && (
            <section className="gold-frame-soft rounded-[24px] p-4 space-y-2">
              <h3 className="font-display font-extrabold text-sm text-[#005953]">
                Saved Deposit Requests ({depositRequests.length})
              </h3>
              <ul className="divide-y divide-[#ebd0a0]">
                {depositRequests.slice(0, 6).map((req) => (
                  <li key={req.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#004f4a] truncate">
                        {req.amountCoins} Coins · {req.method}
                      </p>
                      <p className="text-[#6c4820] truncate">
                        {req.trxReference ? `Ref: ${req.trxReference}` : 'Awaiting gateway link'}
                      </p>
                    </div>
                    <span className="font-bold text-[#8a5500] whitespace-nowrap">
                      {req.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* HISTORY LIST (includes read-only Egg Sale Payout statuses) */}
      {subTab === 'history' && (
        <div className="space-y-3.5">
          {withdrawRequests.length > 0 && (
            <section className="gold-frame-soft rounded-[24px] p-4 space-y-2" aria-label="Egg sale payout requests">
              <h3 className="font-display font-extrabold text-sm text-[#005953]">
                Egg Sale Payout Requests ({withdrawRequests.length})
              </h3>
              <ul className="divide-y divide-[#ebd0a0]">
                {withdrawRequests.slice(0, 8).map((req) => (
                  <li key={req.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#004f4a] truncate">
                        {req.amountCoins} PKR · {req.method}
                      </p>
                      <p className="text-[#6c4820] truncate">
                        {req.method === 'Bank Transfer' && req.bankName
                          ? `${req.bankName} · ${req.bankHolderName || req.accountHolder} (${req.bankAccountNo || req.accountMasked})`
                          : `${req.accountHolder} (${req.accountMasked})`}{' '}
                        · {new Date(req.timestampMs).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${
                        req.status === 'Approved'
                          ? 'bg-[#e6f9ec] text-[#14532d] border border-[#80d694]'
                          : req.status === 'Rejected'
                            ? 'bg-[#fff0ec] text-[#8f2410] border border-[#e0705a]'
                            : 'bg-[#fff1d6] text-[#8a5500] border border-[#e6be70]'
                      }`}
                    >
                      {req.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="gold-frame-soft rounded-[26px] p-4 space-y-3" aria-label="Transaction history">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-extrabold text-lg text-[#005953]">
                Live Transaction History
              </h2>
              <span className="text-xs font-bold text-[#6c4820] tabular-nums">
                {filteredTx.length} records
              </span>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {HISTORY_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer border transition ${
                    historyFilter === f.id
                      ? 'surface-teal text-white border-[#005853]'
                      : 'bg-[#fffaf0] text-[#5a3b1f] border-[#e2c289]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredTx.length === 0 ? (
              <p className="text-sm text-[#6c4820] text-center py-6">
                No transactions recorded for this filter yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#ebd0a0]">
                {filteredTx.map((tx) => {
                  const isPositive = tx.amountCoins > 0;
                  const amountLabel =
                    tx.amountCoins !== 0
                      ? `${isPositive ? '+' : ''}${tx.amountCoins} coins`
                      : tx.eggs
                        ? `${tx.eggs > 0 ? '+' : ''}${tx.eggs} eggs`
                        : tx.status;
                  return (
                    <li key={tx.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#004f4a] truncate">{tx.title}</p>
                        <p className="text-xs text-[#6c4820] truncate">{tx.detail}</p>
                        <p className="text-[11px] text-[#846239] mt-0.5">
                          {tx.status} · {new Date(tx.timestamp).toLocaleDateString()}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-extrabold tabular-nums whitespace-nowrap pt-0.5 ${
                          tx.amountCoins > 0
                            ? 'text-[#2c7a00]'
                            : tx.amountCoins < 0
                              ? 'text-[#a33319]'
                              : 'text-[#00746d]'
                        }`}
                      >
                        {amountLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
