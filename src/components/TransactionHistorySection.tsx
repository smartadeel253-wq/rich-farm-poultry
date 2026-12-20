import React, { useMemo, useState } from 'react';
import {
  DepositRequestRecord,
  FarmState,
  HenOrderRecord,
  WithdrawRequestRecord,
} from '../utils/farmLogic';

type HistoryCategory = 'buy' | 'sell' | 'credits' | 'referral' | 'rewards';
type StatusFilter = 'all' | 'success' | 'pending' | 'rejected';

interface TransactionHistorySectionProps {
  farm: FarmState;
  henOrders: HenOrderRecord[];
  depositRequests: DepositRequestRecord[];
  withdrawRequests: WithdrawRequestRecord[];
}

const CATEGORY_TABS: { id: HistoryCategory; label: string; subtitle: string; emptyLabel: string }[] = [
  { id: 'buy', label: 'Buy Hens', subtitle: 'Deposit History', emptyLabel: 'No deposit history found for this account.' },
  { id: 'sell', label: 'Sell Eggs', subtitle: 'Egg Sell History', emptyLabel: 'No egg sell history found for this account.' },
  { id: 'credits', label: 'Egg Credits', subtitle: 'Egg Credits History', emptyLabel: 'No egg credit history found for this account.' },
  { id: 'referral', label: 'Referral Eggs', subtitle: 'Referral Bonus History', emptyLabel: 'No referral egg history found for this account.' },
  { id: 'rewards', label: 'Rewards', subtitle: 'Rewards & Withdraw History', emptyLabel: 'No rewards history found for this account.' },
];

const STATUS_PILLS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'success', label: 'Success' },
  { id: 'pending', label: 'Pending' },
  { id: 'rejected', label: 'Rejected' },
];

interface HistoryRow {
  id: string;
  title: string;
  subtitle: string;
  amountLabel: string;
  statusRaw: string;
  statusBucket: Exclude<StatusFilter, 'all'>;
  timestamp: number;
}

function classifyStatus(raw: string): Exclude<StatusFilter, 'all'> {
  const s = raw.toLowerCase();
  if (s.includes('reject') || s.includes('cancel') || s.includes('fail')) return 'rejected';
  if (s.includes('pending') || s.includes('review')) return 'pending';
  return 'success';
}

export const TransactionHistorySection: React.FC<TransactionHistorySectionProps> = ({
  farm,
  henOrders,
  depositRequests,
  withdrawRequests,
}) => {
  const [category, setCategory] = useState<HistoryCategory>('buy');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const activeMeta = CATEGORY_TABS.find((t) => t.id === category) || CATEGORY_TABS[0];

  const rows = useMemo<HistoryRow[]>(() => {
    let list: HistoryRow[] = [];

    if (category === 'buy') {
      list = [
        ...henOrders.map((o) => ({
          id: `ord-${o.id}`,
          title: `Hen Order #${o.id.slice(-6).toUpperCase()} · ${o.totalQty} ${o.totalQty === 1 ? 'Hen' : 'Hens'}`,
          subtitle: `EasyPaisa${o.trxReference ? ` · TRX: ${o.trxReference}` : ''}`,
          amountLabel: `Rs. ${o.totalAmount}`,
          statusRaw: o.status,
          statusBucket: classifyStatus(o.status),
          timestamp: o.timestampMs,
        })),
        ...depositRequests.map((d) => ({
          id: `dep-${d.id}`,
          title: `Deposit Request (${d.method})`,
          subtitle: d.trxReference ? `Ref: ${d.trxReference}` : 'EasyPaisa placeholder',
          amountLabel: `Rs. ${d.amountCoins}`,
          statusRaw: d.status,
          statusBucket: classifyStatus(d.status),
          timestamp: d.timestampMs,
        })),
      ];
    } else if (category === 'sell') {
      list = farm.transactions
        .filter((t) => t.type === 'sell')
        .map((t) => ({
          id: t.id,
          title: t.title,
          subtitle: t.detail,
          amountLabel: `Rs. ${Math.abs(t.amountCoins)}`,
          statusRaw: t.status,
          statusBucket: classifyStatus(t.status),
          timestamp: t.timestamp,
        }));
    } else if (category === 'credits') {
      list = farm.transactions
        .filter((t) => t.type === 'collect' || t.type === 'feed')
        .map((t) => ({
          id: t.id,
          title: t.title,
          subtitle: t.detail,
          amountLabel: t.eggs ? `+${t.eggs} Eggs` : `${t.amountCoins} Rs.`,
          statusRaw: t.status,
          statusBucket: classifyStatus(t.status),
          timestamp: t.timestamp,
        }));
    } else if (category === 'referral') {
      list = farm.transactions
        .filter((t) => t.title.toLowerCase().includes('refer'))
        .map((t) => ({
          id: t.id,
          title: t.title,
          subtitle: t.detail,
          amountLabel: t.eggs ? `+${t.eggs} Eggs` : `Rs. ${t.amountCoins}`,
          statusRaw: t.status,
          statusBucket: classifyStatus(t.status),
          timestamp: t.timestamp,
        }));
    } else {
      list = [
        ...withdrawRequests.map((w) => ({
          id: `wd-${w.id}`,
          title: `Withdraw · ${w.method}`,
          subtitle: `${w.accountHolder} (${w.accountMasked})`,
          amountLabel: `Rs. ${w.amountCoins}`,
          statusRaw: w.status,
          statusBucket: classifyStatus(w.status),
          timestamp: w.timestampMs,
        })),
        ...farm.transactions
          .filter((t) => t.type === 'bonus')
          .map((t) => ({
            id: t.id,
            title: t.title,
            subtitle: t.detail,
            amountLabel: t.amountCoins ? `Rs. ${t.amountCoins}` : '0 Rs.',
            statusRaw: t.status,
            statusBucket: classifyStatus(t.status),
            timestamp: t.timestamp,
          })),
      ];
    }

    const q = search.trim().toLowerCase();
    return list
      .filter((r) => (statusFilter === 'all' ? true : r.statusBucket === statusFilter))
      .filter((r) =>
        q
          ? r.title.toLowerCase().includes(q) ||
            r.subtitle.toLowerCase().includes(q) ||
            r.amountLabel.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [category, depositRequests, farm.transactions, henOrders, search, statusFilter, withdrawRequests]);

  return (
    <section className="space-y-3 md:max-w-[780px] md:mx-auto" aria-label="Transaction History">
      {/* Big Teal Pill Header matching Screenshot 7 */}
      <div className="w-full topbar-gloss-teal rounded-[28px] px-5 py-4 text-center">
        <h1 className="font-display font-black text-[1.75rem] text-white leading-tight">
          Transaction History
        </h1>
        <p className="text-xs font-semibold text-[#d2f5ef] mt-0.5">{activeMeta.subtitle}</p>
      </div>

      {/* 5-Tab Cream Pill Bar */}
      <div className="farm-card-cream rounded-full p-1 flex items-center sm:justify-center gap-1 overflow-x-auto">
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`rounded-full px-3 py-2 text-xs font-display font-extrabold whitespace-nowrap cursor-pointer transition shrink-0 ${
                active ? 'surface-lime text-[#0f3800]' : 'text-[#004f4a] hover:bg-[#ffeec9]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search + Status Filter Row */}
      <div className="space-y-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search transaction, plan or account"
          aria-label="Search transactions"
          className="w-full rounded-full bg-[#fffaf0] border border-[#e3b74c] px-4 py-2 text-xs font-semibold text-[#004f4a] placeholder:text-[#7f6a4b] outline-none"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_PILLS.map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-display font-extrabold border cursor-pointer transition ${
                  active
                    ? 'surface-lime border-[#c8a200] text-[#0f3800]'
                    : 'bg-[#fff9ea] border-[#e3b74c] text-[#004f4a]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results List or Empty Card */}
      {rows.length === 0 ? (
        <div className="farm-card-cream rounded-2xl px-4 py-6 text-center text-xs font-semibold text-[#5a4124]">
          {activeMeta.emptyLabel}
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="farm-card-cream rounded-2xl px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-display font-extrabold text-[#004f4a] truncate">{row.title}</p>
                <p className="text-[#6c4820] truncate">{row.subtitle}</p>
                <p className="text-[10px] text-[#8a6840] mt-0.5">
                  {new Date(row.timestamp).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-display font-black text-[#004f4a] tabular-nums">
                  {row.amountLabel}
                </p>
                <span
                  className={`inline-block mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    row.statusBucket === 'success'
                      ? 'bg-[#e6f9ec] text-[#14532d] border border-[#80d694]'
                      : row.statusBucket === 'rejected'
                        ? 'bg-[#fff0ec] text-[#8f2410] border border-[#e0705a]'
                        : 'bg-[#fff1d6] text-[#8a5500] border border-[#e6be70]'
                  }`}
                >
                  {row.statusRaw}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
