export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: { address: string; verified: boolean };
  // A Google sign-up has no phone number yet — see needsPhone below, which
  // gates the dashboard until one's added (apps/web/src/app/add-phone).
  phone: { number?: string; verified: boolean };
  role: 'customer' | 'agent' | 'sub_agent' | 'admin' | 'developer' | 'support' | 'finance';
  status: 'active' | 'suspended' | 'pending_kyc';
  referralCode: string;
  kycSubmittedAt: string | null;
  // Tracked per method — submitting one (e.g. phone, which always goes to
  // manual review) doesn't block trying a different, faster one.
  kycNinSubmitted: boolean;
  kycBvnSubmitted: boolean;
  kycPhoneSubmitted: boolean;
  // 0 unverified, 1 NIN, 2 BVN — gates transaction limits, see profile/kyc.
  kycTier: 0 | 1 | 2;
  needsPhone: boolean;
  // Set while a self-service deletion is pending its 7-day grace period.
  deletion?: { requestedAt: string; scheduledFor: string };
}

export interface Wallet {
  _id: string;
  userId: string;
  balance: number;       // in kobo
  balanceNGN: number;    // in NGN
  currency: string;
  tier: 'basic' | 'standard' | 'premium';
  dailySpendLimit: number;
  totalFunded: number;
  totalSpent: number;
}

export interface Transaction {
  _id: string;
  reference: string;
  type: string;
  direction: 'debit' | 'credit';
  amount: number;        // in kobo
  status: 'pending' | 'success' | 'failed' | 'reversed';
  balanceBefore: number;
  balanceAfter: number;
  meta: Record<string, string | undefined>;
  failureReason?: string;
  createdAt: string;
  processedAt?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

export interface Notification {
  _id: string;
  title: string;
  body: string;
  type: 'transaction' | 'security' | 'promo' | 'system' | 'wallet';
  read: boolean;
  readAt?: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

// ── Admin ─────────────────────────────────────────────────────────────
export interface AdminUserRow {
  _id: string;
  firstName: string;
  lastName: string;
  email: { address: string; verified: boolean };
  phone: { number: string; verified: boolean };
  role: User['role'];
  status: User['status'];
  referralCode: string;
  createdAt: string;
  lastLoginAt?: string;
  // KYC verification tier (0 unverified, 1 NIN, 2 BVN) — distinct from the
  // wallet's own (unrelated) `tier` field just below.
  kycTier: 0 | 1 | 2;
  wallet: { balance: number; tier: string } | null;
}

export interface AdminUserDetail {
  user: AdminUserRow & { twoFactorEnabled: boolean; lastLoginIp?: string; registrationIp?: string; kyc?: { faceVerifiedAt?: string } };
  wallet: Wallet | null;
  recentTx: Transaction[];
}

export interface AdminStats {
  users: { total: number; active: number; suspended: number; pendingKyc: number };
  transactions: {
    allTime: { success: number; failed: number; pending: number; volume: number; margin: number };
    today:  { count: number; volume: number; margin: number };
    week:   { count: number; volume: number; margin: number };
    month:  { count: number; volume: number; margin: number };
  };
  recentUsers: AdminUserRow[];
}

export interface AidapayOverview {
  name: string | null;
  email: string | null;
  phone: string | null;
  balance: number;
  commissionBalance: number;
  lowBalanceThreshold: number;
}

export interface EsimOverview {
  configured: boolean;
  balanceUSD?: number;
  balanceNGNKobo?: number;
  lowBalanceThresholdUSD?: number;
}

export interface DojahOverview {
  balance: number;
  lowBalanceThreshold: number;
}

export interface AdminDataPlanRow {
  planId: string;
  name: string;
  rawAmount: number;
  validity: string;
  customerPrice: number | null;
  agentPrice: number | null;
  // Set when AidaPay's cost moved and the plan was disabled (Naira).
  priceChange: { from: number; to: number } | null;
}

export interface AdminDataPlanGroup {
  network: string;
  catalogKey: string;
  catalogLabel: string;
  plans: AdminDataPlanRow[];
}

export interface AdminExamPlanRow {
  planId: string;
  name: string;
  rawAmount: number;
  customerPrice: number | null;
  agentPrice: number | null;
  // Set when AidaPay's cost moved and the plan was disabled (Naira).
  priceChange: { from: number; to: number } | null;
}

export interface AdminExamPlanGroup {
  providerCode: string;
  providerName: string;
  plans: AdminExamPlanRow[];
}

export interface AdminTransactionRow extends Transaction {
  userId?: { _id: string; firstName: string; lastName: string; phone: { number: string } };
}

// Full record returned by GET /admin/transactions/:id — every field, not
// the trimmed set the list view selects.
export interface AdminTransactionDetail extends Omit<Transaction, 'meta'> {
  meta: Record<string, unknown>;
  userId?: { _id: string; firstName: string; lastName: string; phone?: { number: string }; email?: { address: string }; role: string };
  walletId?: { _id: string; balance: number };
  providerReference?: string;
  providerStatus?: string;
  providerResponse?: unknown;
  retryCount?: number;
}

export interface AdminLedgerEntry {
  _id: string;
  transactionId?: { _id: string; reference: string; type: string; status: string };
  userId?: { _id: string; firstName: string; lastName: string; phone: { number: string } };
  walletId: string;
  entry: 'debit' | 'credit';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

export interface AdminKycRow {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  submittedAt: string;
  verifiedName?: string;
  idType: 'NIN' | 'BVN' | null;
  idLast4: string;
  priorRejectionReason?: string;
}

export interface AdminSavingsLockRow {
  _id: string;
  name: string;
  amount: number;
  status: 'active' | 'withdrawn';
  startDate: string;
  maturityDate: string;
  withdrawnAt?: string;
  userId?: { _id: string; firstName: string; lastName: string; email: { address: string }; phone: { number: string } };
}

export interface AdminAjoMember {
  _id: string;
  name: string;
  phone: string | null;
  position: number | null;
  cycleStatus: 'pending' | 'paid' | 'forced' | null;
  contributedKobo: number;
}

export interface AdminAjoPlan {
  _id: string;
  name: string;
  mode: 'solo' | 'group';
  status: 'forming' | 'active' | 'completed' | 'cancelled';
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
  intervalDays: number | null;
  amountKobo: number;
  totalSlots: number;
  totalCycles: number;
  currentCycle: number;
  nextDueDate: string | null;
  createdAt: string;
  creator: { _id: string; name: string; phone: string | null } | null;
  nextRecipient: string | null;
  contributedKobo: number;
  members: AdminAjoMember[];
}

export interface AdminAuditLogEntry {
  _id: string;
  adminId?: { _id: string; firstName: string; lastName: string; email: { address: string } };
  action: string;
  targetUserId?: { _id: string; firstName: string; lastName: string; email: { address: string } };
  targetTransactionId?: { _id: string; reference: string; type: string };
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  ip?: string;
  createdAt: string;
}

export interface AdminChartData {
  dailyVolume: { date: string; success: number; failed: number; pending: number; volume: number }[];
  providerBreakdown: { provider: string; count: number; volume: number }[];
  dailyActiveUsers: { date: string; count: number }[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export type Network = 'MTN' | 'Airtel' | 'Glo' | '9mobile';
export type CableProvider = 'DSTV' | 'GOTV' | 'STARTIMES';
export type Disco = 'IKEDC' | 'EKEDC' | 'AEDC' | 'KAEDC' | 'JED' | 'PHEDC' | 'KEDCO' | 'BEDC';
