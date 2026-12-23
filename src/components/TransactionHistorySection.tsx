import React, { useMemo, useState } from 'react';
import {
  Eye,
  X,
  RotateCcw,
  Download,
  Loader2,
  ReceiptText,
} from 'lucide-react';
import {
  DepositRequestRecord,
  FarmState,
  HenOrderRecord,
  PaymentProofRecord,
  RefundRequestRecord,
  TransactionEntry,
  WithdrawRequestRecord,
} from '../utils/farmLogic';
import { fetchPaymentProof } from '../lib/farmService';

type HistoryCategory = 'buy' | 'sell' | 'credits' | 'referral' | 'rewards';
type StatusFilter = 'all' | 'success' | 'pending' | 'rejected';

interface TransactionHistorySectionProps {
  farm: FarmState;
  henOrders: HenOrderRecord[];
  depositRequests: DepositRequestRecord[];
  withdrawRequests: WithdrawRequestRecord[];
  refundRequests?: RefundRequestRecord[];
  onSubmitRefundRequest?: (
    tx: TransactionEntry,
    reason: string,
  ) => Promise<{ ok: boolean; error?: string }>;
}

const CATEGORY_TABS: { id: HistoryCategory; label: string; subtitle: string; emptyLabel: string }[] = [
  { id: 'buy', label: 'Buy Hens', subtitle: 'Deposit & Order Receipts', emptyLabel: 'No deposit history found for this account.' },
  { id: 'sell', label: 'Sell Eggs', subtitle: 'Egg Sell History & Refunds', emptyLabel: 'No egg sell history found for this account.' },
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
  proofId?: string;
  rawTx?: TransactionEntry;
  details: Array<{ label: string; value: string }>;
  canRefund?: boolean;
}

function classifyStatus(raw: string): Exclude<StatusFilter, 'all'> {
  const s = raw.toLowerCase();
  if (s.includes('reject') || s.includes('cancel') || s.includes('fail')) return 'rejected';
  if (s.includes('pending') || s.includes('review') || s.includes('requested')) return 'pending';
  return 'success';
}

function fmtDateTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const TransactionHistorySection: React.FC<TransactionHistorySectionProps> = ({
  farm,
  henOrders,
  depositRequests,
  withdrawRequests,
  refundRequests = [],
  onSubmitRefundRequest,
}) => {
  const [category, setCategory] = useState<HistoryCategory>('buy');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [detailRow, setDetailRow] = useState<HistoryRow | null>(null);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofData, setProofData] = useState<PaymentProofRecord | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  const [refundTargetTx, setRefundTargetTx] = useState<TransactionEntry | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

  const activeMeta = CATEGORY_TABS.find((t) => t.id === category) || CATEGORY_TABS[0];

  const refundByTxId = useMemo(() => {
    const map: Record<string, RefundRequestRecord> = {};
    for (const r of refundRequests) {
      if (r.txId && !map[r.txId]) map[r.txId] = r;
    }
    return map;
  }, [refundRequests]);

  const rows = useMemo<HistoryRow[]>(() => {
    let list: HistoryRow[] = [];

    if (category === 'buy') {
      list = [
        ...henOrders.map((o) => {
          const firstItem = o.items[0];
          const unitPrice =
            firstItem?.unitPrice || (o.totalQty > 0 ? Math.round(o.totalAmount / o.totalQty) : 0);
          return {
            id: `ord-${o.id}`,
            title: `Hen Order #${o.id.slice(-6).toUpperCase()} · ${o.totalQty} ${o.totalQty === 1 ? 'Hen' : 'Hens'}`,
            subtitle: `EasyPaisa · Rs. ${unitPrice}/hen × ${o.totalQty}${o.trxReference ? ` · TRX: ${o.trxReference}` : ''}`,
            amountLabel: `Rs. ${o.totalAmount}`,
            statusRaw: o.status,
            statusBucket: classifyStatus(o.status),
            timestamp: o.timestampMs,
            proofId: o.proofId || (o.mobileHint?.startsWith('img:') ? o.id : undefined),
            details: [
              { label: 'Receipt / Order ID', value: o.id },
              { label: 'Type', value: 'Hen Purchase (Deposit)' },
              { label: 'Status', value: o.status },
              { label: 'Date & Time', value: fmtDateTime(o.timestampMs) },
              { label: 'Items', value: o.items.map((i) => `${i.qty}× ${i.name}`).join(', ') },
              { label: 'Quantity', value: `${o.totalQty} hen(s)` },
              { label: 'Unit Price', value: `Rs. ${unitPrice}.00` },
              { label: 'Total Paid', value: `Rs. ${o.totalAmount}.00` },
              { label: 'Payment Method', value: o.paymentMethod || 'EasyPaisa' },
              { label: 'TRX Reference', value: o.trxReference || '—' },
              { label: 'Attachment', value: o.mobileHint || '—' },
              { label: 'Linked TX ID', value: o.txId || '—' },
            ],
          };
        }),
        ...depositRequests.map((d) => ({
          id: `dep-${d.id}`,
          title: `Deposit Request · ${d.method}`,
          subtitle: `Rs. ${d.amountCoins}${d.trxReference ? ` · Ref: ${d.trxReference}` : ' · EasyPaisa'}`,
          amountLabel: `Rs. ${d.amountCoins}`,
          statusRaw: d.status,
          statusBucket: classifyStatus(d.status),
          timestamp: d.timestampMs,
          proofId: d.proofId,
          details: [
            { label: 'Deposit ID', value: d.id },
            { label: 'Type', value: 'Wallet Deposit Receipt' },
            { label: 'Status', value: d.status },
            { label: 'Date & Time', value: fmtDateTime(d.timestampMs) },
            { label: 'Method', value: d.method },
            { label: 'Amount', value: `Rs. ${d.amountCoins}.00` },
            { label: 'TRX Reference', value: d.trxReference || '—' },
            { label: 'Note', value: d.note || '—' },
            { label: 'Linked TX ID', value: d.txId || '—' },
          ],
        })),
      ];
    } else if (category === 'sell') {
      list = farm.transactions
        .filter((t) => t.type === 'sell')
        .map((t) => {
          const linkedRefund = refundByTxId[t.id];
          const statusLabel = linkedRefund
            ? linkedRefund.status === 'Approved'
              ? 'Refunded'
              : linkedRefund.status === 'Pending'
                ? 'Refund Requested'
                : t.status
            : t.status;
          const alreadyRefundedOrPending =
            statusLabel === 'Refunded' ||
            statusLabel === 'Refund Requested' ||
            t.refundStatus === 'Pending' ||
            t.refundStatus === 'Approved' ||
            linkedRefund?.status === 'Pending' ||
            linkedRefund?.status === 'Approved';
          const eggsSold = Math.abs(t.eggs || t.qty || 0);
          return {
            id: t.id,
            title: t.title,
            subtitle: t.detail,
            amountLabel: `Rs. ${Math.abs(t.amountCoins)}`,
            statusRaw: statusLabel,
            statusBucket: classifyStatus(statusLabel),
            timestamp: t.timestamp,
            rawTx: t,
            canRefund: Boolean(onSubmitRefundRequest) && !alreadyRefundedOrPending,
            details: [
              { label: 'Transaction ID', value: t.id },
              { label: 'Request ID', value: t.requestId || '—' },
              { label: 'Type', value: 'Egg Sale' },
              { label: 'Status', value: statusLabel },
              { label: 'Date & Time', value: fmtDateTime(t.timestamp) },
              { label: 'Store / Buyer', value: t.storeName || t.title.replace(/^Sold to\s*/i, '') },
              { label: 'Eggs Sold', value: eggsSold > 0 ? `${eggsSold} egg(s)` : '—' },
              { label: 'Price per Egg', value: t.unitPrice ? `Rs. ${t.unitPrice}.00` : '—' },
              { label: 'Total Payout', value: `Rs. ${Math.abs(t.amountCoins)}.00` },
              { label: 'Payout Method', value: t.method || '—' },
              {
                label: t.method === 'Bank Transfer' || t.bankName ? 'Bank Holder Name' : 'Account Holder Name',
                value: t.bankHolderName || t.accountHolder || '—',
              },
              ...(t.bankName ? [{ label: 'Bank Name', value: t.bankName }] : []),
              {
                label: t.method === 'Bank Transfer' || t.bankName ? 'Bank Account Number' : 'Account Number / Ref',
                value: t.bankAccountNo || t.accountMasked || '—',
              },
              {
                label: 'Refund Status',
                value: linkedRefund?.status || (t.refundStatus && t.refundStatus !== 'none' ? t.refundStatus : 'None'),
              },
            ],
          };
        });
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
          rawTx: t,
          details: [
            { label: 'Transaction ID', value: t.id },
            { label: 'Type', value: t.type === 'collect' ? 'Egg Credit / Collection' : 'Flock Care' },
            { label: 'Status', value: t.status },
            { label: 'Date & Time', value: fmtDateTime(t.timestamp) },
            { label: 'Eggs', value: t.eggs ? `+${t.eggs}` : '0' },
            { label: 'Amount', value: `Rs. ${t.amountCoins}` },
            { label: 'Detail', value: t.detail || '—' },
          ],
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
          rawTx: t,
          details: [
            { label: 'Transaction ID', value: t.id },
            { label: 'Type', value: 'Referral Egg Bonus' },
            { label: 'Level / Method', value: t.method || 'Affiliate' },
            { label: 'Status', value: t.status },
            { label: 'Date & Time', value: fmtDateTime(t.timestamp) },
            { label: 'Bonus Eggs', value: t.eggs ? `+${t.eggs} egg(s)` : '0' },
            { label: 'Detail', value: t.detail || '—' },
          ],
        }));
    } else {
      list = [
        ...withdrawRequests.map((w) => ({
          id: `wd-${w.id}`,
          title: `Egg Sale Payout · ${w.method}`,
          subtitle: `${w.bankName ? `${w.bankName} · ` : ''}${w.bankHolderName || w.accountHolder} (${w.bankAccountNo || w.accountMasked})`,
          amountLabel: `Rs. ${w.amountCoins}`,
          statusRaw: w.status,
          statusBucket: classifyStatus(w.status),
          timestamp: w.timestampMs,
          details: [
            { label: 'Request ID', value: w.id },
            { label: 'Type', value: 'Egg Sale Payout Request' },
            { label: 'Status', value: w.status },
            { label: 'Date & Time', value: fmtDateTime(w.timestampMs) },
            ...(w.storeName ? [{ label: 'Store / Buyer', value: w.storeName }] : []),
            ...(w.eggsSold && w.eggsSold > 0 ? [{ label: 'Eggs Sold', value: `${w.eggsSold} egg(s)` }] : []),
            ...(w.unitPrice ? [{ label: 'Price per Egg', value: `Rs. ${w.unitPrice}.00` }] : []),
            { label: 'Amount', value: `Rs. ${w.amountCoins}.00` },
            { label: 'Method', value: w.method === 'Easypaisa (Coming Soon)' ? 'Easypaisa' : w.method },
            {
              label: w.method === 'Bank Transfer' || w.bankName ? 'Bank Holder Name' : 'Account Holder Name',
              value: w.bankHolderName || w.accountHolder || '—',
            },
            ...(w.bankName ? [{ label: 'Bank Name', value: w.bankName }] : []),
            {
              label: w.method === 'Bank Transfer' || w.bankName ? 'Bank Account Number' : 'Account Number / Ref',
              value: w.bankAccountNo || w.accountNumber || w.accountMasked || '—',
            },
            { label: 'Linked TX ID', value: w.txId || '—' },
          ],
        })),
        ...farm.transactions
          .filter((t) => t.type === 'bonus')
          .map((t) => ({
            id: t.id,
            title: t.title,
            subtitle: t.detail,
            amountLabel: t.eggs ? `+${t.eggs} Eggs` : `Rs. ${t.amountCoins}`,
            statusRaw: t.status,
            statusBucket: classifyStatus(t.status),
            timestamp: t.timestamp,
            rawTx: t,
            details: [
              { label: 'Transaction ID', value: t.id },
              { label: 'Type', value: 'Bonus / Reward' },
              { label: 'Status', value: t.status },
              { label: 'Date & Time', value: fmtDateTime(t.timestamp) },
              { label: 'Amount', value: `Rs. ${t.amountCoins}` },
              { label: 'Eggs', value: t.eggs ? `+${t.eggs}` : '0' },
              { label: 'Detail', value: t.detail || '—' },
            ],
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
            r.amountLabel.toLowerCase().includes(q) ||
            r.details.some((d) => d.value.toLowerCase().includes(q))
          : true,
      )
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [
    category,
    depositRequests,
    farm.transactions,
    henOrders,
    onSubmitRefundRequest,
    refundByTxId,
    search,
    statusFilter,
    withdrawRequests,
  ]);

  const openDetails = (row: HistoryRow) => {
    setDetailRow(row);
    setProofData(null);
    setProofError(null);
  };

  const handleLoadProof = async (proofId: string) => {
    setProofLoading(true);
    setProofError(null);
    try {
      const proof = await fetchPaymentProof(proofId);
      if (!proof || !proof.dataUrl) {
        setProofError('No payment screenshot file was stored for this older order.');
      } else {
        setProofData(proof);
      }
    } catch {
      setProofError('Could not load screenshot.');
    } finally {
      setProofLoading(false);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTargetTx || !onSubmitRefundRequest) return;
    setRefundBusy(true);
    setRefundError(null);
    try {
      const res = await onSubmitRefundRequest(refundTargetTx, refundReason);
      if (!res.ok) {
        setRefundError(res.error || 'Could not submit refund request.');
        return;
      }
      setRefundTargetTx(null);
      setRefundReason('');
    } finally {
      setRefundBusy(false);
    }
  };

  return (
    <section className="space-y-3 md:max-w-[780px] md:mx-auto" aria-label="Transaction History">
      {/* Big Teal Pill Header */}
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
          placeholder="Search receipt ID, TRX, store or account"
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
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li
              key={row.id}
              className="farm-card-cream rounded-2xl px-3.5 py-3 space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-[#004f4a] truncate">{row.title}</p>
                  <p className="text-[#6c4820] break-words">{row.subtitle}</p>
                  <p className="text-[10px] text-[#8a6840] mt-0.5">
                    {fmtDateTime(row.timestamp)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display font-black text-sm text-[#004f4a] tabular-nums">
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
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#ebd0a0]">
                <button
                  type="button"
                  onClick={() => openDetails(row)}
                  className="inline-flex items-center gap-1 rounded-full surface-teal border border-[#f2c33d] px-3 py-1 text-[11px] font-display font-extrabold text-white cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View Details
                </button>
                {row.canRefund && row.rawTx && (
                  <button
                    type="button"
                    onClick={() => {
                      setRefundTargetTx(row.rawTx!);
                      setRefundReason('');
                      setRefundError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-full surface-amber border border-[#d99100] px-3 py-1 text-[11px] font-display font-extrabold text-[#4d2100] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Refund
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* VIEW DETAILS / RECEIPT MODAL */}
      {detailRow && (
        <div
          className="fixed inset-0 z-[80] bg-[#162d29]/65 backdrop-blur-xs flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Transaction receipt details"
          onClick={() => setDetailRow(null)}
        >
          <div
            className="w-full max-w-[440px] max-h-[88vh] rounded-[26px] border-2 border-[#f2c33d] bg-[#fff8e6] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="topbar-gloss-teal px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <h2 className="font-display font-black text-base text-white flex items-center gap-2 truncate">
                <ReceiptText className="w-5 h-5 text-[#ffe078] shrink-0" />
                Transaction Receipt
              </h2>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                aria-label="Close receipt modal"
                className="w-8 h-8 rounded-full bg-[#004440] border border-[#f2c33d] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              <div className="rounded-2xl bg-white border border-[#e5c17d] p-3 text-center">
                <p className="font-display font-black text-lg text-[#004f4a]">{detailRow.title}</p>
                <p className="font-display font-black text-2xl text-[#2c7a00] tabular-nums mt-0.5">
                  {detailRow.amountLabel}
                </p>
                <span className="inline-block mt-1 rounded-full bg-[#fff1d6] border border-[#e6be70] px-2.5 py-0.5 text-[11px] font-bold text-[#78350f]">
                  {detailRow.statusRaw}
                </span>
              </div>

              <dl className="rounded-2xl bg-[#fffdf7] border border-[#e5c17d] divide-y divide-[#f0deb3] text-xs">
                {detailRow.details.map((d) => (
                  <div key={d.label} className="px-3 py-2 flex items-start justify-between gap-3">
                    <dt className="font-bold text-[#6c4820] shrink-0">{d.label}</dt>
                    <dd className="font-extrabold text-[#004f4a] text-right break-all">{d.value}</dd>
                  </div>
                ))}
              </dl>

              {detailRow.proofId && (
                <div className="rounded-2xl bg-[#fffdf7] border border-[#e5c17d] p-3 space-y-2 text-center">
                  {!proofData && (
                    <button
                      type="button"
                      disabled={proofLoading}
                      onClick={() => void handleLoadProof(detailRow.proofId!)}
                      className="w-full rounded-full surface-teal border border-[#f2c33d] py-2 text-xs font-display font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {proofLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                      {proofLoading ? 'Loading Screenshot...' : 'View Payment Screenshot'}
                    </button>
                  )}
                  {proofError && <p className="text-[11px] font-semibold text-[#8f2410]">{proofError}</p>}
                  {proofData && (
                    <div className="space-y-2">
                      <img
                        src={proofData.dataUrl}
                        alt={proofData.fileName}
                        className="w-full max-h-64 object-contain rounded-xl border border-[#e3b74c] bg-white"
                      />
                      <a
                        href={proofData.dataUrl}
                        download={proofData.fileName || 'payment-proof.jpg'}
                        className="w-full rounded-full surface-lime border border-[#f2c33d] py-2 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1.5 no-underline"
                      >
                        <Download className="w-4 h-4" />
                        Download Screenshot
                      </a>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#0f3800] cursor-pointer"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REFUND REQUEST MODAL */}
      {refundTargetTx && (
        <div
          className="fixed inset-0 z-[80] bg-[#162d29]/65 backdrop-blur-xs flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Request egg sale refund"
          onClick={() => setRefundTargetTx(null)}
        >
          <form
            onSubmit={handleConfirmRefund}
            className="w-full max-w-[400px] rounded-[26px] border-2 border-[#f2c33d] bg-[#fff8e6] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="topbar-gloss-teal px-4 py-3 flex items-center justify-between gap-2">
              <h2 className="font-display font-black text-base text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#ffe078]" />
                Request Egg Sale Refund
              </h2>
              <button
                type="button"
                onClick={() => setRefundTargetTx(null)}
                aria-label="Close refund dialog"
                className="w-8 h-8 rounded-full bg-[#004440] border border-[#f2c33d] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <p className="text-[#4a2e10] leading-relaxed">
                Submitting a refund for <strong>{refundTargetTx.title}</strong> (
                <strong>{Math.abs(refundTargetTx.eggs || refundTargetTx.qty || 1)} egg(s)</strong> ·{' '}
                <strong>Rs. {Math.abs(refundTargetTx.amountCoins)}</strong>) sends it to the admin for
                approval. Once approved, your eggs will be restored to your basket.
              </p>

              <label className="block space-y-1">
                <span className="font-bold text-[#004f4a]">Reason (optional)</span>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g., Selected wrong payout account or want to keep eggs"
                  className="w-full rounded-xl bg-white border border-[#d7b575] p-2.5 text-xs font-semibold text-[#004f4a] outline-none resize-none"
                />
              </label>

              {refundError && (
                <p className="rounded-xl bg-[#fff0ec] border border-[#e0705a] px-3 py-2 font-semibold text-[#8f2410]">
                  {refundError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRefundTargetTx(null)}
                  className="rounded-full bg-white border border-[#d8b36a] py-2 font-display font-extrabold text-[#004f4a] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundBusy}
                  className="rounded-full surface-amber border-2 border-[#d99100] py-2 font-display font-black text-[#4d2100] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {refundBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {refundBusy ? 'Sending...' : 'Submit Refund'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

