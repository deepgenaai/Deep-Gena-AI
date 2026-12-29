import { ChangeEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Gift,
  Mail,
  Pencil,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  Wallet,
  X,
} from 'lucide-react';
import { BubblyButton } from '../components/BubblyButton';
import {
  approveDonationAdmin,
  approveReferralPayout,
  fetchAllDonationsAdmin,
  fetchAllReferralsAdmin,
  fetchAllUsersAdmin,
  fetchAllWithdrawalsAdmin,
  fetchDayEventsAdmin,
  markWithdrawalPaidAdmin,
  rejectDonationAdmin,
  rejectWithdrawalAdmin,
  sendThankYouGiftToAllAdmin,
  triggerGreenDay,
  triggerRedDay,
  updateDonationAdmin,
  updateProfitTrackerAdmin,
  updateUserAccountAdmin,
} from '../services/firestoreService';
import {
  AccountTier,
  DayEventRecord,
  detectMilestoneHit,
  DonationRecord,
  DonationTierName,
  formatCurrency,
  formatDateTimeFriendly,
  formatWholeCurrency,
  PaymentStatus,
  PlatformConfig,
  PROGRAM_TARGET_YEAR,
  ReferralRecord,
  todayDateKey,
  UserProfile,
  WithdrawalRecord,
} from '../types';
import { compressScreenshot } from '../utils/compressImage';

interface AdminPageProps {
  adminEmail: string;
  config: PlatformConfig;
  onConfigUpdated: () => Promise<void>;
}

type ConfirmAction = 'green_day' | 'profit_edit' | null;

export function AdminPage({ adminEmail, config, onConfigUpdated }: AdminPageProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [events, setEvents] = useState<DayEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editRaised, setEditRaised] = useState(String(config.totalDonations));
  const [editTarget, setEditTarget] = useState(String(config.programTarget));
  const [giftPerUser, setGiftPerUser] = useState('5');
  const [milestoneLabel, setMilestoneLabel] = useState('Milestone Thank You Gift');

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [zoomDonation, setZoomDonation] = useState<DonationRecord | null>(null);

  // Reject Donation with Reason modal
  const [rejectingDonation, setRejectingDonation] = useState<DonationRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Reject Withdrawal with Note modal
  const [rejectingWithdrawal, setRejectingWithdrawal] = useState<WithdrawalRecord | null>(null);
  const [withdrawalNote, setWithdrawalNote] = useState('');

  // Full User Account Editor
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    tier: 'None' as AccountTier,
    approved: false,
    totalDonated: '0',
    giftBalance: '0',
    pendingDailyGift: '0',
    referralCode: '',
    referralEditedOnce: false,
    referralCount: '0',
    referralEarnings: '0',
  });

  // Full Donation and Screenshot Editor
  const [editingDonation, setEditingDonation] = useState<DonationRecord | null>(null);
  const [editDonForm, setEditDonForm] = useState({
    tier: 'Basic' as DonationTierName,
    paymentStatus: 'pending' as PaymentStatus,
    screenshotDataUrl: '',
    screenshotName: '',
    rejectionReason: '',
  });

  useEffect(() => {
    setEditRaised(String(config.totalDonations));
    setEditTarget(String(config.programTarget));
  }, [config.totalDonations, config.programTarget]);

  async function loadAll() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [u, d, w, r, e] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchAllDonationsAdmin(),
        fetchAllWithdrawalsAdmin(),
        fetchAllReferralsAdmin(),
        fetchDayEventsAdmin(),
      ]);
      setUsers(u);
      setDonations(d);
      setWithdrawals(w);
      setReferrals(r);
      setEvents(e);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Could not load admin records.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function openEditUser(u: UserProfile) {
    setEditingUser(u);
    setEditForm({
      displayName: u.displayName,
      tier: u.tier,
      approved: u.approved,
      totalDonated: String(u.totalDonated),
      giftBalance: String(u.giftBalance),
      pendingDailyGift: String(u.pendingDailyGift),
      referralCode: u.referralCode,
      referralEditedOnce: u.referralEditedOnce,
      referralCount: String(u.referralCount),
      referralEarnings: String(u.referralEarnings),
    });
  }

  function openEditDonation(d: DonationRecord) {
    setEditingDonation(d);
    setEditDonForm({
      tier: d.tier,
      paymentStatus: d.paymentStatus,
      screenshotDataUrl: d.screenshotDataUrl,
      screenshotName: d.screenshotName,
      rejectionReason: d.rejectionReason || '',
    });
  }

  async function handleReplaceScreenshot(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressScreenshot(file);
      setEditDonForm((prev) => ({
        ...prev,
        screenshotDataUrl: compressed,
        screenshotName: file.name.slice(0, 120),
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process screenshot.');
    }
  }

  async function handleSaveEditDonation() {
    if (!editingDonation) return;
    setActing(true);
    setErrorMsg(null);
    const amount = editDonForm.tier === 'Premium' ? 500 : editDonForm.tier === 'Standard' ? 100 : 50;
    try {
      await updateDonationAdmin(editingDonation.id, {
        tier: editDonForm.tier,
        amount,
        paymentStatus: editDonForm.paymentStatus,
        screenshotDataUrl: editDonForm.screenshotDataUrl,
        screenshotName: editDonForm.screenshotName,
        rejectionReason: editDonForm.rejectionReason || undefined,
      });
      setFeedback(`Updated donation record for ${editingDonation.donorName}.`);
      setEditingDonation(null);
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not update donation.');
    } finally {
      setActing(false);
    }
  }

  async function handleSaveEditUser() {
    if (!editingUser) return;
    setActing(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateUserAccountAdmin(editingUser.uid, {
        displayName: editForm.displayName,
        tier: editForm.tier,
        approved: editForm.approved,
        totalDonated: Number(editForm.totalDonated),
        giftBalance: Number(editForm.giftBalance),
        pendingDailyGift: Number(editForm.pendingDailyGift),
        referralCode: editForm.referralCode,
        referralEditedOnce: editForm.referralEditedOnce,
        referralCount: Number(editForm.referralCount),
        referralEarnings: Number(editForm.referralEarnings),
      });
      setFeedback(`Updated account details for ${editForm.displayName}.`);
      setEditingUser(null);
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not update user.');
    } finally {
      setActing(false);
    }
  }

  async function handleApproveDonation(d: DonationRecord) {
    setActing(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const donor = users.find((u) => u.uid === d.donorUid);
      const pendingRef = referrals.find(
        (r) => r.donationId === d.id && r.status === 'pending'
      );
      const prevTotal = config.totalDonations;
      const { nextTotalDonations } = await approveDonationAdmin(
        adminEmail,
        d,
        donor,
        config,
        pendingRef
      );
      const milestone = detectMilestoneHit(prevTotal, nextTotalDonations);
      setFeedback(
        milestone
          ? `Approved $${d.amount}. Tracker hit a $${milestone.toLocaleString()} milestone. Send Thank You gifts below.`
          : `Approved ${d.donorName} ${d.tier} ($${d.amount} USDT) donation.`
      );
      await onConfigUpdated();
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to approve donation.');
    } finally {
      setActing(false);
    }
  }

  async function handleConfirmRejectDonation() {
    if (!rejectingDonation) return;
    setActing(true);
    setErrorMsg(null);
    try {
      await rejectDonationAdmin(adminEmail, rejectingDonation, rejectionReason);
      setFeedback(`Rejected submission from ${rejectingDonation.donorName} with reason saved.`);
      setRejectingDonation(null);
      setRejectionReason('');
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to reject donation.');
    } finally {
      setActing(false);
    }
  }

  async function handleMarkWithdrawalPaid(w: WithdrawalRecord) {
    setActing(true);
    setErrorMsg(null);
    try {
      await markWithdrawalPaidAdmin(adminEmail, w);
      setFeedback(`Marked ${formatCurrency(w.amount)} USDT withdrawal paid for ${w.userName}.`);
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to mark withdrawal paid.');
    } finally {
      setActing(false);
    }
  }

  async function handleConfirmRejectWithdrawal() {
    if (!rejectingWithdrawal) return;
    setActing(true);
    setErrorMsg(null);
    try {
      await rejectWithdrawalAdmin(adminEmail, rejectingWithdrawal, withdrawalNote);
      setFeedback(`Refunded ${formatCurrency(rejectingWithdrawal.amount)} USDT back to ${rejectingWithdrawal.userName}.`);
      setRejectingWithdrawal(null);
      setWithdrawalNote('');
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to refund withdrawal.');
    } finally {
      setActing(false);
    }
  }

  async function executeGreenDay() {
    setConfirmAction(null);
    setActing(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const result = await triggerGreenDay(adminEmail, users, config);
      setFeedback(
        `Green Day activated. Credited ${formatCurrency(result.totalCredited)} (10%) to ${result.affectedCount} approved donor account${result.affectedCount === 1 ? '' : 's'}.`
      );
      await onConfigUpdated();
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to activate Green Day.');
    } finally {
      setActing(false);
    }
  }

  async function handleRedDay() {
    setActing(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await triggerRedDay(adminEmail, users, config);
      setFeedback('Red Day activated. All account dots are now Red.');
      await onConfigUpdated();
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to activate Red Day.');
    } finally {
      setActing(false);
    }
  }

  async function executeSaveTracker() {
    setConfirmAction(null);
    setActing(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateProfitTrackerAdmin(
        adminEmail,
        Number(editRaised) || 0,
        Number(editTarget) || 200000,
        config
      );
      setFeedback(
        `Updated Donations Balance to ${formatWholeCurrency(Number(editRaised) || 0)} of ${formatWholeCurrency(Number(editTarget) || 200000)}.`
      );
      await onConfigUpdated();
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to update tracker.');
    } finally {
      setActing(false);
    }
  }

  async function handleSendThankYouGift() {
    const amount = Number(giftPerUser);
    if (!amount || amount <= 0) return;
    setActing(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await sendThankYouGiftToAllAdmin(adminEmail, users, amount, milestoneLabel);
      setFeedback(
        `Sent ${formatCurrency(amount)} Thank You gift to all ${users.length} users.`
      );
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to send thank you gifts.');
    } finally {
      setActing(false);
    }
  }

  async function handleApproveReferral(ref: ReferralRecord) {
    setActing(true);
    setErrorMsg(null);
    try {
      await approveReferralPayout(adminEmail, ref);
      setFeedback(`Credited $10 referral bonus to ${ref.referrerCode}.`);
      await loadAll();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to credit referral.');
    } finally {
      setActing(false);
    }
  }

  function handleExportBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: adminEmail,
      config,
      users,
      donations,
      withdrawals,
      referrals,
      activityLog: events,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deepgenaai_backup_${todayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded full JSON database backup to your device.');
  }

  const pendingDonations = donations.filter((d) => d.paymentStatus === 'pending');
  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending');
  const approvedUsersCount = users.filter((u) => u.approved).length;

  return (
    <div className="flex flex-1 flex-col gap-5 pb-8">
      {/* Header and Day Controls */}
      <section className="glass-bubble rounded-[34px] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
            <ShieldCheck className="h-4 w-4" />
            <span>Private Admin Console | {adminEmail}</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
            DeepGenaAi Control Center
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Current status:{' '}
            <span className="inline-flex items-center gap-1.5 font-bold">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  config.dayStatus === 'green' ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                aria-hidden="true"
              />
              {config.dayStatus === 'green' ? 'Green Day' : 'Red Day'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <BubblyButton
            variant="green"
            size="md"
            disabled={acting || loading}
            onClick={() => setConfirmAction('green_day')}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Green Day (+10%)</span>
          </BubblyButton>
          <BubblyButton
            variant="red"
            size="md"
            disabled={acting || loading}
            onClick={() => void handleRedDay()}
          >
            <TrendingDown className="h-4 w-4" />
            <span>Red Day</span>
          </BubblyButton>
          <BubblyButton
            variant="white"
            size="md"
            disabled={loading}
            onClick={handleExportBackup}
          >
            <Download className="h-4 w-4 text-violet-700" />
            <span>Export JSON Backup</span>
          </BubblyButton>
        </div>
      </section>

      {feedback ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900">
          {feedback}
        </div>
      ) : null}
      {errorMsg ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-900">
          {errorMsg}
        </div>
      ) : null}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminKpi label="Total Users" value={String(users.length)} />
        <AdminKpi label="Approved Donors" value={String(approvedUsersCount)} />
        <AdminKpi label="Pending Donations" value={String(pendingDonations.length)} />
        <AdminKpi
          label={`Tracker (${PROGRAM_TARGET_YEAR})`}
          value={formatWholeCurrency(config.totalDonations)}
        />
      </div>

      {/* Profit Tracker Control and Thank You Gifts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="glass-bubble rounded-[32px] p-6">
          <h2 className="text-sm font-bold text-slate-900">Donations Balance Editor</h2>
          <p className="mt-1 text-xs text-slate-600">
            Default $7,906 toward the $200,000 target by {PROGRAM_TARGET_YEAR}.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600">
              Current Raised ($)
              <input
                type="number"
                value={editRaised}
                onChange={(e) => setEditRaised(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-violet-400"
              />
            </label>
            <label className="text-xs text-slate-600">
              Target ($)
              <input
                type="number"
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-violet-400"
              />
            </label>
          </div>
          <div className="mt-4">
            <BubblyButton
              variant="primary"
              size="sm"
              disabled={acting}
              onClick={() => setConfirmAction('profit_edit')}
            >
              <span>Save Tracker</span>
            </BubblyButton>
          </div>
        </section>

        <section className="glass-bubble rounded-[32px] p-6">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Gift className="h-4 w-4 text-purple-600" />
            <span>Milestone Thank You Gift</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Reward everyone when the tracker hits 000 or 0000 milestones.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600">
              Gift Per User ($)
              <input
                type="number"
                min="1"
                value={giftPerUser}
                onChange={(e) => setGiftPerUser(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-violet-400"
              />
            </label>
            <label className="text-xs text-slate-600">
              Note
              <input
                type="text"
                value={milestoneLabel}
                onChange={(e) => setMilestoneLabel(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-violet-400"
              />
            </label>
          </div>
          <div className="mt-4">
            <BubblyButton
              variant="purple"
              size="sm"
              disabled={acting || users.length === 0}
              onClick={() => void handleSendThankYouGift()}
            >
              <span>Send to {users.length} Users</span>
            </BubblyButton>
          </div>
        </section>
      </div>

      {/* Withdrawal Queue */}
      <section className="glass-bubble rounded-[32px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-blue-600" />
            <span>USDT Withdrawal Queue</span>
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {pendingWithdrawals.length} pending
          </span>
        </div>

        {withdrawals.length === 0 ? (
          <p className="text-xs text-slate-500">No withdrawal requests submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-violet-100 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">User</th>
                  <th className="py-2 px-3 font-semibold">Amount</th>
                  <th className="py-2 px-3 font-semibold">Network</th>
                  <th className="py-2 px-3 font-semibold">USDT Address</th>
                  <th className="py-2 px-3 font-semibold">Status</th>
                  <th className="py-2 pl-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-50">
                {withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900">{w.userName}</p>
                      <p className="text-[11px] font-mono text-slate-500">{w.userEmail}</p>
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900">
                      {formatCurrency(w.amount)}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700">{w.network}</td>
                    <td className="py-3 px-3 font-mono text-slate-600 max-w-[180px] break-all">
                      {w.usdtAddress}
                    </td>
                    <td className="py-3 px-3 font-semibold capitalize">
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
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {w.status === 'pending' ? (
                          <>
                            <BubblyButton
                              variant="green"
                              size="sm"
                              disabled={acting}
                              onClick={() => void handleMarkWithdrawalPaid(w)}
                            >
                              <span>Mark Paid</span>
                            </BubblyButton>
                            <BubblyButton
                              variant="red"
                              size="sm"
                              disabled={acting}
                              onClick={() => {
                                setRejectingWithdrawal(w);
                                setWithdrawalNote('');
                              }}
                            >
                              <span>Refund</span>
                            </BubblyButton>
                          </>
                        ) : null}
                        <a
                          href={`mailto:${w.userEmail}?subject=${encodeURIComponent(
                            'DeepGenaAi Withdrawal Update'
                          )}&body=${encodeURIComponent(
                            `Hello ${w.userName}, your USDT withdrawal request of $${w.amount.toFixed(
                              2
                            )} on ${w.network} is currently ${w.status}.`
                          )}`}
                        >
                          <BubblyButton variant="white" size="sm" ariaLabel="Email user">
                            <Mail className="h-3.5 w-3.5 text-blue-700" />
                          </BubblyButton>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Donation Approvals and Screenshot Editor */}
      <section className="glass-bubble rounded-[32px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Donation Approvals and Screenshots
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {pendingDonations.length} pending
          </span>
        </div>

        {donations.length === 0 ? (
          <p className="text-xs text-slate-500">No donations submitted yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {donations.map((d) => (
              <div
                key={d.id}
                className="flex gap-3.5 rounded-[26px] bg-white/85 border border-white p-4 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setZoomDonation(d)}
                  className="shrink-0 overflow-hidden rounded-2xl border border-violet-100 cursor-pointer"
                  title="Inspect full screenshot"
                >
                  <img
                    src={d.screenshotDataUrl}
                    alt={d.screenshotName}
                    className="h-20 w-24 object-cover"
                  />
                </button>
                <div className="flex flex-1 flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {d.donorName} | {d.tier} (${d.amount})
                      </p>
                      <span
                        className={`text-[11px] font-bold capitalize ${
                          d.paymentStatus === 'approved'
                            ? 'text-emerald-700'
                            : d.paymentStatus === 'rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {d.paymentStatus}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {d.donorEmail}
                    </p>
                    {d.paymentStatus === 'rejected' && d.rejectionReason ? (
                      <p className="mt-1 text-[11px] text-rose-700 truncate">
                        Reason: {d.rejectionReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {d.paymentStatus === 'pending' ? (
                      <>
                        <BubblyButton
                          variant="green"
                          size="sm"
                          disabled={acting}
                          onClick={() => void handleApproveDonation(d)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </BubblyButton>
                        <BubblyButton
                          variant="red"
                          size="sm"
                          disabled={acting}
                          onClick={() => {
                            setRejectingDonation(d);
                            setRejectionReason('');
                          }}
                        >
                          <span>Reject</span>
                        </BubblyButton>
                      </>
                    ) : null}
                    <BubblyButton
                      variant="white"
                      size="sm"
                      onClick={() => openEditDonation(d)}
                    >
                      <Pencil className="h-3 w-3 text-violet-700" />
                      <span>Edit</span>
                    </BubblyButton>
                    <a
                      href={`mailto:${d.donorEmail}?subject=${encodeURIComponent(
                        'DeepGenaAi Donation Update'
                      )}&body=${encodeURIComponent(
                        `Hello ${d.donorName}, your ${d.tier} ($${d.amount} USDT) donation status is currently ${d.paymentStatus}.`
                      )}`}
                    >
                      <BubblyButton variant="white" size="sm" ariaLabel="Email donor">
                        <Mail className="h-3.5 w-3.5 text-blue-700" />
                      </BubblyButton>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Users Table */}
      <section className="glass-bubble rounded-[32px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            All User Accounts ({users.length})
          </h2>
          <span className="text-xs text-slate-500">Full edit access</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-100 text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Name</th>
                <th className="py-2.5 px-3 font-semibold">Email</th>
                <th className="py-2.5 px-3 font-semibold">Tier</th>
                <th className="py-2.5 px-3 font-semibold">Approved</th>
                <th className="py-2.5 px-3 font-semibold text-right">Donated</th>
                <th className="py-2.5 px-3 font-semibold text-right">Gift Bal</th>
                <th className="py-2.5 px-3 font-semibold">Referral</th>
                <th className="py-2.5 px-3 font-semibold">Dot</th>
                <th className="py-2.5 pl-3 font-semibold text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-50">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 pr-3 font-semibold whitespace-nowrap text-slate-900">
                    {u.displayName}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                    {u.email}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">{u.tier}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={u.approved ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                      {u.approved ? 'Approved' : 'Pending'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatCurrency(u.totalDonated)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatCurrency(u.giftBalance + u.pendingDailyGift)}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                    {u.referralCode}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          config.dayStatus === 'green' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {config.dayStatus === 'green' ? 'Green' : 'Red'}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <BubblyButton variant="white" size="sm" onClick={() => openEditUser(u)}>
                      <Pencil className="h-3 w-3 text-violet-700" />
                      <span>Edit</span>
                    </BubblyButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Referral Logs and Admin Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="glass-bubble rounded-[32px] p-6">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Referral Logs ($10)</h2>
          {referrals.length === 0 ? (
            <p className="text-xs text-slate-500">No referral entries yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {referrals.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-white px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {r.referredName} to {r.referrerCode}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      Donation {formatCurrency(r.donationAmount)}
                    </p>
                  </div>
                  {r.status === 'credited' ? (
                    <span className="text-[11px] font-semibold text-emerald-700">Credited</span>
                  ) : (
                    <BubblyButton
                      variant="green"
                      size="sm"
                      disabled={acting}
                      onClick={() => void handleApproveReferral(r)}
                    >
                      <span>Credit $10</span>
                    </BubblyButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass-bubble rounded-[32px] p-6">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Admin Activity Log</h2>
          {events.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs max-h-96 overflow-y-auto pr-1">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-2xl bg-white/85 border border-white px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {ev.note || ev.type.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-violet-700 shrink-0">
                      {formatCurrency(ev.totalCreditedAmount)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
                    <span>{ev.triggeredByEmail}</span>
                    <span>{formatDateTimeFriendly(ev.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Two Step Confirmation Modal for Green Day and Profit Tracker */}
      {confirmAction ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/45 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm admin action"
        >
          <div className="glass-bubble w-full max-w-md rounded-[34px] p-7">
            <h2 className="text-lg font-bold text-slate-900">
              {confirmAction === 'green_day'
                ? 'Confirm Green Day (+10%)?'
                : 'Confirm Donations Balance Update?'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {confirmAction === 'green_day'
                ? `This will credit 10% to ${approvedUsersCount} approved donor accounts and notify everyone for the 19:00 window.`
                : `This updates the public Donations Balance to ${formatWholeCurrency(
                    Number(editRaised) || 0
                  )} of ${formatWholeCurrency(Number(editTarget) || 200000)}.`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <BubblyButton
                variant="white"
                size="sm"
                onClick={() => setConfirmAction(null)}
              >
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton
                variant={confirmAction === 'green_day' ? 'green' : 'primary'}
                size="sm"
                disabled={acting}
                onClick={() =>
                  void (confirmAction === 'green_day'
                    ? executeGreenDay()
                    : executeSaveTracker())
                }
              >
                <span>
                  {confirmAction === 'green_day'
                    ? 'Yes, Trigger Green Day'
                    : 'Yes, Update Tracker'}
                </span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Donation with Reason Modal */}
      {rejectingDonation ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/45 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reject donation with reason"
        >
          <div className="glass-bubble w-full max-w-md rounded-[34px] p-7">
            <h2 className="text-lg font-bold text-slate-900">Reject Donation</h2>
            <p className="mt-1 text-xs text-slate-600">
              Add a short reason for {rejectingDonation.donorName}. They will see this inside their dashboard.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Example: Screenshot amount did not match selected tier."
              className="mt-3 w-full rounded-2xl bg-white border border-violet-200 p-3 text-xs text-slate-900 outline-none focus:border-violet-500"
            />
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <BubblyButton
                variant="white"
                size="sm"
                onClick={() => setRejectingDonation(null)}
              >
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton
                variant="red"
                size="sm"
                disabled={acting}
                onClick={() => void handleConfirmRejectDonation()}
              >
                <span>Confirm Reject</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject and Refund Withdrawal Modal */}
      {rejectingWithdrawal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/45 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Refund withdrawal request"
        >
          <div className="glass-bubble w-full max-w-md rounded-[34px] p-7">
            <h2 className="text-lg font-bold text-slate-900">Refund Withdrawal?</h2>
            <p className="mt-1 text-xs text-slate-600">
              Return {formatCurrency(rejectingWithdrawal.amount)} USDT back to {rejectingWithdrawal.userName} gift balance.
            </p>
            <textarea
              rows={2}
              value={withdrawalNote}
              onChange={(e) => setWithdrawalNote(e.target.value)}
              placeholder="Optional note for the user"
              className="mt-3 w-full rounded-2xl bg-white border border-violet-200 p-3 text-xs text-slate-900 outline-none focus:border-violet-500"
            />
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <BubblyButton
                variant="white"
                size="sm"
                onClick={() => setRejectingWithdrawal(null)}
              >
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton
                variant="red"
                size="sm"
                disabled={acting}
                onClick={() => void handleConfirmRejectWithdrawal()}
              >
                <span>Confirm Refund</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Screenshot Full Size Viewer */}
      {zoomDonation ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/50 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomDonation(null)}
        >
          <div
            className="glass-bubble max-w-2xl w-full rounded-[32px] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {zoomDonation.donorName} | {zoomDonation.tier} (${zoomDonation.amount})
                </p>
                <p className="text-xs text-slate-500 font-mono">{zoomDonation.screenshotName}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomDonation(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-violet-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={zoomDonation.screenshotDataUrl}
              alt={zoomDonation.screenshotName}
              className="w-full max-h-[68vh] object-contain rounded-2xl border border-violet-100 bg-white"
            />
          </div>
        </div>
      ) : null}

      {/* Full Account Editor Modal */}
      {editingUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/40 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit user account"
        >
          <div className="glass-bubble my-6 w-full max-w-xl rounded-[34px] p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold text-violet-700">Full Account Editor</p>
                <h2 className="text-lg font-bold text-slate-900">{editingUser.email}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-violet-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="text-slate-600">
                Display Name
                <input
                  type="text"
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Account Tier
                <select
                  value={editForm.tier}
                  onChange={(e) => setEditForm({ ...editForm, tier: e.target.value as AccountTier })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 text-slate-900"
                >
                  <option value="None">None</option>
                  <option value="Basic">Basic ($50)</option>
                  <option value="Standard">Standard ($100)</option>
                  <option value="Premium">Premium ($500)</option>
                </select>
              </label>
              <label className="text-slate-600">
                Total Donated ($)
                <input
                  type="number"
                  value={editForm.totalDonated}
                  onChange={(e) => setEditForm({ ...editForm, totalDonated: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Gift Balance ($)
                <input
                  type="number"
                  value={editForm.giftBalance}
                  onChange={(e) => setEditForm({ ...editForm, giftBalance: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Pending Daily Gift ($)
                <input
                  type="number"
                  value={editForm.pendingDailyGift}
                  onChange={(e) => setEditForm({ ...editForm, pendingDailyGift: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Referral Code
                <input
                  type="text"
                  value={editForm.referralCode}
                  onChange={(e) => setEditForm({ ...editForm, referralCode: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Referral Count
                <input
                  type="number"
                  value={editForm.referralCount}
                  onChange={(e) => setEditForm({ ...editForm, referralCount: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="text-slate-600">
                Referral Earnings ($)
                <input
                  type="number"
                  value={editForm.referralEarnings}
                  onChange={(e) => setEditForm({ ...editForm, referralEarnings: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 font-mono text-slate-900"
                />
              </label>
              <label className="flex items-center gap-2 pt-2 text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.approved}
                  onChange={(e) => setEditForm({ ...editForm, approved: e.target.checked })}
                />
                <span>Approved for 10% Green Day</span>
              </label>
              <label className="flex items-center gap-2 pt-2 text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.referralEditedOnce}
                  onChange={(e) => setEditForm({ ...editForm, referralEditedOnce: e.target.checked })}
                />
                <span>Referral link locked</span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <BubblyButton variant="white" size="sm" onClick={() => setEditingUser(null)}>
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton variant="primary" size="sm" disabled={acting} onClick={() => void handleSaveEditUser()}>
                <span>{acting ? 'Saving...' : 'Save Changes'}</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Donation and Payment Screenshot Editor Modal */}
      {editingDonation ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/40 backdrop-blur-md p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit donation record"
        >
          <div className="glass-bubble my-6 w-full max-w-lg rounded-[34px] p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold text-violet-700">Donation Editor</p>
                <h2 className="text-lg font-bold text-slate-900">{editingDonation.donorName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingDonation(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-violet-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="text-slate-600">
                Tier
                <select
                  value={editDonForm.tier}
                  onChange={(e) =>
                    setEditDonForm({ ...editDonForm, tier: e.target.value as DonationTierName })
                  }
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 text-slate-900"
                >
                  <option value="Basic">Basic ($50)</option>
                  <option value="Standard">Standard ($100)</option>
                  <option value="Premium">Premium ($500)</option>
                </select>
              </label>
              <label className="text-slate-600">
                Status
                <select
                  value={editDonForm.paymentStatus}
                  onChange={(e) =>
                    setEditDonForm({
                      ...editDonForm,
                      paymentStatus: e.target.value as PaymentStatus,
                    })
                  }
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 text-slate-900"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
            </div>

            {editDonForm.paymentStatus === 'rejected' ? (
              <label className="block mt-3 text-xs text-slate-600">
                Rejection Reason
                <input
                  type="text"
                  value={editDonForm.rejectionReason}
                  onChange={(e) => setEditDonForm({ ...editDonForm, rejectionReason: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-white border border-violet-100 px-3 py-2 text-slate-900"
                />
              </label>
            ) : null}

            <div className="mt-4">
              <p className="text-xs text-slate-600 mb-2">Payment Screenshot</p>
              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-200 bg-white/80 p-4 cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleReplaceScreenshot(e)}
                  className="hidden"
                />
                {editDonForm.screenshotDataUrl ? (
                  <img
                    src={editDonForm.screenshotDataUrl}
                    alt={editDonForm.screenshotName}
                    className="max-h-36 rounded-xl object-contain"
                  />
                ) : (
                  <UploadCloud className="h-6 w-6 text-violet-600" />
                )}
                <span className="mt-2 text-xs text-violet-700 font-medium">
                  Click to replace screenshot
                </span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <BubblyButton variant="white" size="sm" onClick={() => setEditingDonation(null)}>
                <span>Cancel</span>
              </BubblyButton>
              <BubblyButton variant="primary" size="sm" disabled={acting} onClick={() => void handleSaveEditDonation()}>
                <span>{acting ? 'Saving...' : 'Save Donation'}</span>
              </BubblyButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AdminKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-bubble rounded-[28px] p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
        {value}
      </p>
    </div>
  );
}
