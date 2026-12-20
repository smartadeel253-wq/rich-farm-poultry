import React, { useState } from 'react';
import {
  Copy,
  Check,
  Users,
  MessageCircle,
  User,
  LogOut,
  ArrowLeft,
  Sparkles,
  Wallet,
  Clock,
  Share2,
  RefreshCw,
} from 'lucide-react';
import {
  FarmState,
  FarmUserAccount,
  SavedDeviceAccount,
  SITE_DOMAIN,
  TeamSummary,
  buildReferralUrl,
  getActiveReferralOrigin,
  getTotalHens,
} from '../utils/farmLogic';
import { copyTextWithFallback } from '../utils/storage';

interface TeamSectionProps {
  user: FarmUserAccount;
  teamSummary: TeamSummary;
  onRefreshTeam: () => void;
  onOpenWhatsAppChannel: () => void;
}

export const TeamSection: React.FC<TeamSectionProps> = ({
  user,
  teamSummary,
  onRefreshTeam,
  onOpenWhatsAppChannel,
}) => {
  const [copied, setCopied] = useState(false);
  const inviteUrl = buildReferralUrl(user.referralCode, getActiveReferralOrigin());
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join Rich Poultry Farm (${SITE_DOMAIN}) using my invite link: ${inviteUrl}`,
  )}`;

  const handleCopy = async () => {
    const ok = await copyTextWithFallback(inviteUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-3.5 md:max-w-[680px] md:mx-auto">
      <section className="ribbon-gold-wrap" aria-label="Invite friends">
        <div className="surface-teal ribbon-gold-inner px-4 py-4 text-center text-white">
          <p className="text-xs font-semibold text-[#c9fff8]">Rich Poultry Farm Community</p>
          <h2 className="font-display font-extrabold text-2xl mt-0.5">My Team & Invites</h2>
          <p className="text-xs text-[#e6fffb] mt-1">
            Share your invite link with friends to grow your live farm network.
          </p>
        </div>
      </section>

      <section className="gold-frame-soft rounded-[26px] p-4 space-y-3">
        <div>
          <p className="text-xs font-bold text-[#00746d]">Your Referral Code</p>
          <p className="font-display font-black text-2xl text-[#5a2c08] tracking-wide mt-0.5">
            {user.referralCode}
          </p>
          <p className="text-xs text-[#6c4820] break-all mt-1 bg-[#fffaf0] border border-[#e3c185] rounded-xl px-3 py-2">
            {inviteUrl}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-full surface-teal text-white border-2 border-[#f3c33e] py-2.5 px-3 text-sm font-display font-extrabold flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </button>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full surface-green text-white border-2 border-[#f3c33e] py-2.5 px-3 text-sm font-display font-extrabold flex items-center justify-center gap-1.5 no-underline min-h-[46px]"
          >
            <Share2 className="w-4 h-4" />
            WhatsApp Share
          </a>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2.5" aria-label="Team levels">
        {[
          { level: 'Level 1', label: 'Direct', count: teamSummary.level1 },
          { level: 'Level 2', label: 'Second', count: teamSummary.level2 },
          { level: 'Level 3', label: 'Third', count: teamSummary.level3 },
        ].map((item) => (
          <div key={item.level} className="gold-frame-soft rounded-2xl p-3 text-center">
            <Users className="w-5 h-5 text-[#00746d] mx-auto mb-1" />
            <p className="text-xs font-extrabold text-[#005953]">{item.level}</p>
            <p className="font-display font-black text-xl text-[#5a2c08] tabular-nums">
              {item.count}
            </p>
            <p className="text-[11px] text-[#73502c]">{item.label}</p>
          </div>
        ))}
      </section>

      <section className="gold-frame-soft rounded-[24px] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-extrabold text-sm text-[#005953]">
            Team Members ({teamSummary.members.length})
          </h3>
          <button
            type="button"
            onClick={onRefreshTeam}
            className="text-xs font-bold text-[#00746d] flex items-center gap-1 hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
        {teamSummary.members.length === 0 ? (
          <p className="text-xs text-[#6c4820] py-3 text-center">
            No referrals yet. Share your link to invite friends into your farm team!
          </p>
        ) : (
          <ul className="divide-y divide-[#ebd0a0]">
            {teamSummary.members.slice(0, 12).map((member) => (
              <li key={member.id} className="py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#004f4a]">{member.memberUsername}</span>
                <span className="text-[#6c4820]">Level {member.level}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        type="button"
        onClick={onOpenWhatsAppChannel}
        className="pill-btn-gold w-full cursor-pointer"
      >
        <span className="w-full rounded-full surface-green flex items-center justify-center gap-2 py-3 text-white font-display font-extrabold text-base min-h-[50px]">
          <MessageCircle className="w-5 h-5" />
          Join Official WhatsApp Channel
        </span>
      </button>
    </div>
  );
};

interface AccountSectionProps {
  user: FarmUserAccount;
  farm: FarmState;
  savedAccounts: SavedDeviceAccount[];
  onGoWallet: (tab: 'deposit' | 'withdraw' | 'history') => void;
  onGoTeam: () => void;
  onOpenWhatsAppChannel: () => void;
  onRemoveSavedAccount: (usernameKey: string) => void;
  onBackHome: () => void;
  onLogout: () => void;
}

export const AccountSection: React.FC<AccountSectionProps> = ({
  user,
  farm,
  savedAccounts,
  onGoWallet,
  onGoTeam,
  onOpenWhatsAppChannel,
  onRemoveSavedAccount,
  onBackHome,
  onLogout,
}) => {
  const totalHens = getTotalHens(farm);
  return (
    <div className="space-y-3.5 md:max-w-[640px] md:mx-auto">
      <section className="gold-frame-soft rounded-[26px] p-4 flex items-center gap-3">
        <span className="w-14 h-14 rounded-full surface-teal border-2 border-[#f3c33e] text-white flex items-center justify-center shrink-0">
          <User className="w-7 h-7" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display font-extrabold text-xl text-[#004f4a] truncate">
            {user.username}
          </h2>
          <p className="text-xs text-[#5c3d1e] truncate">{user.whatsapp}</p>
          {user.email && <p className="text-[11px] text-[#7a5832] truncate">{user.email}</p>}
          <p className="text-[11px] font-bold text-[#00746d] mt-0.5 tabular-nums">
            {farm.coins} Coins · {totalHens} Hens · {farm.totalEggsCollected} Eggs
          </p>
        </div>
      </section>

      <section
        className="gold-frame-soft rounded-[26px] p-3 divide-y divide-[#ebd0a0]"
        aria-label="Account menu"
      >
        {[
          { label: 'Deposit Request (Easypaisa Placeholder)', icon: Wallet, action: () => onGoWallet('deposit') },
          { label: 'Withdraw Request', icon: Wallet, action: () => onGoWallet('withdraw') },
          { label: 'Transaction History', icon: Clock, action: () => onGoWallet('history') },
          { label: 'My Team & Referral Link', icon: Users, action: onGoTeam },
          { label: 'Official WhatsApp Channel', icon: MessageCircle, action: onOpenWhatsAppChannel },
        ].map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.label}
              type="button"
              onClick={row.action}
              className="w-full flex items-center justify-between gap-3 px-2 py-3 text-left text-sm font-bold text-[#004f4a] hover:bg-[#fff6e3] rounded-xl cursor-pointer min-h-[46px]"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-5 h-5 text-[#00746d] shrink-0" />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="text-[#c5891b] font-black shrink-0">›</span>
            </button>
          );
        })}
      </section>

      {savedAccounts.length > 0 && (
        <section className="gold-frame-soft rounded-[24px] p-4 space-y-2">
          <h3 className="font-display font-bold text-sm text-[#005953]">
            Recent Accounts on This Device
          </h3>
          {savedAccounts.map((acc) => (
            <div
              key={acc.usernameKey}
              className="flex items-center justify-between rounded-xl bg-[#fffaf0] border border-[#e3c185] px-3 py-2 text-sm"
            >
              <span className="font-bold text-[#004c47] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#d98a00]" />
                {acc.username}
              </span>
              <button
                type="button"
                onClick={() => onRemoveSavedAccount(acc.usernameKey)}
                className="text-xs font-bold text-[#8f2410] hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="rounded-full bg-[#fff5e2] border-2 border-[#e3b74c] text-[#005953] font-display font-bold text-sm py-3 px-4 flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Welcome
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="rounded-full surface-amber text-[#4d2100] border-2 border-[#f3c33e] font-display font-extrabold text-sm py-3 px-4 flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );
};
