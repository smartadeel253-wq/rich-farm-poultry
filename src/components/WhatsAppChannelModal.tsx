import React, { useEffect } from 'react';
import { X, Megaphone, ArrowUpRight } from 'lucide-react';
import { WHATSAPP_CHANNEL_URL, SITE_NAME } from '../utils/farmLogic';
import { BrandMark } from './BrandMark';

interface WhatsAppChannelModalProps {
  open: boolean;
  username?: string;
  triggerAction?: 'login' | 'signup' | 'manual';
  onClose: () => void;
  onJoined: () => void;
  onContactAdmin?: () => void;
}

export const WhatsAppChannelModal: React.FC<WhatsAppChannelModalProps> = ({
  open,
  onClose,
  onJoined,
  onContactAdmin,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#17302d]/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-channel-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[392px] rounded-[28px] border-[3px] border-[#f2c33d] bg-gradient-to-b from-[#fff9ea] to-[#fff1d3] p-5 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Green-Rimmed Circular Close Button (Screenshot 12) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close WhatsApp channel popup"
          className="absolute -top-3 -right-2 z-10 w-11 h-11 rounded-full bg-[#7ed321] p-[3px] shadow-md cursor-pointer"
        >
          <span className="w-full h-full rounded-full surface-teal border border-[#fff2a8] text-white flex items-center justify-center">
            <X className="w-5 h-5" strokeWidth={2.8} />
          </span>
        </button>

        {/* Top Deep-Teal Gold-Rimmed Brand Header Bar */}
        <div className="farm-card-teal rounded-[20px] px-3 py-2.5 flex items-center justify-between gap-2 mb-4">
          <div className="flex-1 flex justify-center">
            <div className="rounded-xl bg-white/95 px-2.5 py-0.5 shadow-sm">
              <BrandMark compact showEggCrest={false} />
            </div>
          </div>
          <span className="w-11 h-11 rounded-full bg-[#fff5d6] border-2 border-[#f2c33d] flex items-center justify-center shrink-0">
            <Megaphone className="w-6 h-6 text-[#d97706] -rotate-12" strokeWidth={2.4} />
          </span>
        </div>

        {/* Welcome Heading */}
        <div className="text-center space-y-0.5 mb-3">
          <p className="font-display font-bold text-sm text-[#546e66]">Welcome to</p>
          <h2
            id="wa-channel-title"
            className="font-display font-black text-2xl tracking-wide text-[#004440] uppercase"
          >
            {SITE_NAME}
          </h2>
        </div>

        {/* Urdu Notice Text matching Screenshot 12 */}
        <div className="text-center urdu-text text-[#314a3e] font-semibold text-base space-y-0.5 mb-5">
          <p>ہمارا واٹس ایپ چینل لازمی جوائن کریں۔</p>
          <p>تمام خبریں اور تفصیلات اسی چینل پر بھیجی جاتی ہیں۔</p>
        </div>

        {/* Join WhatsApp Channel Lime Button */}
        <a
          href={WHATSAPP_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onJoined}
          className="w-full rounded-full surface-lime border-2 border-[#e6be3a] py-3 px-5 flex items-center justify-center gap-2 text-[#0f3800] font-display font-black text-base no-underline min-h-[52px] mb-3"
        >
          <span>Join WhatsApp Channel</span>
          <ArrowUpRight className="w-5 h-5" strokeWidth={2.8} />
        </a>

        {/* Bottom Two-Button Row: Contact Admin | Close */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onContactAdmin?.();
            }}
            className="rounded-xl bg-[#fffaf0] border-2 border-[#82b640] py-2.5 px-3 text-xs font-display font-extrabold text-[#004f4a] cursor-pointer min-h-[42px]"
          >
            Contact Admin
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#fffaf0] border-2 border-[#e3b74c] py-2.5 px-3 text-xs font-display font-extrabold text-[#004f4a] cursor-pointer min-h-[42px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
