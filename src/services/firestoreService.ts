import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteUser, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountTier,
  ADMIN_EMAIL,
  buildReferralCode,
  DEFAULT_PLATFORM_CONFIG,
  DonationRecord,
  DonationTierSpec,
  DayEventRecord,
  NotificationRecord,
  OFFICIAL_PAYMENT_ADDRESS,
  PlatformConfig,
  ReferralRecord,
  sanitizeReferralSlug,
  tierForTotal,
  todayDateKey,
  UserProfile,
  WITHDRAWAL_MIN_AMOUNT,
  WithdrawalNetwork,
  WithdrawalRecord,
} from '../types';

export async function fetchPlatformConfig(): Promise<PlatformConfig> {
  try {
    const snap = await getDoc(doc(db, 'platform', 'config'));
    if (!snap.exists()) return DEFAULT_PLATFORM_CONFIG;
    const raw = snap.data() as Partial<PlatformConfig>;
    return {
      dayStatus: raw.dayStatus === 'red' ? 'red' : 'green',
      lastActionDate: raw.lastActionDate || DEFAULT_PLATFORM_CONFIG.lastActionDate,
      totalDonations:
        typeof raw.totalDonations === 'number'
          ? raw.totalDonations
          : DEFAULT_PLATFORM_CONFIG.totalDonations,
      programTarget:
        typeof raw.programTarget === 'number' && raw.programTarget > 0
          ? raw.programTarget
          : DEFAULT_PLATFORM_CONFIG.programTarget,
      supportersCount:
        typeof raw.supportersCount === 'number'
          ? raw.supportersCount
          : DEFAULT_PLATFORM_CONFIG.supportersCount,
      programClosed: Boolean(raw.programClosed),
      lastActionAt: raw.lastActionAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'platform/config');
  }
}

const ALLOWED_USER_KEYS = new Set([
  'uid', 'displayName', 'email', 'photoURL', 'role', 'approved', 'tier',
  'totalDonated', 'giftBalance', 'pendingDailyGift',
  'referralCode', 'referralEditedOnce', 'referredByCode', 'referredByUid',
  'referralCount', 'referralEarnings',
  'lastGiftClaimDate', 'lastGreenDayCreditDate', 'termsAcceptedAt',
  'createdAt', 'updatedAt',
]);

const REQUIRED_USER_KEYS = [
  'uid', 'displayName', 'email', 'role', 'approved', 'tier',
  'totalDonated', 'giftBalance', 'pendingDailyGift',
  'referralCode', 'referralEditedOnce', 'referralCount',
  'referralEarnings', 'createdAt', 'updatedAt',
];

function isTimestampLike(val: unknown): boolean {
  return Boolean(val && typeof val === 'object' && typeof (val as { toDate?: unknown }).toDate === 'function');
}

function isLegacyUserShape(raw: Record<string, unknown>): boolean {
  for (const key of REQUIRED_USER_KEYS) {
    if (!(key in raw) || raw[key] === undefined || raw[key] === null) {
      return true;
    }
  }
  if (!isTimestampLike(raw.createdAt) || !isTimestampLike(raw.updatedAt)) {
    return true;
  }
  if ('termsAcceptedAt' in raw && !isTimestampLike(raw.termsAcceptedAt)) {
    return true;
  }
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_USER_KEYS.has(key)) {
      return true;
    }
  }
  return false;
}

export async function ensureUserProfile(
  authUser: User,
  pendingRefCode: string | null,
  recordTermsNow = false
): Promise<UserProfile> {
  const userRef = doc(db, 'users', authUser.uid);
  const isAdminAccount =
    Boolean(authUser.emailVerified) && authUser.email === ADMIN_EMAIL;

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${authUser.uid}`);
  }

  if (existingSnap.exists()) {
    const rawData = existingSnap.data() as Record<string, unknown>;
    const data = rawData as Partial<UserProfile>;
    const safeDisplayName =
      (data.displayName || authUser.displayName || authUser.email?.split('@')[0] || 'Member')
        .trim()
        .slice(0, 100) || 'Member';
    const safeEmail = (data.email || authUser.email || '').trim().slice(0, 150);
    const safeReferralCode = sanitizeReferralSlug(
      data.referralCode || buildReferralCode(authUser.uid)
    ) || buildReferralCode(authUser.uid);
    const safeRole: UserProfile['role'] =
      isAdminAccount ? 'admin' : data.role === 'admin' ? 'admin' : 'user';
    const safeTier =
      data.tier === 'Basic' || data.tier === 'Standard' || data.tier === 'Premium'
        ? data.tier
        : 'None';

    const needsTermsUpdate = recordTermsNow && !data.termsAcceptedAt;
    const needsMigration = isLegacyUserShape(rawData);

    if (needsTermsUpdate || (isAdminAccount && needsMigration)) {
      try {
        if (!needsMigration) {
          await updateDoc(userRef, {
            termsAcceptedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (isAdminAccount) {
          const cleanPayload: Record<string, unknown> = {
            uid: authUser.uid,
            displayName: safeDisplayName,
            email: safeEmail,
            role: safeRole,
            approved: Boolean(data.approved),
            tier: safeTier,
            totalDonated: typeof data.totalDonated === 'number' && data.totalDonated >= 0 ? data.totalDonated : 0,
            giftBalance: typeof data.giftBalance === 'number' && data.giftBalance >= 0 ? data.giftBalance : 0,
            pendingDailyGift: typeof data.pendingDailyGift === 'number' && data.pendingDailyGift >= 0 ? data.pendingDailyGift : 0,
            referralCode: safeReferralCode,
            referralEditedOnce: Boolean(data.referralEditedOnce),
            referralCount: typeof data.referralCount === 'number' && data.referralCount >= 0 ? data.referralCount : 0,
            referralEarnings: typeof data.referralEarnings === 'number' && data.referralEarnings >= 0 ? data.referralEarnings : 0,
            termsAcceptedAt: isTimestampLike(data.termsAcceptedAt) ? data.termsAcceptedAt : serverTimestamp(),
            createdAt: isTimestampLike(data.createdAt) ? data.createdAt : serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (typeof data.photoURL === 'string' && data.photoURL.length > 0) {
            cleanPayload.photoURL = data.photoURL.slice(0, 500);
          } else if (authUser.photoURL) {
            cleanPayload.photoURL = authUser.photoURL.slice(0, 500);
          }
          if (typeof data.referredByCode === 'string') {
            cleanPayload.referredByCode = data.referredByCode.slice(0, 32);
          }
          if (typeof data.referredByUid === 'string') {
            cleanPayload.referredByUid = data.referredByUid.slice(0, 128);
          }
          if (typeof data.lastGiftClaimDate === 'string') {
            cleanPayload.lastGiftClaimDate = data.lastGiftClaimDate.slice(0, 20);
          }
          if (typeof data.lastGreenDayCreditDate === 'string') {
            cleanPayload.lastGreenDayCreditDate = data.lastGreenDayCreditDate.slice(0, 20);
          }
          await setDoc(userRef, cleanPayload);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}`);
      }
    }

    return {
      uid: data.uid || authUser.uid,
      displayName: safeDisplayName,
      email: safeEmail,
      photoURL: data.photoURL || authUser.photoURL || undefined,
      role: safeRole,
      approved: Boolean(data.approved),
      tier: safeTier,
      totalDonated: typeof data.totalDonated === 'number' ? data.totalDonated : 0,
      giftBalance: typeof data.giftBalance === 'number' ? data.giftBalance : 0,
      pendingDailyGift: typeof data.pendingDailyGift === 'number' ? data.pendingDailyGift : 0,
      referralCode: safeReferralCode,
      referralEditedOnce: Boolean(data.referralEditedOnce),
      referredByCode: data.referredByCode,
      referredByUid: data.referredByUid,
      referralCount: typeof data.referralCount === 'number' ? data.referralCount : 0,
      referralEarnings: typeof data.referralEarnings === 'number' ? data.referralEarnings : 0,
      lastGiftClaimDate: data.lastGiftClaimDate,
      lastGreenDayCreditDate: data.lastGreenDayCreditDate,
      termsAcceptedAt: data.termsAcceptedAt,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  }

  // Creating a brand new user profile
  let referralCode = buildReferralCode(authUser.uid);
  let shouldWriteRefDir = true;
  try {
    const existingDirSnap = await getDoc(doc(db, 'referralDirectory', referralCode));
    if (existingDirSnap.exists()) {
      const dirOwner = (existingDirSnap.data() as { ownerUid?: string }).ownerUid;
      if (dirOwner === authUser.uid) {
        // Directory entry already belongs to this user; do not trigger denied update
        shouldWriteRefDir = false;
      } else {
        const suffix = Math.random().toString(36).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4) || 'X9';
        referralCode = `${referralCode.slice(0, 27)}${suffix}`;
      }
    }
  } catch {
    shouldWriteRefDir = true;
  }

  let referredByCode: string | undefined;
  let referredByUid: string | undefined;

  if (pendingRefCode && pendingRefCode !== referralCode) {
    const normalized = sanitizeReferralSlug(pendingRefCode);
    if (normalized.length >= 3 && normalized.length <= 32) {
      try {
        const refDirSnap = await getDoc(doc(db, 'referralDirectory', normalized));
        if (refDirSnap.exists()) {
          const dirData = refDirSnap.data() as { ownerUid: string; referralCode: string };
          if (dirData.ownerUid !== authUser.uid) {
            referredByCode = dirData.referralCode;
            referredByUid = dirData.ownerUid;
          }
        }
      } catch {
        // ignore invalid referral lookup
      }
    }
  }

  const safeNewName =
    (authUser.displayName || authUser.email?.split('@')[0] || 'Member')
      .trim()
      .slice(0, 100) || 'Member';

  const newProfilePayload: Record<string, unknown> = {
    uid: authUser.uid,
    displayName: safeNewName,
    email: (authUser.email || '').trim().slice(0, 150),
    role: isAdminAccount ? 'admin' : 'user',
    approved: false,
    tier: 'None',
    totalDonated: 0,
    giftBalance: 0,
    pendingDailyGift: 0,
    referralCode,
    referralEditedOnce: false,
    referralCount: 0,
    referralEarnings: 0,
    termsAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (authUser.photoURL) {
    newProfilePayload.photoURL = authUser.photoURL.slice(0, 500);
  }
  if (referredByCode && referredByUid) {
    newProfilePayload.referredByCode = referredByCode;
    newProfilePayload.referredByUid = referredByUid;
  }

  const batch = writeBatch(db);
  batch.set(userRef, newProfilePayload);
  if (shouldWriteRefDir) {
    batch.set(doc(db, 'referralDirectory', referralCode), {
      ownerUid: authUser.uid,
      referralCode,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${authUser.uid}`);
  }

  try {
    const freshSnap = await getDoc(userRef);
    return freshSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${authUser.uid}`);
  }
}

export async function submitDonationWithScreenshot(
  profile: UserProfile,
  tierSpec: DonationTierSpec,
  screenshotDataUrl: string,
  screenshotName: string
): Promise<void> {
  const donationRef = doc(collection(db, 'donations'));
  const batch = writeBatch(db);

  const donationPayload: Record<string, unknown> = {
    donorUid: profile.uid,
    donorName: profile.displayName.slice(0, 100),
    donorEmail: profile.email.slice(0, 150),
    tier: tierSpec.name,
    amount: tierSpec.amount,
    paymentStatus: 'pending',
    paymentAddress: OFFICIAL_PAYMENT_ADDRESS,
    screenshotDataUrl,
    screenshotName: screenshotName.slice(0, 120),
    createdAt: serverTimestamp(),
  };

  if (profile.referredByCode) {
    donationPayload.referralCodeUsed = profile.referredByCode;
  }

  batch.set(donationRef, donationPayload);

  if (profile.referredByUid && profile.referredByCode && profile.referredByUid !== profile.uid) {
    const referralRef = doc(collection(db, 'referrals'));
    batch.set(referralRef, {
      referrerUid: profile.referredByUid,
      referrerCode: profile.referredByCode,
      referredUid: profile.uid,
      referredName: profile.displayName.slice(0, 100),
      donationId: donationRef.id,
      donationAmount: tierSpec.amount,
      rewardAmount: 10,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'donations');
  }
}

export async function claimDailyGift(profile: UserProfile): Promise<void> {
  if (profile.pendingDailyGift <= 0) return;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      giftBalance: Math.round((profile.giftBalance + profile.pendingDailyGift) * 100) / 100,
      pendingDailyGift: 0,
      lastGiftClaimDate: todayDateKey(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function submitWithdrawalRequest(
  profile: UserProfile,
  usdtAddress: string,
  network: WithdrawalNetwork,
  amount: number
): Promise<void> {
  const cleanAddr = usdtAddress.trim();
  const cleanAmount = Math.round(amount * 100) / 100;
  if (cleanAddr.length < 16) {
    throw new Error('Please enter a valid USDT wallet address.');
  }
  if (cleanAmount < WITHDRAWAL_MIN_AMOUNT) {
    throw new Error(`Minimum withdrawal threshold is $${WITHDRAWAL_MIN_AMOUNT} USDT.`);
  }
  if (cleanAmount > profile.giftBalance) {
    throw new Error('Withdrawal amount exceeds your available USDT gift balance.');
  }

  const withdrawalRef = doc(collection(db, 'withdrawals'));
  const batch = writeBatch(db);
  batch.set(withdrawalRef, {
    userUid: profile.uid,
    userName: profile.displayName.slice(0, 100),
    userEmail: profile.email.slice(0, 150),
    usdtAddress: cleanAddr.slice(0, 120),
    network,
    amount: cleanAmount,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', profile.uid), {
    giftBalance: Math.round((profile.giftBalance - cleanAmount) * 100) / 100,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'withdrawals');
  }
}

export async function customizeReferralCodeOnce(
  profile: UserProfile,
  rawSlug: string
): Promise<string> {
  if (profile.referralEditedOnce) {
    throw new Error('You can only change your referral link once. Your current link is permanent.');
  }
  const slug = sanitizeReferralSlug(rawSlug);
  if (slug.length < 3) {
    throw new Error('Referral slug must be at least 3 letters, numbers, or underscores.');
  }
  if (slug === profile.referralCode) {
    throw new Error('Please choose a different referral slug than your current one.');
  }

  const targetDirRef = doc(db, 'referralDirectory', slug);
  try {
    const existingDir = await getDoc(targetDirRef);
    if (existingDir.exists()) {
      throw new Error('That custom referral link is already taken. Please try another.');
    }

    const batch = writeBatch(db);
    batch.set(targetDirRef, {
      ownerUid: profile.uid,
      referralCode: slug,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', profile.uid), {
      referralCode: slug,
      referralEditedOnce: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return slug;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already taken') || error.message.includes('at least 3'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function deleteOwnAccount(profile: UserProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'referralDirectory', profile.referralCode));
  } catch {
    // ignore missing dir doc
  }
  try {
    await deleteDoc(doc(db, 'users', profile.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${profile.uid}`);
  }
  if (auth.currentUser) {
    try {
      await deleteUser(auth.currentUser);
    } catch {
      // session ended by caller
    }
  }
}

export async function fetchUserDonations(uid: string): Promise<DonationRecord[]> {
  try {
    const q = query(collection(db, 'donations'), where('donorUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DonationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'donations');
  }
}

export async function fetchUserReferrals(uid: string): Promise<ReferralRecord[]> {
  try {
    const q = query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }
}

export async function fetchUserWithdrawals(uid: string): Promise<WithdrawalRecord[]> {
  try {
    const q = query(collection(db, 'withdrawals'), where('userUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'withdrawals');
  }
}

export async function fetchUserNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

// --- Admin Operations ---

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Partial<UserProfile>;
        return {
          uid: data.uid || d.id,
          displayName: data.displayName || 'Member',
          email: data.email || '',
          photoURL: data.photoURL,
          role: (data.role === 'admin' ? 'admin' : 'user') as UserProfile['role'],
          approved: Boolean(data.approved),
          tier: data.tier || 'None',
          totalDonated: data.totalDonated || 0,
          giftBalance: data.giftBalance || 0,
          pendingDailyGift: data.pendingDailyGift || 0,
          referralCode: data.referralCode || buildReferralCode(d.id),
          referralEditedOnce: Boolean(data.referralEditedOnce),
          referredByCode: data.referredByCode,
          referredByUid: data.referredByUid,
          referralCount: data.referralCount || 0,
          referralEarnings: data.referralEarnings || 0,
          lastGiftClaimDate: data.lastGiftClaimDate,
          lastGreenDayCreditDate: data.lastGreenDayCreditDate,
          termsAcceptedAt: data.termsAcceptedAt,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => b.totalDonated - a.totalDonated);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllDonationsAdmin(): Promise<DonationRecord[]> {
  try {
    const q = query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DonationRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'donations');
  }
}

export async function fetchAllWithdrawalsAdmin(): Promise<WithdrawalRecord[]> {
  try {
    const q = query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'withdrawals');
  }
}

export async function fetchAllReferralsAdmin(): Promise<ReferralRecord[]> {
  try {
    const q = query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }
}

export async function fetchDayEventsAdmin(): Promise<DayEventRecord[]> {
  try {
    const q = query(collection(db, 'dayEvents'), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DayEventRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dayEvents');
  }
}

export async function approveDonationAdmin(
  adminEmail: string,
  donation: DonationRecord,
  donorUser: UserProfile | undefined,
  currentConfig: PlatformConfig,
  pendingReferral: ReferralRecord | undefined
): Promise<{ nextTotalDonations: number }> {
  const nextUserTotal = (donorUser?.totalDonated || 0) + donation.amount;
  const nextTier = tierForTotal(nextUserTotal);
  const nextPlatformTotal = (currentConfig.totalDonations || 0) + donation.amount;
  const closed = nextPlatformTotal >= (currentConfig.programTarget || 200000);

  const batch = writeBatch(db);
  batch.update(doc(db, 'donations', donation.id), { paymentStatus: 'approved' });

  if (donorUser) {
    batch.update(doc(db, 'users', donation.donorUid), {
      approved: true,
      totalDonated: nextUserTotal,
      tier: nextTier,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'platform', 'config'), {
    dayStatus: currentConfig.dayStatus,
    lastActionDate: todayDateKey(),
    totalDonations: nextPlatformTotal,
    programTarget: currentConfig.programTarget || 200000,
    supportersCount: (currentConfig.supportersCount || 158) + 1,
    programClosed: closed,
    lastActionAt: serverTimestamp(),
  });

  batch.set(doc(collection(db, 'notifications')), {
    userUid: donation.donorUid,
    title: 'Donation Approved',
    message: `Your ${donation.tier} ($${donation.amount} USDT) donation has been approved.`,
    kind: 'donation',
    read: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'donation_approved',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 1,
    totalCreditedAmount: donation.amount,
    dateKey: todayDateKey(),
    note: `Approved ${donation.donorName} ${donation.tier} $${donation.amount} USDT`,
    createdAt: serverTimestamp(),
  });

  if (pendingReferral && pendingReferral.status === 'pending') {
    batch.update(doc(db, 'referrals', pendingReferral.id), { status: 'credited' });
    batch.update(doc(db, 'users', pendingReferral.referrerUid), {
      giftBalance: increment(10),
      referralEarnings: increment(10),
      referralCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      userUid: pendingReferral.referrerUid,
      title: 'Referral Earned $10',
      message: `${pendingReferral.referredName} completed an approved donation. $10 USDT credited.`,
      kind: 'referral',
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { nextTotalDonations: nextPlatformTotal };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `donations/${donation.id}`);
  }
}

export async function rejectDonationAdmin(
  adminEmail: string,
  donation: DonationRecord,
  reason: string
): Promise<void> {
  const safeReason = (reason.trim() || 'Screenshot could not be verified. Please contact support.').slice(0, 260);
  const batch = writeBatch(db);
  batch.update(doc(db, 'donations', donation.id), {
    paymentStatus: 'rejected',
    rejectionReason: safeReason,
  });
  batch.set(doc(collection(db, 'notifications')), {
    userUid: donation.donorUid,
    title: 'Donation Rejected',
    message: safeReason,
    kind: 'donation',
    read: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'donation_rejected',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 1,
    totalCreditedAmount: 0,
    dateKey: todayDateKey(),
    note: `Rejected ${donation.donorName}: ${safeReason.slice(0, 120)}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `donations/${donation.id}`);
  }
}

export async function markWithdrawalPaidAdmin(
  adminEmail: string,
  withdrawal: WithdrawalRecord
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'withdrawals', withdrawal.id), {
    status: 'paid',
    adminNote: 'Paid in USDT',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'notifications')), {
    userUid: withdrawal.userUid,
    title: 'Withdrawal Paid',
    message: `Your withdrawal of $${withdrawal.amount.toFixed(2)} USDT has been marked paid.`,
    kind: 'withdrawal',
    read: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'withdrawal_paid',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 1,
    totalCreditedAmount: withdrawal.amount,
    dateKey: todayDateKey(),
    note: `Paid withdrawal $${withdrawal.amount.toFixed(2)} USDT to ${withdrawal.userName}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
  }
}

export async function rejectWithdrawalAdmin(
  adminEmail: string,
  withdrawal: WithdrawalRecord,
  note: string
): Promise<void> {
  const safeNote = (note.trim() || 'Refunded to your USDT gift balance.').slice(0, 220);
  const batch = writeBatch(db);
  batch.update(doc(db, 'withdrawals', withdrawal.id), {
    status: 'rejected',
    adminNote: safeNote,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', withdrawal.userUid), {
    giftBalance: increment(withdrawal.amount),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'notifications')), {
    userUid: withdrawal.userUid,
    title: 'Withdrawal Refunded',
    message: `$${withdrawal.amount.toFixed(2)} USDT returned. ${safeNote}`,
    kind: 'withdrawal',
    read: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'withdrawal_paid',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 1,
    totalCreditedAmount: 0,
    dateKey: todayDateKey(),
    note: `Rejected and refunded withdrawal for ${withdrawal.userName}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
  }
}

export async function triggerGreenDay(
  adminEmail: string,
  users: UserProfile[],
  currentConfig: PlatformConfig
): Promise<{ affectedCount: number; totalCredited: number }> {
  const dateKey = todayDateKey();
  const batch = writeBatch(db);
  let totalCredited = 0;
  let affectedCount = 0;

  for (const u of users) {
    if (u.approved && u.totalDonated > 0) {
      const credit = Math.round(u.totalDonated * 0.1 * 100) / 100;
      totalCredited += credit;
      affectedCount += 1;
      batch.update(doc(db, 'users', u.uid), {
        pendingDailyGift: Math.round((u.pendingDailyGift + credit) * 100) / 100,
        lastGreenDayCreditDate: dateKey,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'notifications')), {
        userUid: u.uid,
        title: 'Green Day Gift Ready',
        message: `You received $${credit.toFixed(2)} USDT. Collect at 19:00 before 19:30.`,
        kind: 'green_day',
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'platform', 'config'), {
    dayStatus: 'green',
    lastActionDate: dateKey,
    totalDonations: currentConfig.totalDonations,
    programTarget: currentConfig.programTarget || 200000,
    supportersCount: currentConfig.supportersCount || users.length,
    programClosed: Boolean(currentConfig.programClosed),
    lastActionAt: serverTimestamp(),
  });

  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'green',
    triggeredByEmail: adminEmail,
    affectedUsersCount: affectedCount,
    totalCreditedAmount: Math.round(totalCredited * 100) / 100,
    dateKey,
    note: 'Green Day 10% credit sent to approved donors',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { affectedCount, totalCredited: Math.round(totalCredited * 100) / 100 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform/config');
  }
}

export async function triggerRedDay(
  adminEmail: string,
  users: UserProfile[],
  currentConfig: PlatformConfig
): Promise<void> {
  const dateKey = todayDateKey();
  const batch = writeBatch(db);
  batch.set(doc(db, 'platform', 'config'), {
    dayStatus: 'red',
    lastActionDate: dateKey,
    totalDonations: currentConfig.totalDonations,
    programTarget: currentConfig.programTarget || 200000,
    supportersCount: currentConfig.supportersCount || users.length,
    programClosed: Boolean(currentConfig.programClosed),
    lastActionAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'red',
    triggeredByEmail: adminEmail,
    affectedUsersCount: users.length,
    totalCreditedAmount: 0,
    dateKey,
    note: 'Red Day activated with no 10% distribution',
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform/config');
  }
}

export async function updateProfitTrackerAdmin(
  adminEmail: string,
  nextRaised: number,
  nextTarget: number,
  currentConfig: PlatformConfig
): Promise<void> {
  const safeRaised = Math.max(0, Math.round(nextRaised * 100) / 100);
  const safeTarget = Math.max(1000, Math.round(nextTarget * 100) / 100);
  const batch = writeBatch(db);
  batch.set(doc(db, 'platform', 'config'), {
    dayStatus: currentConfig.dayStatus,
    lastActionDate: todayDateKey(),
    totalDonations: safeRaised,
    programTarget: safeTarget,
    supportersCount: currentConfig.supportersCount || 158,
    programClosed: safeRaised >= safeTarget,
    lastActionAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'profit_edit',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 0,
    totalCreditedAmount: safeRaised,
    dateKey: todayDateKey(),
    note: `Donations Balance edited to $${safeRaised} of $${safeTarget}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'platform/config');
  }
}

export async function sendThankYouGiftToAllAdmin(
  adminEmail: string,
  users: UserProfile[],
  giftPerUser: number,
  milestoneLabel: string
): Promise<void> {
  const safeGift = Math.max(0, Math.round(giftPerUser * 100) / 100);
  if (safeGift <= 0 || users.length === 0) return;

  const batch = writeBatch(db);
  for (const u of users) {
    batch.update(doc(db, 'users', u.uid), {
      pendingDailyGift: Math.round((u.pendingDailyGift + safeGift) * 100) / 100,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'notifications')), {
      userUid: u.uid,
      title: 'Milestone Gift Ready',
      message: `${milestoneLabel}: $${safeGift.toFixed(2)} USDT waiting for 19:00 collection.`,
      kind: 'gift',
      read: false,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'milestone_gift',
    triggeredByEmail: adminEmail,
    affectedUsersCount: users.length,
    totalCreditedAmount: Math.round(safeGift * users.length * 100) / 100,
    dateKey: todayDateKey(),
    note: milestoneLabel.slice(0, 180),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dayEvents');
  }
}

export async function updateUserAccountAdmin(
  userId: string,
  updates: {
    displayName: string;
    tier: AccountTier;
    approved: boolean;
    totalDonated: number;
    giftBalance: number;
    pendingDailyGift: number;
    referralCode: string;
    referralEditedOnce: boolean;
    referralCount: number;
    referralEarnings: number;
  }
): Promise<void> {
  const cleanCode = sanitizeReferralSlug(updates.referralCode);
  if (cleanCode.length < 3) {
    throw new Error('Referral code must be at least 3 valid characters.');
  }
  try {
    await updateDoc(doc(db, 'users', userId), {
      displayName: updates.displayName.trim().slice(0, 100) || 'Member',
      tier: updates.tier,
      approved: updates.approved,
      totalDonated: Math.max(0, Number(updates.totalDonated) || 0),
      giftBalance: Math.max(0, Number(updates.giftBalance) || 0),
      pendingDailyGift: Math.max(0, Number(updates.pendingDailyGift) || 0),
      referralCode: cleanCode,
      referralEditedOnce: updates.referralEditedOnce,
      referralCount: Math.max(0, Math.floor(Number(updates.referralCount) || 0)),
      referralEarnings: Math.max(0, Number(updates.referralEarnings) || 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function approveReferralPayout(
  adminEmail: string,
  referral: ReferralRecord
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'referrals', referral.id), { status: 'credited' });
  batch.update(doc(db, 'users', referral.referrerUid), {
    giftBalance: increment(10),
    referralEarnings: increment(10),
    referralCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'notifications')), {
    userUid: referral.referrerUid,
    title: 'Referral Earned $10',
    message: `Your referral bonus of $10 USDT for ${referral.referredName} is credited.`,
    kind: 'referral',
    read: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'dayEvents')), {
    type: 'referral_credited',
    triggeredByEmail: adminEmail,
    affectedUsersCount: 1,
    totalCreditedAmount: 10,
    dateKey: todayDateKey(),
    note: `Credited $10 referral reward to ${referral.referrerCode}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `referrals/${referral.id}`);
  }
}

export async function updateDonationAdmin(
  donationId: string,
  updates: {
    tier: 'Basic' | 'Standard' | 'Premium';
    amount: 50 | 100 | 500;
    paymentStatus: 'pending' | 'approved' | 'rejected';
    screenshotDataUrl: string;
    screenshotName: string;
    rejectionReason?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    tier: updates.tier,
    amount: updates.amount,
    paymentStatus: updates.paymentStatus,
    screenshotDataUrl: updates.screenshotDataUrl,
    screenshotName: updates.screenshotName.slice(0, 120),
  };
  if (updates.rejectionReason) {
    payload.rejectionReason = updates.rejectionReason.slice(0, 260);
  }
  try {
    await updateDoc(doc(db, 'donations', donationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `donations/${donationId}`);
  }
}

export async function ensureDefaultConfig(): Promise<void> {
  try {
    const snap = await getDoc(doc(db, 'platform', 'config'));
    if (!snap.exists()) {
      await setDoc(doc(db, 'platform', 'config'), {
        ...DEFAULT_PLATFORM_CONFIG,
        lastActionAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform/config');
  }
}
