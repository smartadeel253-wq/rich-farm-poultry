import React, { useMemo, useState } from 'react';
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
  ChevronDown,
  ChevronRight,
  Egg,
  Calendar,
  ShoppingCart,
  Eye,
  EyeOff,
  Loader2,
  Trophy,
  Gift,
  Bird,
} from 'lucide-react';
import {
  BONUS_TASKS,
  BonusTaskId,
  FarmState,
  FarmUserAccount,
  REFERRAL_L1_EGGS_PER_HEN,
  REFERRAL_L2_EGGS_PER_HEN,
  SavedDeviceAccount,
  SITE_DOMAIN,
  TeamMemberRecord,
  TeamSummary,
  buildReferralUrl,
  computeBonusTaskProgress,
  getActiveReferralOrigin,
  getTotalHens,
  getValidReferralCount,
  isSyntheticAuthEmail,
} from '../utils/farmLogic';
import { copyTextWithFallback } from '../utils/storage';

interface TeamSectionProps {
  user: FarmUserAccount;
  farm: FarmState;
  teamSummary: TeamSummary;
  claimedBonusTaskIds?: BonusTaskId[];
  onClaimBonusTask?: (taskId: BonusTaskId) => Promise<{ ok: boolean; error?: string }>;
  onRefreshTeam: () => void;
  onGoBuyHens?: () => void;
  onOpenWhatsAppChannel: () => void;
}

function fmtShortDate(ms?: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

const MemberPurchaseList: React.FC<{ member: TeamMemberRecord }> = ({ member }) => {
  const purchases = member.purchases || [];
  if (purchases.length === 0) {
    return (
      <p className="text-[11px] text-[#7a5a34] italic py-1.5 px-2 bg-[#fffdf7] rounded-lg border border-dashed border-[#e2c68f]">
        No hen purchases recorded yet.
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      {purchases.map((p, idx) => (
        <div
          key={`${p.orderId}-${idx}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fffdf7] border border-[#e5c98e] px-2.5 py-1.5 text-[11px]"
        >
          <div className="min-w-0">
            <span className="font-bold text-[#004f4a]">
              #{p.orderId} · {p.qty} {p.qty === 1 ? 'hen' : 'hens'}
            </span>
            <span className="text-[#73502c] ml-1.5">{fmtShortDate(p.dateMs)}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            <span className="font-extrabold text-[#004f4a]">Rs. {p.amountRs}</span>
            <span className="rounded-full bg-[#dcfce7] border border-[#86efac] px-2 py-0.5 text-[10px] font-bold text-[#14532d]">
              {p.status}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

export const TeamSection: React.FC<TeamSectionProps> = ({
  user,
  farm,
  teamSummary,
  claimedBonusTaskIds = [],
  onClaimBonusTask,
  onRefreshTeam,
  onGoBuyHens,
  onOpenWhatsAppChannel,
}) => {
  const [copied, setCopied] = useState(false);
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [claimingTaskId, setClaimingTaskId] = useState<BonusTaskId | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const validReferrals = useMemo(() => getValidReferralCount(teamSummary), [teamSummary]);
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

  const { l1Members, l2ByParentUid, orphanL2AndL3 } = useMemo(() => {
    const l1 = teamSummary.members.filter((m) => m.level === 1);
    const l1UidSet = new Set(l1.map((m) => m.memberUid).filter(Boolean));
    const map: Record<string, TeamMemberRecord[]> = {};
    const orphans: TeamMemberRecord[] = [];
    for (const m of teamSummary.members) {
      if (m.level === 1) continue;
      if (m.parentUid && l1UidSet.has(m.parentUid)) {
        if (!map[m.parentUid]) map[m.parentUid] = [];
        map[m.parentUid].push(m);
      } else {
        orphans.push(m);
      }
    }
    return { l1Members: l1, l2ByParentUid: map, orphanL2AndL3: orphans };
  }, [teamSummary.members]);

  return (
    <div className="space-y-3.5 md:max-w-[780px] md:mx-auto">
      {/* Header Banner */}
      <section className="ribbon-gold-wrap" aria-label="My Referrals">
        <div className="surface-teal ribbon-gold-inner px-4 py-4 text-center text-white">
          <p className="text-xs font-semibold text-[#c9fff8]">Rich Poultry Farm Affiliate Network</p>
          <h2 className="font-display font-extrabold text-2xl mt-0.5">My Referrals &amp; Team</h2>
          <p className="text-xs text-[#e6fffb] mt-1">
            Track direct referrals, nested second-level teams, purchases, and egg bonuses.
          </p>
        </div>
      </section>

      {/* Reward Structure Banner (Direct L1 + 2nd-Level L2) */}
      <section
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        aria-label="Referral reward structure"
      >
        <div className="rounded-2xl bg-[#e9fbf0] border-2 border-[#39b54a] p-3 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#22c55e] text-white flex items-center justify-center shrink-0">
            <Egg className="w-5 h-5" />
          </span>
          <div className="text-xs leading-snug">
            <p className="font-display font-black text-[#14532d]">Direct Referral (Level 1)</p>
            <p className="text-[#1f5c35] font-semibold">
              Earn <strong>+{REFERRAL_L1_EGGS_PER_HEN} eggs per hen</strong> purchased by your direct invite.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#fff8e0] border-2 border-[#e3b74c] p-3 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl surface-amber text-[#4d2100] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
          <div className="text-xs leading-snug">
            <p className="font-display font-black text-[#4d2100]">2nd-Level Referral (Level 2)</p>
            <p className="text-[#6c4820] font-semibold">
              Direct referrer gets <strong>+{REFERRAL_L1_EGGS_PER_HEN} eggs/hen</strong> &amp; Master gets{' '}
              <strong>+{REFERRAL_L2_EGGS_PER_HEN} egg/hen</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* Invite Link & Share Card */}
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

      {/* Summary KPI Row */}
      <section className="grid grid-cols-3 gap-2.5" aria-label="Team summary">
        <div className="gold-frame-soft rounded-2xl p-3 text-center">
          <Users className="w-5 h-5 text-[#00746d] mx-auto mb-1" />
          <p className="text-xs font-extrabold text-[#005953]">L1 Direct</p>
          <p className="font-display font-black text-2xl text-[#5a2c08] tabular-nums">
            {teamSummary.level1}
          </p>
          <p className="text-[10px] text-[#73502c] font-semibold">+{REFERRAL_L1_EGGS_PER_HEN} eggs/hen</p>
        </div>
        <div className="gold-frame-soft rounded-2xl p-3 text-center">
          <Users className="w-5 h-5 text-[#c5891b] mx-auto mb-1" />
          <p className="text-xs font-extrabold text-[#005953]">L2 Second</p>
          <p className="font-display font-black text-2xl text-[#5a2c08] tabular-nums">
            {teamSummary.level2}
          </p>
          <p className="text-[10px] text-[#73502c] font-semibold">+{REFERRAL_L2_EGGS_PER_HEN} egg/hen</p>
        </div>
        <div className="gold-frame-soft rounded-2xl p-3 text-center">
          <Egg className="w-5 h-5 text-[#2c7a00] mx-auto mb-1" />
          <p className="text-xs font-extrabold text-[#005953]">Bonus Eggs</p>
          <p className="font-display font-black text-2xl text-[#2c7a00] tabular-nums">
            {teamSummary.totalBonusEggs || 0}
          </p>
          <p className="text-[10px] text-[#73502c] font-semibold">Total Earned</p>
        </div>
      </section>

      {/* Bonus Challenges & Milestone Tasks */}
      <section
        className="gold-frame-soft rounded-[26px] p-4 space-y-3"
        aria-label="Bonus challenges and tasks"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl surface-amber border border-[#d49617] flex items-center justify-center text-[#4d2100] shrink-0">
              <Trophy className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display font-black text-base text-[#005953] leading-tight">
                Bonus Challenges &amp; Rewards
              </h3>
              <p className="text-[11px] font-semibold text-[#6c4820]">
                Valid referrals: <strong>{validReferrals}</strong> (must buy at least 1 hen) · Active hens:{' '}
                <strong>{getTotalHens(farm)}</strong>
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#fff1cc] border border-[#e3b74c] px-2.5 py-0.5 text-[10px] font-extrabold text-[#78350f]">
            One-Time Claims
          </span>
        </div>

        {taskFeedback && (
          <p
            role={taskFeedback.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl px-3 py-2 text-xs font-bold ${
              taskFeedback.tone === 'success'
                ? 'bg-[#e6f9ec] text-[#14532d] border border-[#80d694]'
                : 'bg-[#fff0ec] text-[#8f2410] border border-[#e0705a]'
            }`}
          >
            {taskFeedback.text}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BONUS_TASKS.map((task) => {
            const progress = computeBonusTaskProgress(task, teamSummary, farm);
            const claimed = claimedBonusTaskIds.includes(task.id);
            const isReferral = task.category === 'referral';
            const Icon = task.rewardCoins > 0 ? Gift : isReferral ? Egg : Bird;

            return (
              <article
                key={task.id}
                className={`rounded-2xl p-3 border-2 flex flex-col justify-between gap-2.5 ${
                  claimed
                    ? 'bg-[#e9fbf0] border-[#80d694]'
                    : progress.eligible
                      ? 'bg-[#fff8d6] border-[#e6a817]'
                      : 'bg-[#fffdf7] border-[#e5c17d]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          claimed
                            ? 'bg-[#22c55e] text-white'
                            : task.rewardCoins > 0
                              ? 'surface-teal text-[#ffe27a]'
                              : 'surface-amber text-[#4d2100]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <h4 className="font-display font-black text-xs text-[#004f4a] leading-snug">
                        {task.title}
                      </h4>
                    </div>
                    <span className="rounded-full surface-teal border border-[#f2c33d] px-2 py-0.5 text-[10px] font-extrabold text-white whitespace-nowrap shrink-0">
                      {task.rewardLabel}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#5c3e1d] leading-snug">{task.description}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#004f4a] tabular-nums">
                    <span>
                      {Math.min(progress.current, progress.target)} / {progress.target} {task.unitLabel}
                    </span>
                    <span>{progress.pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#eedcb4] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        claimed || progress.eligible ? 'bg-[#3aa800]' : 'bg-[#00746d]'
                      }`}
                      style={{ width: `${progress.pct}%` }}
                    />
                  </div>

                  {claimed ? (
                    <p className="rounded-full bg-[#dcfce7] border border-[#80d694] py-1.5 text-center text-[11px] font-display font-extrabold text-[#14532d] flex items-center justify-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Reward Claimed
                    </p>
                  ) : progress.eligible && onClaimBonusTask ? (
                    <button
                      type="button"
                      disabled={claimingTaskId === task.id}
                      onClick={async () => {
                        setTaskFeedback(null);
                        setClaimingTaskId(task.id);
                        try {
                          const res = await onClaimBonusTask(task.id);
                          if (res.ok) {
                            setTaskFeedback({
                              tone: 'success',
                              text: `Congratulations! ${task.rewardLabel} has been credited to your account.`,
                            });
                          } else {
                            setTaskFeedback({
                              tone: 'error',
                              text: res.error || 'Could not claim reward.',
                            });
                          }
                        } finally {
                          setClaimingTaskId(null);
                        }
                      }}
                      className="w-full rounded-full surface-lime border-2 border-[#f2c33d] py-1.5 text-xs font-display font-black text-[#0f3800] cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
                    >
                      {claimingTaskId === task.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Claiming...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Claim {task.rewardLabel}
                        </>
                      )}
                    </button>
                  ) : isReferral ? (
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="w-full rounded-full bg-[#fff3d6] border border-[#d9b25f] py-1.5 text-[11px] font-display font-extrabold text-[#4d2100] cursor-pointer hover:bg-[#ffe8b3]"
                    >
                      {progress.target - progress.current} more valid referral(s) needed — Copy Link
                    </button>
                  ) : onGoBuyHens ? (
                    <button
                      type="button"
                      onClick={onGoBuyHens}
                      className="w-full rounded-full bg-[#fff3d6] border border-[#d9b25f] py-1.5 text-[11px] font-display font-extrabold text-[#4d2100] cursor-pointer hover:bg-[#ffe8b3]"
                    >
                      {progress.target - progress.current} more hen(s) needed — Buy Hens
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Expandable L1 Referral Tree with nested L2 accounts */}
      <section className="gold-frame-soft rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-black text-base text-[#005953]">
            Referred Users ({teamSummary.members.length})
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
          <p className="text-xs text-[#6c4820] py-5 text-center">
            No referrals yet. Share your link to start earning 2 eggs/hen on Level 1 and 1 egg/hen on Level 2!
          </p>
        ) : (
          <div className="space-y-2.5">
            {l1Members.map((member) => {
              const children = (member.memberUid && l2ByParentUid[member.memberUid]) || [];
              const isOpen = expandedMemberId === member.id;
              return (
                <article
                  key={member.id}
                  className="rounded-2xl bg-[#fffaf0] border-2 border-[#e5c17d] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedMemberId(isOpen ? null : member.id)}
                    className="w-full p-3 flex items-start justify-between gap-2 text-left cursor-pointer hover:bg-[#fff2d6] transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-full surface-teal text-white flex items-center justify-center font-display font-black text-xs shrink-0">
                        L1
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display font-black text-sm text-[#004f4a] truncate">
                            {member.memberUsername}
                          </span>
                          {children.length > 0 && (
                            <span className="rounded-full bg-[#fef3c7] border border-[#e3b74c] px-2 py-0.5 text-[10px] font-bold text-[#78350f]">
                              {children.length} L2 Invite{children.length === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6c4820] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Joined {fmtShortDate(member.createdAtMs)}
                          </span>
                          {member.referralCode && <span>· Code: {member.referralCode}</span>}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right tabular-nums">
                        <p className="text-xs font-black text-[#004f4a]">
                          {member.totalHensPurchased || 0} hens
                        </p>
                        <p className="text-[10px] font-bold text-[#2c7a00]">
                          +{member.bonusEggsGenerated || 0} bonus eggs
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[#006962]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#006962]" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#ebd0a0] bg-[#fff5db]/70 p-3 space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                        <div className="rounded-xl bg-white border border-[#e3c185] py-1.5 px-2">
                          <span className="block text-[#6c4820]">Hens Bought</span>
                          <span className="font-display font-black text-sm text-[#004f4a] tabular-nums">
                            {member.totalHensPurchased || 0}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white border border-[#e3c185] py-1.5 px-2">
                          <span className="block text-[#6c4820]">Total Spent</span>
                          <span className="font-display font-black text-sm text-[#004f4a] tabular-nums">
                            Rs. {member.totalSpentRs || 0}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white border border-[#e3c185] py-1.5 px-2">
                          <span className="block text-[#6c4820]">Bonus Eggs</span>
                          <span className="font-display font-black text-sm text-[#2c7a00] tabular-nums">
                            +{member.bonusEggsGenerated || 0}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-extrabold text-[#005953] flex items-center gap-1">
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Purchase History
                        </p>
                        <MemberPurchaseList member={member} />
                      </div>

                      {children.length > 0 && (
                        <div className="space-y-2 pt-1 border-t border-[#e3c185]">
                          <p className="text-[11px] font-extrabold text-[#78350f]">
                            Referred by {member.memberUsername} (Level 2 — +{REFERRAL_L2_EGGS_PER_HEN} egg/hen to you)
                          </p>
                          <div className="space-y-2 pl-2 border-l-2 border-[#e3b74c]">
                            {children.map((child) => (
                              <div
                                key={child.id}
                                className="rounded-xl bg-white border border-[#e5c98e] p-2.5 space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <span className="inline-flex items-center rounded-full bg-[#fef3c7] border border-[#e3b74c] px-1.5 py-0.5 text-[10px] font-bold text-[#78350f] mr-1.5">
                                      L{child.level}
                                    </span>
                                    <span className="font-bold text-[#004f4a]">{child.memberUsername}</span>
                                    <span className="text-[11px] text-[#73502c] ml-1.5">
                                      {fmtShortDate(child.createdAtMs)}
                                    </span>
                                  </div>
                                  <div className="text-right tabular-nums shrink-0 text-[11px]">
                                    <span className="font-bold text-[#004f4a]">
                                      {child.totalHensPurchased || 0} hens
                                    </span>
                                    <span className="text-[#2c7a00] font-bold ml-1.5">
                                      +{child.bonusEggsGenerated || 0} eggs
                                    </span>
                                  </div>
                                </div>
                                <MemberPurchaseList member={child} />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}

            {orphanL2AndL3.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#ebd0a0]">
                <p className="text-xs font-extrabold text-[#78350f]">
                  Additional Downline Members ({orphanL2AndL3.length})
                </p>
                {orphanL2AndL3.map((member) => (
                  <div
                    key={member.id}
                    className="rounded-xl bg-[#fffaf0] border border-[#e5c98e] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="inline-flex items-center rounded-full bg-[#fef3c7] border border-[#e3b74c] px-2 py-0.5 text-[10px] font-bold text-[#78350f] mr-1.5">
                          L{member.level}
                        </span>
                        <span className="font-bold text-[#004f4a]">{member.memberUsername}</span>
                        {member.parentUsername && (
                          <span className="text-[11px] text-[#6c4820] ml-1.5">
                            via {member.parentUsername}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-[#2c7a00] tabular-nums">
                        {member.totalHensPurchased || 0} hens · +{member.bonusEggsGenerated || 0} eggs
                      </span>
                    </div>
                    <p className="text-[11px] text-[#73502c]">Joined {fmtShortDate(member.createdAtMs)}</p>
                    <MemberPurchaseList member={member} />
                  </div>
                ))}
              </div>
            )}
          </div>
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
  onUpdateProfileInfo: (payload: {
    fullName: string;
    username: string;
    email: string;
    whatsapp: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdatePassword: (
    newPassword: string,
    confirmPassword: string,
    currentPassword?: string,
  ) => Promise<{ ok: boolean; error?: string; requiresReauth?: boolean }>;
  onGoWallet: (tab: 'deposit' | 'history') => void;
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
  onUpdateProfileInfo,
  onUpdatePassword,
  onGoWallet,
  onGoTeam,
  onOpenWhatsAppChannel,
  onRemoveSavedAccount,
  onBackHome,
  onLogout,
}) => {
  const totalHens = getTotalHens(farm);
  const initialEmail = isSyntheticAuthEmail(user.email) ? '' : user.email || '';

  const [fullName, setFullName] = useState(user.fullName || user.username || '');
  const [username, setUsername] = useState(user.username || '');
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(user.whatsapp || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showCurrentField, setShowCurrentField] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  React.useEffect(() => {
    setFullName(user.fullName || user.username || '');
    setUsername(user.username || '');
    setEmail(isSyntheticAuthEmail(user.email) ? '' : user.email || '');
    setPhone(user.whatsapp || '');
  }, [user.fullName, user.username, user.email, user.whatsapp]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileBusy(true);
    setProfileFeedback(null);
    const res = await onUpdateProfileInfo({
      fullName,
      username,
      email,
      whatsapp: phone,
    });
    setProfileBusy(false);
    if (res.ok) {
      setProfileFeedback({ tone: 'success', text: 'Profile information updated successfully.' });
    } else {
      setProfileFeedback({ tone: 'error', text: res.error || 'Could not update profile.' });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (newPassword !== confirmPassword) {
      setPwFeedback({ tone: 'error', text: 'New password and confirm password do not match.' });
      return;
    }
    setPwBusy(true);
    const res = await onUpdatePassword(
      newPassword,
      confirmPassword,
      showCurrentField ? currentPassword : undefined,
    );
    setPwBusy(false);
    if (res.ok) {
      setNewPassword('');
      setConfirmPassword('');
      setCurrentPassword('');
      setShowCurrentField(false);
      setPwFeedback({ tone: 'success', text: 'Password updated successfully.' });
    } else {
      if (res.requiresReauth) {
        setShowCurrentField(true);
      }
      setPwFeedback({ tone: 'error', text: res.error || 'Could not update password.' });
    }
  };

  const displayEmail = isSyntheticAuthEmail(user.email) ? '' : user.email;

  return (
    <div className="space-y-4 md:max-w-[680px] md:mx-auto">
      {/* Compact Profile Summary Header */}
      <section className="gold-frame-soft rounded-[24px] p-4 flex items-center gap-3.5">
        <span className="w-14 h-14 rounded-full surface-teal border-2 border-[#f3c33e] text-[#ffe68a] flex items-center justify-center shrink-0 shadow-xs">
          <User className="w-7 h-7" strokeWidth={2.3} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display font-extrabold text-xl text-[#004f4a] truncate">
            {user.fullName || user.username}
          </h2>
          <p className="text-xs font-semibold text-[#5c3d1e] truncate">
            @{user.username} · {user.whatsapp}
          </p>
          {displayEmail && (
            <p className="text-xs text-[#7a5832] truncate">{displayEmail}</p>
          )}
          <p className="text-[11px] font-bold text-[#00746d] mt-0.5 tabular-nums">
            {farm.coins} Coins · {totalHens} Hens · {farm.totalEggsCollected} Eggs
          </p>
        </div>
      </section>

      {/* Profile Information Form Card (matches uploaded reference) */}
      <section
        className="rounded-[20px] border-2 border-[#e3b74c] bg-[#fffaf0] p-4 sm:p-5 shadow-xs"
        aria-label="Profile Information"
      >
        <h3 className="font-display font-extrabold text-lg text-[#a06a00] mb-3.5">
          Profile Information
        </h3>
        <form onSubmit={(e) => void handleProfileSubmit(e)} className="space-y-3.5">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Name"
              maxLength={40}
              className="w-full rounded-xl border border-[#d6b15c] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
            />
          </div>

          <div>
            <label
              htmlFor="profile-username"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              Username
            </label>
            <input
              id="profile-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              maxLength={20}
              className="w-full rounded-xl border border-[#d6b15c] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              maxLength={120}
              className="w-full rounded-xl border border-[#d6b15c] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
            />
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              Phone
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g., 03001234567"
              maxLength={25}
              className="w-full rounded-xl border border-[#d6b15c] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
            />
          </div>

          {profileFeedback && (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                profileFeedback.tone === 'success'
                  ? 'bg-[#e9fbf0] border-[#4ade80] text-[#14532d]'
                  : 'bg-[#fff0ec] border-[#e0705a] text-[#8f2410]'
              }`}
            >
              {profileFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={profileBusy}
            className="w-full rounded-full border-2 border-[#d49600] py-3 px-4 font-display font-extrabold text-sm sm:text-base text-[#2d1e00] shadow-sm cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-70 flex items-center justify-center gap-2 min-h-[48px]"
            style={{
              background: 'linear-gradient(180deg, #ffe97a 0%, #f8c61c 58%, #e4a100 100%)',
            }}
          >
            {profileBusy && <Loader2 className="w-4 h-4 animate-spin" />}
            {profileBusy ? 'Updating...' : 'Update Profile'}
          </button>
        </form>
      </section>

      {/* Change Password Form Card (matches uploaded reference) */}
      <section
        className="rounded-[20px] border-2 border-[#e3b74c] bg-[#fffaf0] p-4 sm:p-5 shadow-xs"
        aria-label="Change Password"
      >
        <h3 className="font-display font-extrabold text-lg text-[#a06a00] mb-3.5">
          Change Password
        </h3>
        <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3.5">
          {showCurrentField && (
            <div>
              <label
                htmlFor="profile-current-password"
                className="block text-xs font-bold text-[#a06a00] mb-1"
              >
                Current Password
              </label>
              <input
                id="profile-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#d6b15c] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="profile-new-password"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              New Password
            </label>
            <div className="relative">
              <input
                id="profile-new-password"
                type={showNewPw ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 6 characters)"
                autoComplete="new-password"
                className="w-full rounded-xl border border-[#d6b15c] bg-white pl-3.5 pr-10 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8f6a2d] p-1 cursor-pointer"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-confirm-password"
              className="block text-xs font-bold text-[#a06a00] mb-1"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="profile-confirm-password"
                type={showConfirmPw ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                autoComplete="new-password"
                className="w-full rounded-xl border border-[#d6b15c] bg-white pl-3.5 pr-10 py-2.5 text-sm font-medium text-[#2d1e0f] placeholder:text-[#9c8260] outline-none focus:border-[#00746d] focus:ring-2 focus:ring-[#00746d]/20"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8f6a2d] p-1 cursor-pointer"
              >
                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {pwFeedback && (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                pwFeedback.tone === 'success'
                  ? 'bg-[#e9fbf0] border-[#4ade80] text-[#14532d]'
                  : 'bg-[#fff0ec] border-[#e0705a] text-[#8f2410]'
              }`}
            >
              {pwFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={pwBusy}
            className="w-full rounded-full border-2 border-[#d49600] py-3 px-4 font-display font-extrabold text-sm sm:text-base text-[#2d1e00] shadow-sm cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-70 flex items-center justify-center gap-2 min-h-[48px]"
            style={{
              background: 'linear-gradient(180deg, #ffe97a 0%, #f8c61c 58%, #e4a100 100%)',
            }}
          >
            {pwBusy && <Loader2 className="w-4 h-4 animate-spin" />}
            {pwBusy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </section>

      <section
        className="gold-frame-soft rounded-[26px] p-3 divide-y divide-[#ebd0a0]"
        aria-label="Account menu"
      >
        {[
          { label: 'Deposit Request (Easypaisa Placeholder)', icon: Wallet, action: () => onGoWallet('deposit') },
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
