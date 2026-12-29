import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'deepgenaai@gmail.com';
export const SUPPORT_EMAIL = 'deepgenaai@gmail.com';
export const OFFICIAL_PAYMENT_ADDRESS = 'XKOf91f17db594519ac712080c354dafbbb207a7620';
export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbEVLBbJ3jv38xb1OZ3t';

export const DEFAULT_DONATIONS_RAISED = 7906;
export const DEFAULT_PROGRAM_TARGET = 200000;
export const PROGRAM_TARGET_YEAR = '2030';
export const WITHDRAWAL_MIN_AMOUNT = 10;

export type DayStatus = 'green' | 'red';
export type AccountTier = 'None' | 'Basic' | 'Standard' | 'Premium';
export type DonationTierName = 'Basic' | 'Standard' | 'Premium';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type WithdrawalNetwork = 'TRC20' | 'ERC20';
export type WithdrawalStatus = 'pending' | 'paid' | 'rejected';
export type AppRoute = 'home' | 'about' | 'terms' | 'privacy' | 'join' | 'dashboard' | 'admin' | 'notfound';

export interface DonationTierSpec {
  name: DonationTierName;
  amount: 50 | 100 | 500;
  label: string;
  description: string;
  highlights: string[];
}

export const DONATION_TIERS: DonationTierSpec[] = [
  {
    name: 'Basic',
    amount: 50,
    label: 'Basic Account',
    description: 'Simple starting support helping our powerful AI grow steadily.',
    highlights: [
      'USDT only payment and screenshot proof',
      'Join our daily gift window at 19:00',
      'Share your referral link for $10 credits',
    ],
  },
  {
    name: 'Standard',
    amount: 100,
    label: 'Standard Account',
    description: 'Balanced donation support guiding our journey to $200,000 by 2030.',
    highlights: [
      'USDT only payment and screenshot proof',
      'Join our daily gift window at 19:00',
      'One time custom referral link included',
    ],
  },
  {
    name: 'Premium',
    amount: 500,
    label: 'Premium Account',
    description: 'Strongest support tier empowering the capital our AI needs.',
    highlights: [
      'Priority Admin review and approval',
      'Full daily 19:00 gift and milestone access',
      'Direct support via deepgenaai@gmail.com',
    ],
  },
];

export interface PlatformConfig {
  dayStatus: DayStatus;
  lastActionDate: string;
  totalDonations: number;
  programTarget: number;
  supportersCount: number;
  programClosed: boolean;
  lastActionAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'user' | 'admin';
  approved: boolean;
  tier: AccountTier;
  totalDonated: number;
  giftBalance: number;
  pendingDailyGift: number;
  referralCode: string;
  referralEditedOnce: boolean;
  referredByCode?: string;
  referredByUid?: string;
  referralCount: number;
  referralEarnings: number;
  lastGiftClaimDate?: string;
  lastGreenDayCreditDate?: string;
  termsAcceptedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DonationRecord {
  id: string;
  donorUid: string;
  donorName: string;
  donorEmail: string;
  tier: DonationTierName;
  amount: 50 | 100 | 500;
  paymentStatus: PaymentStatus;
  paymentAddress: string;
  screenshotDataUrl: string;
  screenshotName: string;
  rejectionReason?: string;
  referralCodeUsed?: string;
  createdAt?: Timestamp;
}

export interface WithdrawalRecord {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  usdtAddress: string;
  network: WithdrawalNetwork;
  amount: number;
  status: WithdrawalStatus;
  adminNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationRecord {
  id: string;
  userUid: string;
  title: string;
  message: string;
  kind: 'gift' | 'donation' | 'referral' | 'green_day' | 'withdrawal';
  read: boolean;
  createdAt?: Timestamp;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode: string;
  referredUid: string;
  referredName: string;
  donationId: string;
  donationAmount: number;
  rewardAmount: number;
  status: 'pending' | 'credited';
  createdAt?: Timestamp;
}

export type AdminEventType =
  | 'green'
  | 'red'
  | 'milestone_gift'
  | 'donation_approved'
  | 'donation_rejected'
  | 'profit_edit'
  | 'withdrawal_paid'
  | 'referral_credited';

export interface DayEventRecord {
  id: string;
  type: AdminEventType;
  triggeredByEmail: string;
  affectedUsersCount: number;
  totalCreditedAmount: number;
  dateKey: string;
  note?: string;
  createdAt?: Timestamp;
}

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  dayStatus: 'green',
  lastActionDate: '20261228',
  totalDonations: DEFAULT_DONATIONS_RAISED,
  programTarget: DEFAULT_PROGRAM_TARGET,
  supportersCount: 158,
  programClosed: false,
};

export function tierForTotal(total: number): AccountTier {
  if (total >= 500) return 'Premium';
  if (total >= 100) return 'Standard';
  if (total >= 50) return 'Basic';
  return 'None';
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatWholeCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function buildReferralCode(uid: string): string {
  const cleaned = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
  return `DGA${cleaned || 'MEMBER'}`;
}

export function sanitizeReferralSlug(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
}

export function detectMilestoneHit(prevTotal: number, nextTotal: number): 10000 | 1000 | null {
  if (Math.floor(nextTotal / 10000) > Math.floor(prevTotal / 10000)) return 10000;
  if (Math.floor(nextTotal / 1000) > Math.floor(prevTotal / 1000)) return 1000;
  return null;
}

export function formatDateFriendly(ts?: Timestamp): string {
  if (!ts) return 'Today';
  return ts.toDate().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTimeFriendly(ts?: Timestamp): string {
  if (!ts) return 'Just now';
  return ts.toDate().toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
