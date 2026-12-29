import { clearStorageKeepingBiometrics, disableBiometricPay } from '@/lib/biometrics';
import { useAuthStore } from '@/store/auth.store';
import axios, { AxiosError } from 'axios';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A PIN saved for fingerprint payments is useless once the PIN changes (here
// or on another device) — forget it so the user types the new one.
const forgetSavedPin = () => disableBiometricPay(useAuthStore.getState().user?.id);

// Requests that expire together share one refresh: each refresh token is only
// good once.
let refreshing: Promise<string | null> | null = null;
const refreshOnce = () => {
  refreshing ??= (async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return null;
    const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
    localStorage.setItem('accessToken', data.data.accessToken);
    localStorage.setItem('refreshToken', data.data.refreshToken);
    return data.data.accessToken as string;
  })().finally(() => { refreshing = null; });
  return refreshing;
};

// A purchase, transfer or withdrawal was refused until face verification is done — see FaceCheckPrompt.
export const FACE_REQUIRED_EVENT = 'paycen:face-required';

api.interceptors.response.use(
  (res) => {
    if (/\/auth\/(change-pin\/confirm|reset-pin)$/.test(res.config.url ?? '')) forgetSavedPin();
    return res;
  },
  async (error: AxiosError<{ message?: string }>) => {
    if (error.response?.status === 403 && /^face verification required/i.test(error.response.data?.message ?? '')) {
      window.dispatchEvent(new Event(FACE_REQUIRED_EVENT));
    }
    if (error.response?.status === 403 && /invalid (transaction )?pin/i.test(error.response.data?.message ?? '')) {
      forgetSavedPin();
    }
    const original = error.config as typeof error.config & { _retry?: boolean };
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const accessToken = await refreshOnce();
        if (accessToken) {
          original.headers!.Authorization = `Bearer ${accessToken}`;
          return api(original);
        }
      } catch (refreshError) {
        // Sign out only when the server says the session is over — not because
        // it was unreachable or still waking up.
        if ((refreshError as AxiosError).response?.status === 401) {
          clearStorageKeepingBiometrics();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth ─────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { firstName: string; lastName: string; email: string; phone: string; password: string; referralCode?: string }) =>
    api.post('/auth/register', data),
  verifyOtp: (identifier: string, otp: string) =>
    api.post('/auth/verify-otp', { identifier, otp }),
  resendOtp: (identifier: string) =>
    api.post('/auth/resend-otp', { identifier }),
  login: (identifier: string, password: string) =>
    api.post('/auth/login', { identifier, password }),
  verifyStaffLogin: (identifier: string, code: string) =>
    api.post('/auth/staff-login/verify', { identifier, code }),
  google: (idToken: string) =>
    api.post('/auth/google', { idToken }),
  apple: (idToken: string, fullName?: { givenName?: string | null; familyName?: string | null }) =>
    api.post('/auth/apple', { idToken, fullName }),
  addPhone: (phone: string) =>
    api.post('/auth/add-phone', { phone }),
  setPin: (pin: string, confirmPin: string) =>
    api.post('/auth/set-pin', { pin, confirmPin }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

// ── Wallet ───────────────────────────────────────────────────────────
export const walletApi = {
  get: () => api.get('/wallet'),
  fund: (amount: number, provider: 'paystack' | 'flutterwave' | 'monnify' = 'paystack') =>
    api.post('/wallet/fund', { amount, provider }),
  verifyPayment: (provider: string, reference: string, transactionId?: string) =>
    api.post('/wallet/fund/verify', { provider, reference, transactionId }),
  virtualAccount: () =>
    api.get('/wallet/virtual-account'),
  transfer: (recipient: string, amount: number, pin: string) =>
    api.post('/wallet/transfer', { recipient, amount, pin }),
  verifyRecipient: (recipient: string) =>
    api.post('/wallet/transfer/verify', { recipient }),
  recentRecipients: () =>
    api.get('/wallet/transfer/recent'),
  transactions: (params?: { page?: number; limit?: number; type?: string; status?: string; from?: string; to?: string }) =>
    api.get('/wallet/transactions', { params }),
  transactionByReference: (reference: string) =>
    api.get(`/wallet/transactions/${encodeURIComponent(reference)}`),
};

// ── Services ─────────────────────────────────────────────────────────
export const servicesApi = {
  list: () => api.get('/services'),
  features: () => api.get('/services/features'),
};

// ── Airtime ──────────────────────────────────────────────────────────
export const airtimeApi = {
  networks: () => api.get('/airtime/networks'),
  buy: (network: string, phone: string, amount: number, pin: string) =>
    api.post('/airtime', { network, phone, amount, pin }),
  bulkBuy: (network: string, recipients: { phone: string; amount: number }[], pin: string) =>
    api.post('/airtime/bulk', { network, recipients, pin }),
};

// ── Data ─────────────────────────────────────────────────────────────
export const dataApi = {
  networks: () => api.get('/data/networks'),
  catalogs: (network: string) => api.get(`/data/catalogs/${network}`),
  plans: (network: string, catalog?: string) =>
    api.get(`/data/plans/${network}`, { params: catalog ? { catalog } : undefined }),
  buy: (network: string, catalog: string | undefined, phone: string, planId: string, amount: number, pin: string) =>
    api.post('/data', { network, catalog, phone, planId, amount, pin }),
  bulkBuy: (network: string, catalog: string | undefined, planId: string, phones: string[], pin: string) =>
    api.post('/data/bulk', { network, catalog, planId, phones, pin }),
};

// ── Cable ────────────────────────────────────────────────────────────
export const cableApi = {
  providers: () => api.get('/cable/providers'),
  plans: (provider: string) => api.get(`/cable/plans/${provider}`),
  verify: (provider: string, smartcardNumber: string) =>
    api.post('/cable/verify', { provider, smartcardNumber }),
  subscribe: (provider: string, smartcardNumber: string, planCode: string, amount: number, pin: string) =>
    api.post('/cable', { provider, smartcardNumber, planCode, amount, pin }),
};

// ── Electricity ──────────────────────────────────────────────────────
export const electricityApi = {
  verify: (disco: string, meterNumber: string, meterType: string) =>
    api.post('/electricity/verify', { disco, meterNumber, meterType }),
  pay: (disco: string, meterNumber: string, meterType: string, amount: number, phone: string, pin: string) =>
    api.post('/electricity', { disco, meterNumber, meterType, amount, phone, pin }),
};

// ── Profile & KYC ────────────────────────────────────────────────────
export const profileApi = {
  faceStatus: () => api.get('/auth/face-status'),
  faceVerify: (selfie: string) => api.post('/auth/face-verify', { selfie }),
  getAvatar: () => api.get('/auth/avatar'),
  setAvatar: (image: string) => api.put('/auth/avatar', { image }),
  removeAvatar: () => api.delete('/auth/avatar'),
  update: (data: { firstName: string; lastName: string }) =>
    api.patch('/auth/profile', data),
  submitKyc: (data: { nin?: string; bvn?: string; number?: string; selfie?: string }) =>
    api.post('/auth/kyc', data),
};

// ── Password / PIN ───────────────────────────────────────────────────
export const securityApi = {
  forgotPassword: (identifier: string) =>
    api.post('/auth/forgot-password', { identifier }),
  resetPassword: (identifier: string, otp: string, newPassword: string) =>
    api.post('/auth/reset-password', { identifier, otp, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.patch('/auth/change-password', { currentPassword, newPassword }),
  confirmChangePassword: (otp: string) =>
    api.post('/auth/change-password/confirm', { otp }),
  changePin: (currentPin: string, newPin: string) =>
    api.patch('/auth/change-pin', { currentPin, newPin }),
  confirmChangePin: (otp: string) =>
    api.post('/auth/change-pin/confirm', { otp }),
  verifyPin: (pin: string) => api.post('/auth/verify-pin', { pin }),
  forgotPin: () => api.post('/auth/forgot-pin'),
  deleteAccount: (data: { password?: string; pin?: string }) =>
    api.post('/auth/delete-account', data),
  cancelDeleteAccount: () => api.post('/auth/delete-account/cancel'),
  resetPin: (otp: string, newPin: string) =>
    api.post('/auth/reset-pin', { otp, newPin }),
};

// ── Notifications ─────────────────────────────────────────────────────
export const notificationsApi = {
  list: (params?: { page?: number; limit?: number; unread?: boolean }) =>
    api.get('/notifications', { params }),
  unreadCount: () =>
    api.get('/notifications/unread-count'),
  markRead: (id: string) =>
    api.patch(`/notifications/${id}/read`),
  markAllRead: () =>
    api.patch('/notifications/read-all'),
  popups: () =>
    api.get('/notifications/popups'),
};

// ── Referral ─────────────────────────────────────────────────────────
export const referralApi = {
  stats: () => api.get('/referral/stats'),
  history: (params?: { page?: number; limit?: number }) =>
    api.get('/referral/history', { params }),
  signupBonus: () => api.get('/referral/signup-bonus'),
};

// ── Admin ─────────────────────────────────────────────────────────────
export const adminApi = {
  stats: () =>
    api.get('/admin/stats'),
  users: (params?: { page?: number; limit?: number; search?: string; role?: string; status?: string }) =>
    api.get('/admin/users', { params }),
  user: (id: string) =>
    api.get(`/admin/users/${id}`),
  updateUserStatus: (id: string, status: string) =>
    api.patch(`/admin/users/${id}/status`, { status }),
  updateUserRole: (id: string, role: string) =>
    api.patch(`/admin/users/${id}/role`, { role }),
  userTransactions: (id: string, params?: { page?: number; limit?: number }) =>
    api.get(`/admin/users/${id}/transactions`, { params }),
  notifyUser: (id: string, data: { title: string; body: string }) =>
    api.post(`/admin/users/${id}/notify`, data),
  transactions: (params?: { page?: number; limit?: number; type?: string; status?: string; userId?: string; from?: string; to?: string }) =>
    api.get('/admin/transactions', { params }),
  getTransaction: (id: string) =>
    api.get(`/admin/transactions/${id}`),
  getReferralBonusSettings: () =>
    api.get('/admin/settings/referral-bonus'),
  updateReferralBonusSettings: (data: { basic: number; standard: number; premium: number }) =>
    api.patch('/admin/settings/referral-bonus', data),
  getTierLimitsSettings: () =>
    api.get('/admin/settings/tier-limits'),
  updateTierLimitsSettings: (tier: 1 | 2, data: { dailyLimitNGN: number; weeklyLimitNGN: number }) =>
    api.patch(`/admin/settings/tier-limits/${tier}`, data),
  getSignupBonusSettings: () =>
    api.get('/admin/settings/signup-bonus'),
  updateSignupBonusSettings: (amount: number) =>
    api.patch('/admin/settings/signup-bonus', { amount }),
  getCashbackSettings: () =>
    api.get('/admin/settings/cashback'),
  updateCashbackSettings: (data: { customer: number; agent: number }) =>
    api.patch('/admin/settings/cashback', data),
  getEsimPricingSettings: () =>
    api.get('/admin/settings/esim-pricing'),
  updateEsimPricingSettings: (data: { usdToNgnRate: number; markupPercent: number }) =>
    api.patch('/admin/settings/esim-pricing', data),
  getFeatureFlags: () =>
    api.get('/admin/settings/features'),
  updateFeatureFlags: (data: Partial<Record<
    'exam' | 'reseller' | 'savings' | 'ajo' | 'esim' | 'withdrawal' | 'paystack' | 'flutterwave' | 'monnify' | 'kyc_bvn' | 'kyc_nin' | 'kyc_number',
    'live' | 'coming_soon' | 'hidden'
  >>) =>
    api.patch('/admin/settings/features', data),
  stuckDeposits: () =>
    api.get('/admin/deposits/stuck'),
  reconcileDeposit: (id: string, transactionId?: string) =>
    api.post(`/admin/deposits/${id}/reconcile`, transactionId ? { transactionId } : {}),
  stuckTransactions: () =>
    api.get('/admin/transactions/stuck'),
  forceFailTransaction: (id: string, reason?: string) =>
    api.post(`/admin/transactions/${id}/force-fail`, reason ? { reason } : {}),
  pendingWithdrawals: () =>
    api.get('/admin/withdrawals/pending'),
  reconcileWithdrawal: (id: string) =>
    api.post(`/admin/withdrawals/${id}/reconcile`),
  approveWithdrawal: (id: string) =>
    api.post(`/admin/withdrawals/${id}/approve`),
  rejectWithdrawal: (id: string, reason?: string) =>
    api.post(`/admin/withdrawals/${id}/reject`, { reason }),
  ledger: (params?: { page?: number; limit?: number; userId?: string; search?: string }) =>
    api.get('/admin/ledger', { params }),
  pendingKyc: () =>
    api.get('/admin/kyc/pending'),
  approveKyc: (id: string) =>
    api.post(`/admin/kyc/${id}/approve`),
  rejectKyc: (id: string, reason: string) =>
    api.post(`/admin/kyc/${id}/reject`, { reason }),
  search: (q: string) => api.get('/admin/search', { params: { q } }),
  bonusReport: () => api.get('/admin/bonus-report'),
  emailCampaign: () => api.get('/admin/email-campaign'),
  previewEmail: (draft: Record<string, string>) => api.post('/admin/email-campaign/preview', draft),
  testEmail: (draft: Record<string, string>) => api.post('/admin/email-campaign/test', draft),
  sendEmail: (draft: Record<string, string>, confirmCount: number) => api.post('/admin/email-campaign/send', { ...draft, confirmCount }),
  duplicateIds: () => api.get('/admin/duplicate-ids'),
  moneyCheck: () => api.get('/admin/money-check'),
  setMoneyHeld: (data: Record<'bank' | 'paystack' | 'flutterwave' | 'monnify', number>) =>
    api.put('/admin/money-check/held', data),
  ajoPlans: (params?: { page?: number; limit?: number; status?: string; mode?: string }) =>
    api.get('/admin/ajo', { params }),
  resetUserFace: (id: string) => api.delete(`/admin/users/${id}/face`),
  faceReminderStats: () => api.get('/admin/face-check/stats'),
  sendFaceReminders: (deadline?: string) => api.post('/admin/face-check/remind', { deadline }),
  faceCheckSettings: () => api.get('/admin/settings/face-check'),
  updateFaceCheckSettings: (data: { enabled: boolean; requireAll: boolean }) =>
    api.patch('/admin/settings/face-check', data),
  savingsLocks: (params?: { page?: number; limit?: number; status?: string }) =>
    api.get('/admin/savings', { params }),
  auditLog: (params?: { page?: number; limit?: number; adminId?: string; targetUserId?: string; action?: string }) =>
    api.get('/admin/audit-log', { params }),
  chartData: () =>
    api.get('/admin/stats/charts'),
  aidapayOverview: () =>
    api.get('/admin/aidapay/overview'),
  dojahOverview: () =>
    api.get('/admin/dojah/overview'),
  esimOverview: () =>
    api.get('/admin/esim/overview'),
  dataPlans: () =>
    api.get('/admin/data-plans'),
  setDataPlanPrice: (planId: string, data: { customer: number; agent: number; costSeen: number }) =>
    api.patch(`/admin/data-plans/${encodeURIComponent(planId)}`, data),
  removeDataPlanPrice: (planId: string) =>
    api.delete(`/admin/data-plans/${encodeURIComponent(planId)}`),
  examPlans: () =>
    api.get('/admin/exam-plans'),
  setExamPlanPrice: (planId: string, data: { customer: number; agent: number; costSeen: number }) =>
    api.patch(`/admin/exam-plans/${encodeURIComponent(planId)}`, data),
  removeExamPlanPrice: (planId: string) =>
    api.delete(`/admin/exam-plans/${encodeURIComponent(planId)}`),
  exportTransactionsCsv: (params?: { type?: string; status?: string; userId?: string; from?: string; to?: string }) =>
    api.get('/admin/transactions/export', { params, responseType: 'blob' }),
  exportUsersCsv: (params?: { search?: string; role?: string; status?: string }) =>
    api.get('/admin/users/export', { params, responseType: 'blob' }),
  announcements: (params?: { page?: number; limit?: number }) =>
    api.get('/admin/announcements', { params }),
  sendAnnouncement: (data: { title: string; body: string; displayType: 'notification' | 'popup' }) =>
    api.post('/admin/announcements', data),
};

// ── Exam ─────────────────────────────────────────────────────────────
export const examApi = {
  plans: () => api.get('/exam/plans'),
  buy: (planId: string, quantity: number, pin: string) =>
    api.post('/exam', { planId, quantity, pin }),
};

// ── VTU shared ───────────────────────────────────────────────────────
export const vtuApi = {
  recentNumbers: () => api.get('/vtu/numbers'),
};

// ── Savings ──────────────────────────────────────────────────────────
export const agentApi = {
  earnings: () => api.get('/agent/earnings'),
  markups: () => api.get('/agent/markups'),
  setMarkups: (markups: Record<string, { type: 'percent' | 'fixed'; value: number }>) => api.put('/agent/markups', markups),
  sales: () => api.get('/agent/sales'),
};

export const savingsApi = {
  list: () => api.get('/savings'),
  create: (name: string, amount: number, durationDays: number, pin: string) =>
    api.post('/savings', { name, amount, durationDays, pin }),
  withdraw: (id: string) => api.post(`/savings/${id}/withdraw`),
  topUp: (id: string, amount: number, pin: string) =>
    api.post(`/savings/${id}/topup`, { amount, pin }),
};

export const esimApi = {
  countries: () => api.get('/esim/countries'),
  packages: (country: string) => api.get('/esim/packages', { params: { country } }),
  buy: (packageCode: string, pin: string) => api.post('/esim/buy', { packageCode, pin }),
  my: () => api.get('/esim/my'),
  get: (id: string) => api.get(`/esim/${id}`),
  refresh: (id: string) => api.post(`/esim/${id}/refresh`),
};

export const ajoApi = {
  list: () => api.get('/ajo'),
  get: (id: string) => api.get(`/ajo/${id}`),
  create: (payload: {
    name: string; mode: 'solo' | 'group'; frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
    intervalDays?: number; amount: number; totalSlots?: number; totalCycles?: number;
  }) => api.post('/ajo', payload),
  join: (inviteCode: string) => api.post('/ajo/join', { inviteCode }),
  start: (id: string) => api.post(`/ajo/${id}/start`),
  cancel: (id: string) => api.post(`/ajo/${id}/cancel`),
  forceSettle: (id: string, contributionId: string) => api.post(`/ajo/${id}/contributions/${contributionId}/force`),
};

// ── Bank Withdrawal ──────────────────────────────────────────────────
export const withdrawApi = {
  banks: () => api.get('/withdraw/banks'),
  verifyAccount: (bankCode: string, accountNumber: string) =>
    api.post('/withdraw/verify-account', { bankCode, accountNumber }),
  listAccounts: () => api.get('/withdraw/accounts'),
  addAccount: (bankCode: string, bankName: string, accountNumber: string) =>
    api.post('/withdraw/accounts', { bankCode, bankName, accountNumber }),
  deleteAccount: (id: string) => api.delete(`/withdraw/accounts/${id}`),
  withdraw: (bankAccountId: string, amount: number, pin: string) =>
    api.post('/withdraw', { bankAccountId, amount, pin }),
};

