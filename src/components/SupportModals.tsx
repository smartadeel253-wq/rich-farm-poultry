import React, { useState } from 'react';
import {
  X,
  Headphones,
  MessageCircle,
  Users,
  Award,
  Download,
  ShieldCheck,
  Copy,
  Check,
  Bell,
  Phone,
  ExternalLink,
  FileImage,
} from 'lucide-react';
import {
  CERTIFICATE_SLOTS,
  CONTACT_PLACEHOLDERS,
  CertificateSlot,
  HenOrderRecord,
  SITE_DOMAIN,
  SITE_NAME,
  WithdrawRequestRecord,
} from '../utils/farmLogic';

export type SupportModalType =
  | 'admin'
  | 'ceo'
  | 'group'
  | 'install'
  | 'certificates'
  | 'notifications'
  | null;

interface SupportModalsProps {
  active: SupportModalType;
  henOrders: HenOrderRecord[];
  withdrawRequests: WithdrawRequestRecord[];
  onClose: () => void;
  onOpenChannel: () => void;
  onGoHistory: () => void;
}

export const SupportModals: React.FC<SupportModalsProps> = ({
  active,
  henOrders,
  withdrawRequests,
  onClose,
  onOpenChannel,
  onGoHistory,
}) => {
  const [copied, setCopied] = useState(false);
  const [fullImage, setFullImage] = useState<CertificateSlot | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!active) return null;

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      // Ignore clipboard failures.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const pendingOrders = henOrders.filter((o) => o.status === 'Pending Easypaisa Verification');
  const pendingWds = withdrawRequests.filter((w) => w.status === 'Pending Withdrawal');
  const toLiveWaDigits = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed || /x/i.test(trimmed)) return '';
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 10 ? digits : '';
  };
  const adminDigits = toLiveWaDigits(CONTACT_PLACEHOLDERS.adminWhatsappNumber);
  const ceoDigits = toLiveWaDigits(CONTACT_PLACEHOLDERS.ceoWhatsappNumber);
  const isCertificates = active === 'certificates';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-[#241202]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        setFullImage(null);
        onClose();
      }}
    >
      <div
        className={`w-full ${isCertificates ? 'max-w-[440px] md:max-w-[680px]' : 'max-w-[380px]'} rounded-[28px] border-2 border-[#f2c33d] bg-[#fff8e6] overflow-hidden shadow-2xl relative flex flex-col max-h-[88vh]`}
        onClick={(e) => e.stopPropagation()}
      >
        {!isCertificates && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full surface-teal border-2 border-[#a8e600] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {active === 'ceo' && (
          <div className="p-5 space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-amber border-2 border-[#f2c33d] flex items-center justify-center text-[#4d2100]">
              <Award className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#004f4a]">
                {CONTACT_PLACEHOLDERS.ceoName} — {SITE_NAME}
              </h2>
              <p className="text-xs text-[#6c4820] mt-1">
                Official CEO Admin WhatsApp Contact
              </p>
            </div>
            <div className="farm-card-cream rounded-2xl p-3.5 space-y-2.5">
              <p className="text-[11px] font-bold text-[#00746d] flex items-center justify-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                WhatsApp Number
              </p>
              {ceoDigits ? (
                <>
                  <a
                    href={`https://wa.me/${ceoDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-display font-black text-lg text-[#004f4a] tabular-nums hover:underline"
                  >
                    {CONTACT_PLACEHOLDERS.ceoWhatsappDisplay}
                  </a>
                  <a
                    href={`https://wa.me/${ceoDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1.5 no-underline"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <>
                  <p className="font-display font-black text-lg text-[#004f4a] tabular-nums">
                    {CONTACT_PLACEHOLDERS.ceoWhatsappDisplay}
                  </p>
                  <p className="text-[11px] text-[#8a5500] bg-[#fff3d6] border border-[#e6be70] rounded-xl px-2.5 py-1.5">
                    Placeholder WhatsApp number — direct chat link will activate once updated with the real number.
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={() => void copyText(CONTACT_PLACEHOLDERS.ceoWhatsappDisplay)}
                className="w-full rounded-full surface-teal border border-[#f2c33d] py-2 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy WhatsApp Number'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#0f3800] cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {active === 'admin' && (
          <div className="p-5 space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-teal border-2 border-[#f2c33d] flex items-center justify-center text-white">
              <Headphones className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#004f4a]">
                Admin Support (Site Owner)
              </h2>
              <p className="text-xs text-[#6c4820] mt-1">
                Contact the {SITE_NAME} owner on WhatsApp for orders, deposits, or account help.
              </p>
            </div>
            <div className="farm-card-cream rounded-2xl p-3.5 space-y-2.5">
              <p className="text-[11px] font-bold text-[#00746d] flex items-center justify-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                Owner WhatsApp Number
              </p>
              <p className="font-display font-black text-lg text-[#004f4a] tabular-nums">
                {CONTACT_PLACEHOLDERS.adminWhatsappDisplay}
              </p>
              {adminDigits ? (
                <a
                  href={`https://wa.me/${adminDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-xs font-display font-black text-[#0f3800] flex items-center justify-center gap-1.5 no-underline"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <p className="text-[11px] text-[#8a5500] bg-[#fff3d6] border border-[#e6be70] rounded-xl px-2.5 py-1.5">
                  Placeholder WhatsApp number — direct owner chat link will activate once updated.
                </p>
              )}
              <button
                type="button"
                onClick={() => void copyText(CONTACT_PLACEHOLDERS.adminWhatsappDisplay)}
                className="w-full rounded-full surface-teal border border-[#f2c33d] py-2 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Owner Number'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#0f3800] cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {active === 'group' && (
          <div className="p-5 space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-green border-2 border-[#f2c33d] flex items-center justify-center text-white">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#004f4a]">Join WhatsApp Group</h2>
              <p className="text-xs text-[#6c4820] mt-1">
                Connect with other {SITE_NAME} members and share updates.
              </p>
            </div>
            <a
              href={CONTACT_PLACEHOLDERS.whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-sm font-display font-black text-[#0f3800] flex items-center justify-center gap-2 no-underline"
            >
              <MessageCircle className="w-5 h-5" />
              Open WhatsApp Group
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChannel();
              }}
              className="text-xs font-bold text-[#00746d] underline cursor-pointer"
            >
              Join Official Channel Instead
            </button>
          </div>
        )}

        {active === 'install' && (
          <div className="p-5 space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-teal border-2 border-[#f2c33d] flex items-center justify-center text-white">
              <Download className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#004f4a]">Install {SITE_NAME}</h2>
              <p className="text-xs text-[#6c4820] mt-1">
                Open <strong>{SITE_DOMAIN}</strong> in Chrome or Safari and choose{' '}
                <strong>“Add to Home Screen”</strong> for quick one-tap access.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-2.5 text-sm font-display font-black text-[#0f3800] cursor-pointer"
            >
              Got It
            </button>
          </div>
        )}

        {active === 'certificates' && (
          <>
            {/* Glossy Teal Gold-Rimmed Certificates Header matching reference screenshot */}
            <div className="topbar-gloss-teal px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <h2 className="font-display font-black text-xl text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#ffe078]" />
                Certificates
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFullImage(null);
                  onClose();
                }}
                aria-label="Close certificates dialog"
                className="w-9 h-9 rounded-full surface-teal border-2 border-[#a8e600] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stacked Certificate Cards (2-col on md+, stacked on mobile) */}
            <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3">
              {fullImage && fullImage.imageUrl ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setFullImage(null)}
                    className="text-xs font-extrabold text-[#006962] underline cursor-pointer"
                  >
                    ← Back to all certificates
                  </button>
                  <div className="farm-card-cream rounded-2xl p-3 space-y-2">
                    <h3 className="font-display font-black text-sm text-[#004f4a]">
                      {fullImage.title}
                    </h3>
                    <img
                      src={fullImage.imageUrl}
                      alt={fullImage.title}
                      className="w-full h-auto rounded-xl border border-[#e3b74c] bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {CERTIFICATE_SLOTS.map((cert) => {
                    const hasImage = Boolean(cert.imageUrl) && !failedImages[cert.id];
                    return (
                      <article
                        key={cert.id}
                        className="farm-card-cream rounded-[22px] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <h3 className="font-display font-black text-sm text-[#004f4a]">
                          {cert.title}
                        </h3>

                        {hasImage ? (
                          <>
                            <div className="rounded-2xl bg-white border border-[#e6c989] p-2 overflow-hidden">
                              <img
                                src={cert.imageUrl}
                                alt={`${SITE_NAME} ${cert.title}`}
                                className="w-full max-h-72 object-contain mx-auto"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [cert.id]: true }))
                                }
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setFullImage(cert)}
                              className="w-full rounded-full bg-gradient-to-b from-[#fff5cc] to-[#f4cf6a] border border-[#d8a124] px-4 py-2 text-xs font-display font-extrabold text-[#004f4a] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              Open full image
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="rounded-2xl bg-white border-2 border-dashed border-[#e2be73] px-4 py-10 text-center space-y-2">
                              <FileImage className="w-10 h-10 text-[#c99b44] mx-auto" />
                              <p className="font-display font-extrabold text-xs text-[#004f4a]">
                                {SITE_NAME} — {cert.title}
                              </p>
                              <p className="text-[11px] text-[#6c4820] leading-relaxed">
                                {cert.subtitle}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled
                              className="w-full rounded-full bg-gradient-to-b from-[#fff5cc] to-[#f4cf6a] border border-[#d8a124] px-4 py-2 text-xs font-display font-extrabold text-[#004f4a]/60 flex items-center justify-center gap-1.5 opacity-75 cursor-not-allowed"
                            >
                              Open full image
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {active === 'notifications' && (
          <div className="p-5 space-y-3">
            <div className="flex items-center gap-2 pr-8">
              <Bell className="w-5 h-5 text-[#c5891b]" />
              <h2 className="font-display font-black text-lg text-[#004f4a]">Notifications</h2>
            </div>
            {pendingOrders.length === 0 && pendingWds.length === 0 ? (
              <p className="text-xs text-[#6c4820] py-4 text-center">
                No new alerts yet. Your pending hen orders and withdrawals will appear here.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {pendingOrders.slice(0, 4).map((o) => (
                  <li key={o.id} className="farm-card-cream rounded-xl p-2.5">
                    <p className="font-bold text-[#004f4a]">
                      Pending Order #{o.id.slice(-6).toUpperCase()} ({o.totalQty} hens · Rs. {o.totalAmount})
                    </p>
                    <p className="text-[#8a5500]">Pending Easypaisa Verification</p>
                  </li>
                ))}
                {pendingWds.slice(0, 4).map((w) => (
                  <li key={w.id} className="farm-card-cream rounded-xl p-2.5">
                    <p className="font-bold text-[#004f4a]">
                      Pending Withdrawal · Rs. {w.amountCoins}
                    </p>
                    <p className="text-[#8a5500]">{w.method} ({w.accountMasked})</p>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoHistory();
              }}
              className="w-full rounded-full surface-teal border border-[#f2c33d] py-2.5 text-xs font-display font-extrabold text-white cursor-pointer"
            >
              Open Transaction History
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
