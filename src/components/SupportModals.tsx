import React, { useEffect, useState } from 'react';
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
  Smartphone,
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
import { usePWAInstall } from '../hooks/usePWAInstall';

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
  onDismissNotif?: (id: string) => void;
  onDismissAllNotifs?: () => void;
  onClose: () => void;
  onOpenChannel: () => void;
  onGoHistory: () => void;
}

export const SupportModals: React.FC<SupportModalsProps> = ({
  active,
  henOrders,
  withdrawRequests,
  onDismissNotif,
  onDismissAllNotifs,
  onClose,
  onOpenChannel,
  onGoHistory,
}) => {
  const [copied, setCopied] = useState(false);
  const [fullImage, setFullImage] = useState<CertificateSlot | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [apkAvailable, setApkAvailable] = useState<boolean | null>(null);
  const [apkMsg, setApkMsg] = useState<string | null>(null);
  const pwa = usePWAInstall();

  useEffect(() => {
    if (active !== 'install') return;
    let cancelled = false;
    setApkMsg(null);
    fetch('/api/apk-status')
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: boolean }) => {
        if (!cancelled) setApkAvailable(Boolean(d.available));
      })
      .catch(() => {
        if (!cancelled) setApkAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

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
          <div className="p-5 space-y-3.5 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl surface-teal border-2 border-[#f2c33d] flex items-center justify-center text-white">
              <Download className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#004f4a]">Install {SITE_NAME}</h2>
              <p className="text-xs text-[#6c4820] mt-1">
                Download the Android APK directly or add {SITE_NAME} to your home screen.
              </p>
            </div>

            <div className="space-y-2">
              {apkAvailable ? (
                <a
                  href="/api/download-apk"
                  download="rich-poultry-farm.apk"
                  className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-sm font-display font-black text-[#0f3800] flex items-center justify-center gap-2 no-underline"
                >
                  <Download className="w-4 h-4" />
                  Download Android APK
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setApkMsg(
                      'Signed APK file has not been uploaded yet (place rich-poultry-farm.apk in /public). Use Install App / Add to Home Screen below for instant access!',
                    )
                  }
                  className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-3 text-sm font-display font-black text-[#0f3800] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Android APK
                </button>
              )}

              {pwa.isInstallable ? (
                <button
                  type="button"
                  onClick={() => {
                    void pwa.promptInstall().then((outcome) => {
                      if (outcome === 'accepted') {
                        setApkMsg(`${SITE_NAME} installed to your home screen!`);
                      }
                    });
                  }}
                  className="w-full rounded-full surface-teal border border-[#f2c33d] py-2.5 text-xs font-display font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  Install App / Add to Home Screen
                </button>
              ) : pwa.isInstalled ? (
                <p className="rounded-xl bg-[#e9fbf0] border border-[#80d694] px-3 py-2 text-xs font-bold text-[#14532d]">
                  Already installed on your home screen.
                </p>
              ) : pwa.isIOS ? (
                <p className="rounded-xl bg-[#fff8e9] border border-[#e3b74c] px-3 py-2 text-[11px] font-semibold text-[#5d3d1e]">
                  On iPhone/iPad: tap <strong>Share</strong> in Safari, then choose{' '}
                  <strong>“Add to Home Screen”</strong>.
                </p>
              ) : (
                <p className="rounded-xl bg-[#fff8e9] border border-[#e3b74c] px-3 py-2 text-[11px] font-semibold text-[#5d3d1e]">
                  Open <strong>{SITE_DOMAIN}</strong> in Chrome and tap menu (⋮) →{' '}
                  <strong>“Add to Home screen”</strong> / <strong>“Install app”</strong>.
                </p>
              )}

              {apkMsg && (
                <p className="rounded-xl bg-[#fff3d6] border border-[#e6be70] px-3 py-2 text-[11px] font-semibold text-[#78350f]">
                  {apkMsg}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full bg-white border border-[#d8b36a] py-2 text-xs font-display font-extrabold text-[#004f4a] cursor-pointer"
            >
              Close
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
          <div className="p-5 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pr-8">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#c5891b]" />
                <h2 className="font-display font-black text-lg text-[#004f4a]">Notifications</h2>
              </div>
              {(pendingOrders.length > 0 || pendingWds.length > 0) && onDismissAllNotifs && (
                <button
                  type="button"
                  onClick={onDismissAllNotifs}
                  className="text-[11px] font-extrabold text-[#006962] underline cursor-pointer shrink-0"
                >
                  Mark all read
                </button>
              )}
            </div>

            {pendingOrders.length === 0 && pendingWds.length === 0 ? (
              <p className="text-xs text-[#6c4820] py-5 text-center">
                No unread notifications. Pending hen purchases and egg-selling withdrawal requests appear here.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {pendingOrders.map((o) => (
                  <li
                    key={`ord:${o.id}`}
                    className="farm-card-cream rounded-xl p-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#004f4a]">
                        Pending Hen Purchase #{o.id.slice(-6).toUpperCase()}
                      </p>
                      <p className="text-[#8a5500]">
                        {o.totalQty} hen(s) · Rs. {o.totalAmount} · Pending verification
                      </p>
                    </div>
                    {onDismissNotif && (
                      <button
                        type="button"
                        onClick={() => onDismissNotif(`ord:${o.id}`)}
                        aria-label="Mark notification read"
                        className="rounded-full bg-[#e9fbf0] border border-[#80d694] px-2 py-0.5 text-[10px] font-extrabold text-[#14532d] shrink-0 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </li>
                ))}
                {pendingWds.map((w) => (
                  <li
                    key={`wd:${w.id}`}
                    className="farm-card-cream rounded-xl p-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#004f4a]">
                        Egg-Selling Withdrawal · Rs. {w.amountCoins}
                      </p>
                      <p className="text-[#8a5500]">
                        {w.method} ({w.accountMasked}) · Pending Withdrawal
                      </p>
                    </div>
                    {onDismissNotif && (
                      <button
                        type="button"
                        onClick={() => onDismissNotif(`wd:${w.id}`)}
                        aria-label="Mark notification read"
                        className="rounded-full bg-[#e9fbf0] border border-[#80d694] px-2 py-0.5 text-[10px] font-extrabold text-[#14532d] shrink-0 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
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
