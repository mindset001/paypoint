const router = require('express').Router();
const { authenticate, authorize } = require('../../middlewares/auth.middleware');
const ctrl = require('./admin.controller');

// Three levels, each including the one below. Anything not listed in SUPPORT
// or FINANCE below is admin-only, so a new route is locked down by default.
const isAdmin = [authenticate, authorize('admin', 'developer')];
const isFinance = [authenticate, authorize('admin', 'developer', 'finance')];
const isStaff = [authenticate, authorize('admin', 'developer', 'finance', 'support')];

router.get('/stats',                       ...isFinance, ctrl.getStats);
router.get('/stats/charts',                ...isFinance, ctrl.getChartData);
router.get('/aidapay/overview',            ...isFinance, ctrl.getAidapayOverview);
router.get('/dojah/overview',              ...isFinance, ctrl.getDojahOverview);
router.get('/esim/overview',               ...isFinance, ctrl.getEsimOverview);
router.get('/settings/esim-pricing',       ...isAdmin, ctrl.getEsimPricingSettings);
router.patch('/settings/esim-pricing',     ...isAdmin, ctrl.updateEsimPricingSettings);
router.get('/data-plans',                  ...isAdmin, ctrl.getDataPlansAdmin);
router.patch('/data-plans/:planId',        ...isAdmin, ctrl.setDataPlanPrice);
router.delete('/data-plans/:planId',       ...isAdmin, ctrl.removeDataPlanPrice);
router.get('/exam-plans',                  ...isAdmin, ctrl.getExamPlansAdmin);
router.patch('/exam-plans/:planId',        ...isAdmin, ctrl.setExamPlanPrice);
router.delete('/exam-plans/:planId',       ...isAdmin, ctrl.removeExamPlanPrice);
router.get('/search',                      ...isStaff, ctrl.search);
router.get('/users/export',                ...isAdmin, ctrl.exportUsersCsv); // before /users/:id — "export" would otherwise match as an id
router.get('/users',                       ...isStaff, ctrl.getUsers);
router.get('/users/:id',                   ...isStaff, ctrl.getUserById);
router.patch('/users/:id/status',          ...isStaff, ctrl.updateUserStatus);
router.patch('/users/:id/role',            ...isAdmin, ctrl.updateUserRole);
router.delete('/users/:id/face',             ...isStaff, ctrl.resetUserFace);
router.get('/users/:id/transactions',      ...isStaff, ctrl.getUserTransactions);
router.post('/users/:id/notify',           ...isStaff, ctrl.notifyUser);
router.get('/transactions/export',         ...isFinance, ctrl.exportTransactionsCsv);
router.get('/transactions/stuck',          ...isFinance, ctrl.getStuckTransactions); // before /transactions/:id — "stuck" would otherwise match as an id
router.get('/transactions/:id',            ...isStaff, ctrl.getTransactionDetail);
router.get('/transactions',                ...isStaff, ctrl.getTransactions);
router.get('/settings/referral-bonus',     ...isAdmin, ctrl.getReferralBonusSettings);
router.patch('/settings/referral-bonus',   ...isAdmin, ctrl.updateReferralBonusSettings);
router.get('/settings/tier-limits',        ...isAdmin, ctrl.getTierLimitsSettings);
router.patch('/settings/tier-limits/:tier',...isAdmin, ctrl.updateTierLimitsSettings);
router.get('/settings/signup-bonus',       ...isAdmin, ctrl.getSignupBonusSettings);
router.patch('/settings/signup-bonus',     ...isAdmin, ctrl.updateSignupBonusSettings);
router.get('/settings/cashback',           ...isAdmin, ctrl.getCashbackSettings);
router.patch('/settings/cashback',         ...isAdmin, ctrl.updateCashbackSettings);
router.get('/settings/face-check',          ...isAdmin, ctrl.getFaceCheckSettings);
router.patch('/settings/face-check',        ...isAdmin, ctrl.updateFaceCheckSettings);
router.get('/face-check/stats',            ...isAdmin, ctrl.getFaceReminderStats);
router.post('/face-check/remind',          ...isAdmin, ctrl.sendFaceReminders);
router.get('/settings/features',           ...isAdmin, ctrl.getFeatureFlags);
router.patch('/settings/features',         ...isAdmin, ctrl.updateFeatureFlags);

router.get('/deposits/stuck',              ...isFinance, ctrl.getStuckDeposits);
router.post('/deposits/:id/reconcile',     ...isFinance, ctrl.reconcileDeposit);
router.post('/transactions/:id/force-fail',...isFinance, ctrl.forceFailTransaction);
router.get('/withdrawals/pending',         ...isFinance, ctrl.getPendingWithdrawals);
router.post('/withdrawals/:id/reconcile',  ...isFinance, ctrl.reconcileWithdrawal);
router.post('/withdrawals/:id/approve',    ...isFinance, ctrl.approveWithdrawal);
router.post('/withdrawals/:id/reject',     ...isFinance, ctrl.rejectWithdrawal);
router.get('/ledger',                      ...isFinance, ctrl.getLedger);

router.get('/kyc/pending',                 ...isStaff, ctrl.getPendingKyc);
router.post('/kyc/:id/approve',            ...isStaff, ctrl.approveKyc);
router.post('/kyc/:id/reject',             ...isStaff, ctrl.rejectKyc);

router.get('/bonus-report',                ...isStaff, ctrl.getBonusReport);
router.get('/email-campaign',               ...isAdmin, ctrl.getEmailCampaign);
router.post('/email-campaign/preview',      ...isAdmin, ctrl.previewEmailCampaign);
router.post('/email-campaign/test',         ...isAdmin, ctrl.testEmailCampaign);
router.post('/email-campaign/send',         ...isAdmin, ctrl.sendEmailCampaign);
router.get('/duplicate-ids',               ...isStaff, ctrl.getDuplicateIds);
router.get('/money-check',                 ...isFinance, ctrl.getMoneyCheck);
router.put('/money-check/held',            ...isFinance, ctrl.setMoneyHeld);
router.get('/ajo',                         ...isStaff, ctrl.getAjoPlans);
router.get('/savings',                     ...isFinance, ctrl.getSavingsLocks);
router.get('/audit-log',                   ...isAdmin, ctrl.getAuditLog);

router.get('/announcements',               ...isAdmin, ctrl.getAnnouncements);
router.post('/announcements',              ...isAdmin, ctrl.sendAnnouncement);

module.exports = router;
