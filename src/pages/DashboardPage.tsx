import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  Clock,
  Copy,
  Gift,
  Lock,
  Plus,
  Share2,
  Trash2,
  Wallet,
} from 'lucide-react';
import { AiMascot } from '../components/AiMascots';
import { BubblyButton } from '../components/BubblyButton';
import { ProfitTrackerWidget } from '../components/ProfitTrackerWidget';
import { useDailyGiftWindow } from '../hooks/useDailyGiftWindow';
import {
  claimDailyGift,
  customizeReferralCodeOnce,
  deleteOwnAccount,
  fetchUserDonations,
  fetchUserNotifications,
  fetchUserReferrals,
  fetchUserWithdrawals,
  markNotificationRead,
  submitWithdrawalRequest,
} from '../services/firestoreService';
import {
  DONATION_TIERS,
  DonationRecord,
  DonationTierName,
  formatCurrency,
  formatDateFriendly,
  formatDateTimeFriendly,
  NotificationRecord,
  PlatformConfig,
  ReferralRecord,
  sanitizeReferralSlug,
  todayDateKey,
  UserProfile,
  WITHDRAWAL_MIN_AMOUNT,
  WithdrawalNetwork,
  WithdrawalRecord,
} from '../types';
import { checkCooldown, stampCooldown } from '../utils/rateLimit';

interface DashboardPageProps {
  user: UserProfile;
  config: PlatformConfig;
  onOpenDonate: (tier?: DonationTierName) => void;
  onRefreshProfile: () => Promise<void>;
  onAccountDeleted: () => void;
}

export function DashboardPage({
  user,
  config,
  onOpenDonate,
  onRefreshProfile,
  onAccountDeleted,
}: DashboardPageProps) {
  const giftWindow = useDailyGiftWindow();
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [notifOpen, setNotifOpen] = useState(false);

  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [customSlug, setCustomSlug] = useState(user.referralCode);
  const [savingSlug, setSavingSlug] = useState(false);
  const [slugMsg, setSlugMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [wdAddress, setWdAddress] = useState('');
  const [wdNetwork, setWdNetwork] = useState<WithdrawalNetwork>('TRC20');
  const [wdAmount, setWdAmount] = useState(String(WITHDRAWAL_MIN_AMOUNT));
  const [submittingWd, setSubmittingWd] = useState(false);
  const [wdMsg, setWdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setCustomSlug(user.referralCode);
  }, [user.referralCode]);

  const referralUrl = `${window.location.origin}/?ref=${encodeURIComponent(user.referralCode)}`;

  async function loadUserData() {
    setLoading(true);
    try {
      const [donList, refList, wdList, notifList] = await Promise.all([
        fetchUserDonations(user.uid),
        fetchUserReferrals(user.uid),
        fetchUserWithdrawals(user.uid),
        fetchUserNotifications(user.uid),
      ]);
      setDonations(donList);
      setReferrals(refList);
      setWithdrawals(wdList);
      setNotifications(notifList);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid, user.totalDonated, user.referralCount, user.giftBalance]);

  const claimedToday = user.lastGiftClaimDate === todayDateKey();
  const canCollectNow =
    giftWindow.state === 'open' && user.pendingDailyGift > 0 && !claimedToday;
  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleMarkRead(item: NotificationRecord) {
    if (item.read) return;
    try {
      await markNotificationRead(item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
    } catch {
      // ignore read failure silently
    }
  }

  async function handleMarkAllRead() {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markNotificationRead(n.id).catch(() => {})));
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function handleCollectGift() {
    if (!canCollectNow) return;
    setClaiming(true);
    setClaimMessage(null);
    try {
      await claimDailyGift(user);
      await onRefreshProfile();
      setClaimMessage(
        `Collected ${formatCurrency(user.pendingDailyGift)} into your USDT Gift Balance.`
      );
    } catch (error) {
      setClaimMessage(
        error instanceof Error ? error.message : 'Unable to collect gift right now.'
      );
    } finally {
      setClaiming(false);
    }
  }

  async function handleCopyReferral() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSaveCustomSlug() {
    setSlugMsg(null);
    const waitSeconds = checkCooldown('referral_edit', 15000);
    if (waitSeconds > 0) {
      setSlugMsg({
        type: 'err',
        text: `Please wait ${waitSeconds} seconds before trying again.`,
      });
      return;
    }

    setSavingSlug(true);
    try {
      const updated = await customizeReferralCodeOnce(user, customSlug);
      stampCooldown('referral_edit');
      await onRefreshProfile();
      setCustomSlug(updated);
      setSlugMsg({
        type: 'ok',
        text: `Your permanent referral link is now /?ref=${updated}`,
      });
    } catch (error) {
      setSlugMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'Could not update referral link.',
      });
    } finally {
      setSavingSlug(false);
    }
  }

  async function handleSubmitWithdrawal() {
    setWdMsg(null);
    const waitSeconds = checkCooldown('withdrawal_request', 20000);
    if (waitSeconds > 0) {
      setWdMsg({
        type: 'err',
        text: `Please wait ${waitSeconds} seconds before sending another withdrawal request.`,
      });
      return;
    }

    const numericAmount = Number(wdAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < WITHDRAWAL_MIN_AMOUNT) {
      setWdMsg({
        type: 'err',
        text: `Minimum withdrawal is $${WITHDRAWAL_MIN_AMOUNT} USDT.`,
      });
      return;
    }

    setSubmittingWd(true);
    try {
      await submitWithdrawalRequest(user, wdAddress, wdNetwork, numericAmount);
      stampCooldown('withdrawal_request');
      setWdMsg({
        type: 'ok',
        text: `Requested $${numericAmount.toFixed(2)} USDT on ${wdNetwork}. Review takes 3 to 5 days.`,
      });
      setWdAddress('');
      setWdAmount(String(WITHDRAWAL_MIN_AMOUNT));
      await onRefreshProfile();
      await loadUserData();
    } catch (error) {
      setWdMsg({
        type: 'err',
        text: error instanceof Error ? error.message : 'Could not submit withdrawal request.',
      });
    } finally {
      setSubmittingWd(false);
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteOwnAccount(user);
      setConfirmDeleteOpen(false);
      onAccountDeleted();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Unable to delete account right now.'
      );
      setDeleting(false);
    }
  }

  const tierProgressPct = Math.min(100, Math.round((user.totalDonated / 500) * 100));
  const latestDonation = donations[0] ?? null;

  return (
    <div className="flex flex-1 flex-col gap-5 pb-8">
      {/* Header Row with Account Name, Green or Red Dot, and Notification Bell */}
      <div className="glass-bubble relative rounded-[32px] px-6 py-5 flex flex-wrap items-center justify-between gap-4 z-20">
        <div className="flex items-center gap-3.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full object-cover border-2 border-white shadow-md"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white text-base font-bold">
              {user.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 truncate">
                {user.displayName}
              </h1>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <span
                  className={`h-3 w-3 rounded-full shadow-sm ${
                    config.dayStatus === 'green' ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                  aria-hidden="true"
                />
                {config.dayStatus === 'green' ? 'Green Day' : 'Red Day'}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              {user.email} | {user.approved ? `${user.tier} Account Approved` : 'Pending approval'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Notification Bell Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((open) => !open)}
              aria-label="Open notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/95 border border-violet-100 text-violet-700 shadow-sm hover:bg-violet-50 transition-all cursor-pointer active:scale-95"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 to-blue-600 px-1 text-[10px] font-bold text-white shadow">
                  {unreadCount}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-[28px] bg-white/95 backdrop-blur-xl border border-violet-100 shadow-2xl p-4 z-50">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-violet-100">
                  <p className="text-sm font-bold text-slate-900">Notifications</p>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="text-[11px] font-semibold text-violet-700 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>

                <div className="mt-3 max-h-72 overflow-y-auto space-y-2">
                  {giftWindow.state === 'open' && user.pendingDailyGift > 0 && !claimedToday ? (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs">
                      <p className="font-bold text-emerald-900">Gift Ready at 19:00</p>
                      <p className="mt-0.5 text-emerald-800">
                        {formatCurrency(user.pendingDailyGift)} USDT waiting to collect before 19:30.
                      </p>
                    </div>
                  ) : null}

                  {notifications.length === 0 ? (
                    <div className="py-4 text-center">
                      <div className="flex justify-center">
                        <AiMascot pose="floating" className="w-16 h-16" />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">All quiet for now.</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void handleMarkRead(n)}
                        className={`w-full text-left rounded-2xl p-3 border transition-colors cursor-pointer ${
                          n.read
                            ? 'bg-slate-50/70 border-slate-100 text-slate-600'
                            : 'bg-violet-50/90 border-violet-200 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{n.title}</span>
                          {!n.read ? (
                            <span className="h-2 w-2 rounded-full bg-violet-600 shrink-0" />
                          ) : null}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed">{n.message}</p>
                        <p className="mt-1 text-[10px] font-mono text-slate-400">
                          {formatDateTimeFriendly(n.createdAt)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <BubblyButton variant="primary" size="md" onClick={() => onOpenDonate()}>
            <Plus className="h-4 w-4" />
            <span>New Donation</span>
          </BubblyButton>
        </div>
      </div>

      {/* Profit Tracker visible to all users */}
      <ProfitTrackerWidget config={config} compact />

      {/* Latest Donation Status Banner */}
      {latestDonation ? (
        <section
          className={`glass-bubble rounded-[28px] p-5 border ${
            latestDonation.paymentStatus === 'approved'
              ? 'border-emerald-200 bg-emerald-50/60'
              : latestDonation.paymentStatus === 'rejected'
                ? 'border-rose-200 bg-rose-50/70'
                : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-600">Latest Donation Status</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {latestDonation.tier} ({formatCurrency(latestDonation.amount)} USDT){' '}
                <span
                  className={
                    latestDonation.paymentStatus === 'approved'
                      ? 'text-emerald-700'
                      : latestDonation.paymentStatus === 'rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                  }
                >
                  {latestDonation.paymentStatus === 'approved'
                    ? 'Approved'
                    : latestDonation.paymentStatus === 'rejected'
                      ? 'Rejected'
                      : 'Pending Review'}
                </span>
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {formatDateFriendly(latestDonation.createdAt)}
            </span>
          </div>
          {latestDonation.paymentStatus === 'rejected' ? (
            <div className="mt-3 rounded-2xl bg-white/90 border border-rose-200 px-4 py-2.5 flex items-start gap-2 text-xs text-rose-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                Reason: {latestDonation.rejectionReason || 'Screenshot could not be verified. Please contact deepgenaai@gmail.com.'}
              </span>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Bubbly Widget Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* Daily Gift Collect Card */}
        <div className="glass-bubble rounded-[32px] p-6 xl:col-span-2 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
                <Gift className="h-4 w-4" />
                <span>Daily Gift</span>
              </div>
              <p className="mt-2 text-4xl font-bold font-mono tabular-nums bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
                {formatCurrency(user.pendingDailyGift)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Clock <span className="font-mono">{giftWindow.nowTimeLabel}</span> | {giftWindow.label}
              </p>
            </div>

            <div className="rounded-[24px] bg-white/90 border border-white px-5 py-3 text-right shadow-sm">
              <p className="text-[11px] font-semibold text-violet-600 flex items-center justify-end gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                <span>{giftWindow.state === 'open' ? 'Time Left' : 'Next 19:00'}</span>
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {giftWindow.countdown}
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-600">
            Collect every day at 19:00, expires in 30 minutes if not online.
          </p>

          {claimMessage ? (
            <p className="mt-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs text-emerald-900">
              {claimMessage}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              {giftWindow.state === 'expired' && !claimedToday
                ? 'Today closed at 19:30.'
                : claimedToday
                  ? 'You collected today.'
                  : user.pendingDailyGift > 0
                    ? 'Ready when 19:00 opens.'
                    : 'Gifts appear here on Green Day and milestones.'}
            </span>

            {giftWindow.state !== 'expired' ? (
              <BubblyButton
                variant="primary"
                size="lg"
                disabled={!canCollectNow || claiming}
                onClick={() => void handleCollectGift()}
              >
                <span>
                  {claiming
                    ? 'Collecting...'
                    : `Collect ${formatCurrency(user.pendingDailyGift)}`}
                </span>
              </BubblyButton>
            ) : null}
          </div>
        </div>

        {/* Gift Balance Card */}
        <div className="glass-bubble rounded-[32px] p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-700">Gift Balance in USDT</p>
            <p className="mt-2 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(user.giftBalance)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Available USDT from gifts and referrals
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-violet-100 pt-4 text-xs">
            <div>
              <p className="text-slate-500">Approved Total</p>
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(user.totalDonated)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Referral Total</p>
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(user.referralEarnings)}
              </p>
            </div>
          </div>
        </div>

        {/* USDT Withdrawal Request Form and History */}
        <div className="glass-bubble rounded-[32px] p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-blue-600" />
              <span>Withdraw Gift Balance (USDT)</span>
            </h2>
            <span className="text-[11px] font-semibold text-violet-700">
              Minimum ${WITHDRAWAL_MIN_AMOUNT} USDT
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Enter your TRC20 or ERC20 USDT address. Requests are reviewed and paid within 3 to 5 days.
          </p>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="sm:col-span-2 text-slate-600">
              USDT Wallet Address
              <input
                type="text"
                value={wdAddress}
                onChange={(e) => setWdAddress(e.target.value)}
                placeholder="Enter your TRC20 or ERC20 address"
                className="mt-1 w-full rounded-full bg-white border border-violet-200 px-4 py-2.5 font-mono text-slate-900 outline-none focus:border-violet-500"
              />
            </label>

            <label className="text-slate-600">
              Network
              <select
                value={wdNetwork}
                onChange={(e) => setWdNetwork(e.target.value as WithdrawalNetwork)}
                className="mt-1 w-full rounded-full bg-white border border-violet-200 px-4 py-2.5 font-semibold text-slate-900 outline-none focus:border-violet-500"
              >
                <option value="TRC20">TRC20</option>
                <option value="ERC20">ERC20</option>
              </select>
            </label>
          </div>

          <div className="mt-3 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
            <label className="sm:w-48 text-slate-600">
              Amount (USDT)
              <input
                type="number"
                min={WITHDRAWAL_MIN_AMOUNT}
                step="0.01"
                value={wdAmount}
                onChange={(e) => setWdAmount(e.target.value)}
                className="mt-1 w-full rounded-full bg-white border border-violet-200 px-4 py-2.5 font-mono text-slate-900 outline-none focus:border-violet-500"
              />
            </label>
            <BubblyButton
              variant="blue"
              size="md"
              disabled={submittingWd || user.giftBalance < WITHDRAWAL_MIN_AMOUNT}
              onClick={() => void handleSubmitWithdrawal()}
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>{submittingWd ? 'Submitting...' : 'Request Withdrawal'}</span>
            </BubblyButton>
          </div>

          {wdMsg ? (
            <p
              className={`mt-3 rounded-2xl px-4 py-2 text-xs border ${
                wdMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {wdMsg.text}
            </p>
          ) : null}

          <div className="mt-5 pt-4 border-t border-violet-100">
            <p className="text-xs font-bold text-slate-800 mb-2">Withdrawal Status History</p>
            {loading ? (
              <div className="h-12 rounded-2xl bg-violet-100/60 animate-pulse" />
            ) : withdrawals.length === 0 ? (
              <div className="rounded-2xl bg-white/75 p-4 flex items-center gap-3 text-xs text-slate-500">
                <AiMascot pose="coin" className="w-14 h-14 shrink-0" />
                <span>No withdrawals requested yet. Once your balance reaches $10 USDT, request a payout above.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-violet-100 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Amount</th>
                      <th className="py-2 px-3 font-semibold">Network</th>
                      <th className="py-2 px-3 font-semibold">Address</th>
                      <th className="py-2 px-3 font-semibold">Status</th>
                      <th className="py-2 pl-3 font-semibold text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-50">
                    {withdrawals.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                          {formatCurrency(w.amount)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-700">{w.network}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 max-w-[160px] truncate">
                          {w.usdtAddress}
                        </td>
                        <td className="py-2.5 px-3 font-semibold capitalize">
                          <span
                            className={
                              w.status === 'paid'
                                ? 'text-emerald-700'
                                : w.status === 'rejected'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                            }
                          >
                            {w.status === 'paid'
                              ? 'Paid'
                              : w.status === 'rejected'
                                ? 'Refunded'
                                : 'Pending'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono text-slate-500">
                          {formatDateFriendly(w.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Tier Progress Widget */}
        <div className="glass-bubble rounded-[32px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">Tier Progress</span>
              <span className="font-mono font-semibold text-violet-700">
                {tierProgressPct}%
              </span>
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-violet-100 p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all"
                style={{ width: `${Math.max(4, tierProgressPct)}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              {DONATION_TIERS.map((tier) => {
                const reached = user.totalDonated >= tier.amount;
                return (
                  <div
                    key={tier.name}
                    className={`rounded-2xl py-2 px-1 border ${
                      reached
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white/80 border-violet-100 text-slate-600'
                    }`}
                  >
                    <p className="font-semibold">{tier.name}</p>
                    <p className="font-mono tabular-nums">${tier.amount}</p>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
            Accounts activate after Admin approves your USDT payment screenshot.
          </p>
        </div>

        {/* One Time Editable Referral Link */}
        <div className="glass-bubble rounded-[32px] p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Share2 className="h-4 w-4 text-violet-600" />
              <span>Referral Link</span>
            </h2>
            {user.referralEditedOnce ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                <span>Locked forever</span>
              </span>
            ) : (
              <span className="text-xs font-semibold text-violet-700">1 edit available</span>
            )}
          </div>

          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            You can only change your referral link once. Whatever you choose will remain
            forever. Earn $10 after your referred friend completes an Admin approved donation.
          </p>

          <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="text"
              readOnly
              value={referralUrl}
              aria-label="Shareable referral link"
              className="flex-1 rounded-full bg-white border border-violet-100 px-4 py-2.5 text-xs font-mono text-slate-800 outline-none"
            />
            <BubblyButton variant="purple" size="sm" onClick={() => void handleCopyReferral()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </BubblyButton>
          </div>

          {!user.referralEditedOnce ? (
            <div className="mt-4 pt-4 border-t border-violet-100 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                value={customSlug}
                onChange={(e) => setCustomSlug(sanitizeReferralSlug(e.target.value))}
                placeholder="Custom slug like ALEX2030"
                aria-label="Custom referral slug"
                className="flex-1 rounded-full bg-white border border-violet-200 px-4 py-2.5 text-xs font-mono text-slate-900 outline-none focus:border-violet-500"
              />
              <BubblyButton
                variant="blue"
                size="sm"
                disabled={savingSlug}
                onClick={() => void handleSaveCustomSlug()}
              >
                <span>{savingSlug ? 'Saving...' : 'Save Forever'}</span>
              </BubblyButton>
            </div>
          ) : null}

          {slugMsg ? (
            <p
              className={`mt-2 text-xs ${
                slugMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {slugMsg.text}
            </p>
          ) : null}

          {/* Referred Friends Table */}
          <div className="mt-5 pt-4 border-t border-violet-100">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-800">Referred Friends</p>
              <span className="text-xs font-mono text-slate-500">{user.referralCount} credited</span>
            </div>
            {loading ? (
              <div className="h-12 rounded-2xl bg-blue-100/60 animate-pulse" />
            ) : referrals.length === 0 ? (
              <div className="rounded-2xl bg-white/75 p-4 flex items-center gap-3 text-xs text-slate-500">
                <AiMascot pose="waving" className="w-14 h-14 shrink-0" />
                <span>Share your link with friends to earn $10 USDT when their donation is approved.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-violet-100 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Friend</th>
                      <th className="py-2 px-3 font-semibold">Donation</th>
                      <th className="py-2 px-3 font-semibold">Status</th>
                      <th className="py-2 pl-3 font-semibold text-right">Reward</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-50">
                    {referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-800">{r.referredName}</td>
                        <td className="py-2.5 px-3 font-mono">{formatCurrency(r.donationAmount)}</td>
                        <td className="py-2.5 px-3 font-semibold capitalize">
                          <span className={r.status === 'credited' ? 'text-emerald-700' : 'text-amber-700'}>
                            {r.status === 'credited' ? 'Credited' : 'Pending Approval'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-emerald-700">
                          +$10
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Donation History and Delete Account */}
        <div className="flex flex-col gap-5">
          <div className="glass-bubble rounded-[32px] p-6 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Donation History</h2>
              <span className="text-xs font-mono text-slate-500">{donations.length} submitted</span>
            </div>

            {loading ? (
              <div className="space-y-2">
                <div className="h-12 rounded-2xl bg-violet-100/60 animate-pulse" />
                <div className="h-12 rounded-2xl bg-blue-100/60 animate-pulse" />
              </div>
            ) : donations.length === 0 ? (
              <div className="rounded-2xl bg-white/75 p-5 flex flex-col items-center text-center gap-2 text-xs text-slate-500">
                <AiMascot pose="typing" className="w-20 h-20" />
                <span>No donations submitted yet. Upload a USDT payment screenshot to begin.</span>
              </div>
            ) : (
              <ul className="space-y-3 text-xs">
                {donations.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-2xl bg-white/85 border border-white p-3 shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={d.screenshotDataUrl}
                        alt={d.screenshotName}
                        className="h-11 w-14 rounded-xl object-cover border border-violet-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">
                            {d.tier} ({formatCurrency(d.amount)})
                          </span>
                          <span
                            className={`font-semibold capitalize ${
                              d.paymentStatus === 'approved'
                                ? 'text-emerald-700'
                                : d.paymentStatus === 'rejected'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {d.paymentStatus === 'pending'
                              ? 'Pending Review'
                              : d.paymentStatus === 'approved'
                                ? 'Approved'
                                : 'Rejected'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {formatDateFriendly(d.createdAt)}
                        </p>
                      </div>
                    </div>
                    {d.paymentStatus === 'rejected' && d.rejectionReason ? (
                      <p className="mt-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] text-rose-800">
                        Reason: {d.rejectionReason}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="glass-bubble rounded-[32px] p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-900">Account Settings</p>
              <p className="text-[11px] text-slate-500">Remove account permanently</p>
            </div>
            <BubblyButton
              variant="red"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </BubblyButton>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/35 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
        >
          <div className="glass-bubble w-full max-w-md rounded-[32px] p-7">
            <h2 className="text-lg font-bold text-slate-900">Delete your account?</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              This permanently removes your DeepGenaAi account and referral link.
            </p>
            {deleteError ? (
              <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-3 py-2">
                {deleteError}
              </p>
            ) : null}
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <BubblyButton
                variant="white"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
              >
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton
                variant="red"
                size="sm"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
