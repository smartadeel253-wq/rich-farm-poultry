import React, { useRef, useState } from 'react';
import {
  ShoppingCart,
  Minus,
  Plus,
  Coins,
  Calendar,
  Users,
  CheckCircle2,
  Copy,
  Check,
  UploadCloud,
  Loader2,
  History,
} from 'lucide-react';
import {
  AppSettings,
  CartItem,
  EASYPAISA_PLACEHOLDER,
  FARMI_HEN_PLAN,
  FarmState,
  HenOrderRecord,
} from '../utils/farmLogic';
import { EggCrestIcon } from './BrandMark';
import { BankTransferLogo, EasyPaisaLogo } from './PaymentBrandIcons';

interface ProofUploadPayload {
  dataUrl: string;
  fileName: string;
  mimeType: string;
}

interface BuyCartSectionProps {
  farm: FarmState;
  cart: CartItem[];
  henOrders: HenOrderRecord[];
  appSettings?: AppSettings;
  onSubmitDirectOrder: (
    item: CartItem,
    trxReference: string,
    screenshotLabel: string,
    proofData?: ProofUploadPayload | null,
  ) => Promise<{ ok: boolean; error?: string; orderId?: string }>;
  onOpenHistory: () => void;
}

async function compressPaymentImage(file: File): Promise<ProofUploadPayload | null> {
  if (!file.type.startsWith('image/')) return null;
  const rawDataUrl = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
  if (!rawDataUrl) return null;
  if (rawDataUrl.length <= 600000) {
    return { dataUrl: rawDataUrl, fileName: file.name, mimeType: file.type || 'image/jpeg' };
  }

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = rawDataUrl;
  });
  if (!img) return null;

  const attempts: Array<{ maxW: number; quality: number }> = [
    { maxW: 1280, quality: 0.72 },
    { maxW: 960, quality: 0.58 },
    { maxW: 720, quality: 0.45 },
  ];
  for (const { maxW, quality } of attempts) {
    const scale = Math.min(1, maxW / Math.max(1, img.width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= 650000) {
      return { dataUrl: out, fileName: file.name, mimeType: 'image/jpeg' };
    }
  }
  return null;
}

const EasyPaisaBadge: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <EasyPaisaLogo className={size === 'sm' ? 'w-9 h-9' : 'w-11 h-11'} />
);

export const BuyCartSection: React.FC<BuyCartSectionProps> = ({
  henOrders,
  appSettings,
  onSubmitDirectOrder,
  onOpenHistory,
}) => {
  const [step, setStep] = useState<'plan' | 'qty' | 'method' | 'details'>('plan');
  const [quantity, setQuantity] = useState<number>(1);
  const [trxId, setTrxId] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [proofPayload, setProofPayload] = useState<ProofUploadPayload | null>(null);
  const [copiedField, setCopiedField] = useState<
    'name' | 'number' | 'bankHolder' | 'bankName' | 'bankAccountNo' | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const henUnitPrice = appSettings?.henPriceRs ?? FARMI_HEN_PLAN.priceRs;
  const referRate = appSettings?.referEggsBonus ?? FARMI_HEN_PLAN.referEggs;
  const easyPaisaName =
    appSettings?.easyPaisaAccountName?.trim() || EASYPAISA_PLACEHOLDER.accountName;
  const easyPaisaNumber =
    appSettings?.easyPaisaAccountNumber?.trim() || EASYPAISA_PLACEHOLDER.accountNumber;
  const hasBankInfo = Boolean(
    appSettings?.bankAccountNo?.trim() || appSettings?.bankName?.trim() || appSettings?.bankHolderName?.trim(),
  );
  const totalAmount = quantity * henUnitPrice;
  const pendingOrdersCount = henOrders.filter(
    (o) => o.status === 'Pending Easypaisa Verification',
  ).length;

  const setQtySafe = (val: number) => {
    const clean = Math.floor(val);
    if (!Number.isFinite(clean)) return;
    setQuantity(Math.max(1, clean));
  };

  const handleCopy = async (
    field: 'name' | 'number' | 'bankHolder' | 'bankName' | 'bankAccountNo',
    value: string,
  ) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Ignore clipboard failures.
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotName(file.name);
    setError(null);
    const compressed = await compressPaymentImage(file);
    if (compressed) {
      setProofPayload(compressed);
      setScreenshotPreview(compressed.dataUrl);
    } else {
      setProofPayload(null);
      setScreenshotPreview(null);
      setError('Could not process image. Please upload a smaller JPG or PNG screenshot.');
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!trxId.trim()) {
      setError('Please enter your EasyPaisa Transaction ID.');
      return;
    }
    if (!screenshotName || !proofPayload) {
      setError('Please upload your payment screenshot before submitting.');
      return;
    }
    setBusy(true);
    try {
      const orderItem: CartItem = {
        breedId: FARMI_HEN_PLAN.breedId,
        name: FARMI_HEN_PLAN.name,
        unitPrice: henUnitPrice,
        qty: quantity,
        imageUrl: FARMI_HEN_PLAN.imageUrl,
      };
      const shotMeta = `img:${screenshotName.slice(0, 19)}`;
      const res = await onSubmitDirectOrder(orderItem, trxId.trim(), shotMeta, proofPayload);
      if (!res.ok) {
        setError(res.error || 'Could not submit payment request. Please try again.');
        return;
      }
      setLastOrderId(res.orderId || 'ORDER');
      setTrxId('');
      setScreenshotName('');
      setScreenshotPreview(null);
      setProofPayload(null);
      setQuantity(1);
      setStep('plan');
    } finally {
      setBusy(false);
    }
  };

  const stepNumber = step === 'method' ? 2 : step === 'details' ? 3 : 1;
  const stepHeading =
    step === 'method' ? 'Payment Method' : step === 'details' ? 'Payment Details' : 'Select Hens';

  return (
    <section className="space-y-3 md:max-w-[680px] md:mx-auto" aria-label="Buy Farmi Hens">
      {/* Step Pill + Glossy Teal Header Pill */}
      <div className="flex flex-col items-center gap-1.5">
        <span className="inline-flex items-center rounded-full topbar-gloss-teal px-4 py-0.5 text-[11px] font-display font-extrabold tracking-wider text-white">
          STEP {stepNumber} OF 3
        </span>
        <div className="w-full max-w-[300px] rounded-full topbar-gloss-teal px-5 py-2 text-center">
          <h1 className="font-display font-extrabold text-[1.45rem] text-white leading-tight">
            {stepHeading}
          </h1>
        </div>
      </div>

      {/* Confirmation Banner after Order Submitted */}
      {lastOrderId && step === 'plan' && (
        <div className="rounded-2xl bg-[#e9fbf0] border-2 border-[#39b54a] p-3 flex items-start gap-2.5 text-xs text-[#14532d]">
          <CheckCircle2 className="w-5 h-5 text-[#249c3d] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-display font-extrabold text-sm">Order Submitted!</p>
            <p>
              Order <strong>#{lastOrderId.slice(-6).toUpperCase()}</strong> is saved as{' '}
              <strong>Pending Easypaisa Verification</strong>.
            </p>
            <button
              type="button"
              onClick={onOpenHistory}
              className="mt-1.5 inline-flex items-center gap-1 font-extrabold text-[#006962] underline cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              View in Transaction History
            </button>
          </div>
        </div>
      )}

      {/* STEP 1A — FARMI HEN PLAN CARD */}
      {step === 'plan' && (
        <div className="space-y-3">
          <article className="farm-card-cream rounded-[28px] p-4 space-y-3.5">
            {/* Dark Teal Plan Header Pill */}
            <div className="farm-card-teal rounded-full px-3.5 py-2 flex items-center gap-3">
              <span className="w-12 h-12 rounded-full border-2 border-[#f2c33d] overflow-hidden bg-[#f59e0b] shrink-0">
                <img
                  src={FARMI_HEN_PLAN.imageUrl}
                  alt="Farmi Hen"
                  className="w-full h-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              </span>
              <span className="h-8 w-[1.5px] bg-[#f2c33d]/80 shrink-0" aria-hidden="true" />
              <h2 className="font-display font-black text-xl tracking-wide text-white">
                {FARMI_HEN_PLAN.name}
              </h2>
            </div>

            {/* 2x2 Info Grid on mobile -> 4 columns on md+ */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-[#fffdf7] border border-[#e6c481] p-2.5 flex items-center md:flex-col gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#fff1c9] border border-[#e9b63b] flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5 text-[#c77d00]" />
                </span>
                <div className="min-w-0 flex-1 w-full text-center">
                  <p className="text-[11px] font-bold text-[#6c4820] leading-none mb-1">Hen Price</p>
                  <span className="inline-block w-full rounded-full surface-teal text-white font-display font-extrabold text-xs py-1 px-2 tabular-nums whitespace-nowrap">
                    Rs. {henUnitPrice}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#fffdf7] border border-[#e6c481] p-2.5 flex items-center md:flex-col gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#fff1c9] border border-[#e9b63b] flex items-center justify-center shrink-0">
                  <EggCrestIcon className="w-6 h-6" />
                </span>
                <div className="min-w-0 flex-1 w-full text-center">
                  <p className="text-[11px] font-bold text-[#6c4820] leading-none mb-1">Daily Egg</p>
                  <span className="inline-block w-full rounded-full surface-teal text-white font-display font-extrabold text-xs py-1 px-2 tabular-nums whitespace-nowrap">
                    {appSettings?.dailyEggsPerHen ?? FARMI_HEN_PLAN.dailyEggs} Egg
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#fffdf7] border border-[#e6c481] p-2.5 flex items-center md:flex-col gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#e8fbf7] border border-[#72c7ba] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-[#00746d]" />
                </span>
                <div className="min-w-0 flex-1 w-full text-center">
                  <p className="text-[11px] font-bold text-[#6c4820] leading-none mb-1">Refer Egg</p>
                  <span className="inline-block w-full rounded-full surface-teal text-white font-display font-extrabold text-xs py-1 px-2 tabular-nums whitespace-nowrap">
                    L1: {referRate} · L2: 1
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#fffdf7] border border-[#e6c481] p-2.5 flex items-center md:flex-col gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#fff1c9] border border-[#e9b63b] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5 text-[#00746d]" />
                </span>
                <div className="min-w-0 flex-1 w-full text-center">
                  <p className="text-[11px] font-bold text-[#6c4820] leading-none mb-1">Days</p>
                  <span className="inline-block w-full rounded-full surface-teal text-white font-display font-extrabold text-xs py-1 px-2 tabular-nums whitespace-nowrap">
                    {FARMI_HEN_PLAN.durationDays} Days
                  </span>
                </div>
              </div>
            </div>

            {/* Buy Hen Lime Pill Button */}
            <button
              type="button"
              onClick={() => {
                setLastOrderId(null);
                setError(null);
                setStep('qty');
              }}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 px-5 flex items-center justify-center gap-3 text-[#0c3f00] font-display font-extrabold text-xl cursor-pointer min-h-[56px] transition-transform active:scale-[0.98]"
            >
              <ShoppingCart className="w-7 h-7 text-[#005953]" strokeWidth={2.5} />
              <span className="h-7 w-[1.5px] bg-white/80 rounded-full" aria-hidden="true" />
              <span className="text-white drop-shadow-[0_1.5px_2px_rgba(20,66,0,0.45)]">Buy Hen</span>
            </button>
          </article>

          {pendingOrdersCount > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="w-full farm-card-cream rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold text-[#005953] cursor-pointer"
            >
              <span>You have {pendingOrdersCount} pending hen order(s) awaiting verification</span>
              <span className="text-[#00746d] underline shrink-0 ml-2">View</span>
            </button>
          )}
        </div>
      )}

      {/* STEP 1B — QUANTITY SELECTION (Screenshot 3) */}
      {step === 'qty' && (
        <div className="space-y-3 flex flex-col items-center">
          <div className="relative w-full max-w-[260px] flex flex-col items-center">
            <div className="w-full aspect-[4/3] rounded-[28px] gold-frame p-[3px] overflow-hidden">
              <div className="w-full h-full rounded-[25px] bg-[#004f4a] overflow-hidden relative">
                <img
                  src={FARMI_HEN_PLAN.imageUrl}
                  alt="Farmi Hen with eggs"
                  className="w-full h-full object-cover object-center"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div className="-mt-4 relative z-10 rounded-full bg-[#fff8e6] border-2 border-[#e9b63b] px-6 py-1 shadow-sm">
              <span className="font-display font-black text-lg text-[#0f3a36]">
                {FARMI_HEN_PLAN.name}
              </span>
            </div>
            <div className="mt-1 rounded-full surface-teal border border-[#f2c33d] px-4 py-0.5">
              <span className="text-xs font-display font-extrabold text-white tabular-nums">
                {henUnitPrice} Rs per hen
              </span>
            </div>
          </div>

          {/* Quantity Picker Card */}
          <div className="w-full farm-card-cream rounded-[24px] p-4 space-y-3">
            <div className="flex justify-center">
              <span className="rounded-full surface-teal border border-[#f2c33d] px-5 py-0.5 text-xs font-display font-extrabold text-white">
                Quantity
              </span>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQtySafe(quantity - 1)}
                className="w-11 h-11 rounded-xl surface-teal border-2 border-[#f2c33d] text-white flex items-center justify-center cursor-pointer active:scale-95"
              >
                <Minus className="w-5 h-5" strokeWidth={2.8} />
              </button>
              <input
                type="number"
                min={1}
                aria-label="Hen quantity"
                value={quantity}
                onChange={(e) => setQtySafe(Number(e.target.value))}
                className="w-28 h-11 rounded-xl bg-[#fff8e8] border-2 border-[#e3b74c] text-center font-display font-black text-xl text-[#004f4a] tabular-nums outline-none"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQtySafe(quantity + 1)}
                className="w-11 h-11 rounded-xl surface-teal border-2 border-[#f2c33d] text-white flex items-center justify-center cursor-pointer active:scale-95"
              >
                <Plus className="w-5 h-5" strokeWidth={2.8} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1">
              {[1, 2, 5, 10].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuantity(preset)}
                  className={`rounded-xl py-1.5 text-sm font-display font-extrabold border-2 cursor-pointer tabular-nums min-h-[38px] ${
                    quantity === preset
                      ? 'surface-lime border-[#d8a100] text-[#0d3b00]'
                      : 'bg-[#fff9eb] border-[#e3b74c] text-[#004f4a]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Total Bar + Instant Starter Eggs Note */}
          <div className="w-full farm-card-cream rounded-2xl px-4 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-display font-extrabold text-base text-[#004f4a]">Total</span>
              <span className="rounded-full surface-teal border border-[#f2c33d] px-4 py-1 font-display font-black text-lg text-white tabular-nums">
                Rs. {totalAmount}
              </span>
            </div>
            <p className="text-[11px] font-bold text-[#2c7a00] text-center">
              Includes +{quantity} instant starter {quantity === 1 ? 'egg' : 'eggs'} credited upon approval!
            </p>
          </div>

          {/* Continue Button */}
          <button
            type="button"
            onClick={() => setStep('method')}
            className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-[#0c3f00] font-display font-black text-xl cursor-pointer min-h-[54px] transition-transform active:scale-[0.98]"
          >
            Continue
          </button>

          <button
            type="button"
            onClick={() => setStep('plan')}
            className="text-xs font-bold text-[#006962] underline cursor-pointer"
          >
            Back to plan details
          </button>
        </div>
      )}

      {/* STEP 2 OF 3 — PAYMENT METHOD (Screenshot 2) */}
      {step === 'method' && (
        <div className="space-y-3.5 pt-1">
          <div className="farm-card-teal rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl border border-[#f2c33d] overflow-hidden bg-[#f59e0b] shrink-0">
                <img
                  src={FARMI_HEN_PLAN.imageUrl}
                  alt="Hen"
                  className="w-full h-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              </span>
              <span className="font-display font-extrabold text-lg text-white tabular-nums">
                {quantity} {quantity === 1 ? 'Hen' : 'Hens'}
              </span>
            </div>
            <span className="rounded-xl bg-[#fff4d4] border border-[#e6b94c] px-3.5 py-1 font-display font-black text-lg text-[#0a3c38] tabular-nums">
              Rs. {totalAmount}
            </span>
          </div>

          {/* EasyPaisa Selected Radio Card */}
          <div className="rounded-2xl surface-lime border-2 border-[#f2c33d] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <EasyPaisaBadge />
              <span className="h-8 w-[1.5px] bg-[#0f4a00]/25" aria-hidden="true" />
              <span className="font-display font-black text-xl text-[#0f3800]">EasyPaisa</span>
            </div>
            <span
              className="w-6 h-6 rounded-full bg-white border-2 border-[#006f68] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <span className="w-3 h-3 rounded-full bg-[#00746d]" />
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep('details');
            }}
            className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3.5 text-[#0c3f00] font-display font-black text-lg cursor-pointer min-h-[54px] transition-transform active:scale-[0.98]"
          >
            View Account Details
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setStep('qty')}
              className="text-xs font-bold text-[#006962] underline cursor-pointer"
            >
              Change quantity
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 OF 3 — PAYMENT DETAILS (Screenshot 1, EasyPaisa PLACEHOLDER!) */}
      {step === 'details' && (
        <form onSubmit={handleSubmitRequest} className="space-y-3" noValidate>
          <div className="farm-card-teal rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="font-display font-extrabold text-base text-white">Send Amount</span>
            <span className="rounded-xl bg-[#fff4d4] border border-[#e6b94c] px-4 py-1 font-display font-black text-lg text-[#0a3c38] tabular-nums">
              Rs. {totalAmount}
            </span>
          </div>

          {/* EasyPaisa Account Card (PLACEHOLDER DETAILS) */}
          <div className="farm-card-cream rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-3 pb-2 border-b border-[#ecd096]">
              <EasyPaisaBadge />
              <span className="h-7 w-[1.5px] bg-[#d9b263]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display font-black text-lg text-[#004f4a] leading-tight">
                  {EASYPAISA_PLACEHOLDER.provider}
                </p>
                <p className="text-[11px] font-semibold text-[#8a5500]">
                  {EASYPAISA_PLACEHOLDER.note}
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-[#004f4a] block mb-1">
                Account Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={easyPaisaName}
                  className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border border-[#dfb870] px-3 py-2 text-sm font-bold text-[#004f4a] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy('name', easyPaisaName)}
                  className="rounded-xl surface-teal border border-[#f2c33d] px-3 py-2 text-xs font-extrabold text-white cursor-pointer min-h-[38px] flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'name' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'name' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-[#004f4a] block mb-1">
                Account Number
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={easyPaisaNumber}
                  className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border border-[#dfb870] px-3 py-2 text-sm font-bold text-[#004f4a] tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy('number', easyPaisaNumber)}
                  className="rounded-xl surface-teal border border-[#f2c33d] px-3 py-2 text-xs font-extrabold text-white cursor-pointer min-h-[38px] flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'number' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'number' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          {hasBankInfo && (
            <div className="farm-card-cream rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3 pb-2 border-b border-[#ecd096]">
                <BankTransferLogo className="w-11 h-11" />
                <span className="h-7 w-[1.5px] bg-[#d9b263]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-display font-black text-lg text-[#004f4a] leading-tight">
                    Bank Transfer
                  </p>
                  <p className="text-[11px] font-semibold text-[#6c4820]">
                    Bank account details for direct bank transfer payment
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs font-extrabold text-[#004f4a] block mb-1">
                  Bank Holder Name
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appSettings?.bankHolderName || ''}
                    className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border border-[#dfb870] px-3 py-2 text-sm font-bold text-[#004f4a] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy('bankHolder', appSettings?.bankHolderName || '')}
                    className="rounded-xl surface-teal border border-[#f2c33d] px-3 py-2 text-xs font-extrabold text-white cursor-pointer min-h-[38px] flex items-center gap-1 shrink-0"
                  >
                    {copiedField === 'bankHolder' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'bankHolder' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-extrabold text-[#004f4a] block mb-1">
                  Bank Name
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appSettings?.bankName || ''}
                    className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border border-[#dfb870] px-3 py-2 text-sm font-bold text-[#004f4a] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy('bankName', appSettings?.bankName || '')}
                    className="rounded-xl surface-teal border border-[#f2c33d] px-3 py-2 text-xs font-extrabold text-white cursor-pointer min-h-[38px] flex items-center gap-1 shrink-0"
                  >
                    {copiedField === 'bankName' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'bankName' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-extrabold text-[#004f4a] block mb-1">
                  Bank Account Number
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appSettings?.bankAccountNo || ''}
                    className="flex-1 min-w-0 rounded-xl bg-[#fffdf7] border border-[#dfb870] px-3 py-2 text-sm font-bold text-[#004f4a] tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy('bankAccountNo', appSettings?.bankAccountNo || '')}
                    className="rounded-xl surface-teal border border-[#f2c33d] px-3 py-2 text-xs font-extrabold text-white cursor-pointer min-h-[38px] flex items-center gap-1 shrink-0"
                  >
                    {copiedField === 'bankAccountNo' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'bankAccountNo' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Transaction ID Box */}
          <div className="farm-card-cream rounded-2xl p-4 space-y-1.5">
            <label htmlFor="trx-id-input" className="text-xs font-extrabold text-[#004f4a] block">
              Transaction ID
            </label>
            <input
              id="trx-id-input"
              type="text"
              maxLength={64}
              value={trxId}
              onChange={(e) => {
                setTrxId(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter Transaction ID."
              className="w-full rounded-xl bg-[#fffdf7] border border-[#d7b575] px-3.5 py-2.5 text-sm font-semibold text-[#004f4a] placeholder:text-[#887455] outline-none"
            />
          </div>

          {/* Screenshot Upload & Submit Request Box */}
          <div className="farm-card-cream rounded-2xl p-4 space-y-3">
            <div>
              <p className="text-xs font-extrabold text-[#004f4a] mb-1.5">
                Screenshot <span className="text-[#c92a2a]">*</span>
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
                aria-label="Upload payment screenshot"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed border-[#c99b44] bg-[#fff9ec] px-4 py-3.5 flex items-center justify-center gap-2.5 text-[#004f4a] font-display font-extrabold text-base cursor-pointer hover:bg-[#fff2d6] transition"
              >
                <UploadCloud className="w-6 h-6 text-[#00746d]" />
                <span>{screenshotName ? 'Change Screenshot' : 'Upload Screenshot'}</span>
              </button>
              <p className="text-[11px] text-[#6c4820] mt-1 truncate">
                {screenshotName ? `Selected: ${screenshotName}` : 'No file chosen'}
              </p>
              {screenshotPreview && (
                <img
                  src={screenshotPreview}
                  alt="Payment screenshot preview"
                  className="mt-2 max-h-28 rounded-xl border border-[#e3b74c] object-contain mx-auto"
                />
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
              disabled={busy}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-[#0c3f00] font-display font-black text-lg cursor-pointer min-h-[52px] flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {busy && <Loader2 className="w-5 h-5 animate-spin" />}
              {busy ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setStep('method')}
              className="text-xs font-bold text-[#006962] underline cursor-pointer"
            >
              Back to payment method
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
