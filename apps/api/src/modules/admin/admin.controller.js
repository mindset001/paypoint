const adminService = require('./admin.service');
const faceCheck = require('../../services/faceCheck.service');
const faceReminder = require('./faceReminder.service');
const audit = require('../../services/audit.service');
const ajoReport = require('./ajoReport.service');
const moneyCheck = require('./moneyCheck.service');
const duplicateIds = require('./duplicateIds.service');
const emailCampaign = require('./emailCampaign.service');
const bonusReport = require('./bonusReport.service');
const adminSearch = require('./search.service');
const { success, error } = require('../../utils/response');

const getStats = async (req, res) => {
  try {
    const data = await adminService.getStats();
    return success(res, data, 'Stats fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getUsers = async (req, res) => {
  try {
    const { page, limit, search, role, status } = req.query;
    const data = await adminService.getUsers({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 20, 100),
      search: search ?? '',
      role: role ?? '',
      status: status ?? '',
    });
    return success(res, data, 'Users fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getUserById = async (req, res) => {
  try {
    const data = await adminService.getUserById(req.params.id);
    if (!data) return error(res, 'User not found', 404);
    return success(res, data, 'User fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { status, reason } = req.body;
    if (!status) return error(res, 'status is required', 400);
    const user = await adminService.updateUserStatus(req.params.id, status, { adminId: req.user._id, reason, ip: req.ip });
    if (!user) return error(res, 'User not found', 404);
    return success(res, user, `User ${status === 'suspended' ? 'suspended' : 'status updated'}`);
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!role) return error(res, 'role is required', 400);
    const user = await adminService.updateUserRole(req.params.id, role, { adminId: req.user._id, ip: req.ip });
    if (!user) return error(res, 'User not found', 404);
    return success(res, user, 'User role updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getTransactions = async (req, res) => {
  try {
    const { page, limit, type, status, userId, from, to } = req.query;
    const data = await adminService.getTransactions({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 30, 100),
      type: type ?? '',
      status: status ?? '',
      userId: userId ?? '',
      from: from ?? '',
      to: to ?? '',
    });
    return success(res, data, 'Transactions fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getTransactionDetail = async (req, res) => {
  try {
    const data = await adminService.getTransactionDetail(req.params.id);
    return success(res, data, 'Transaction fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const getUserTransactions = async (req, res) => {
  try {
    const { page, limit } = req.query;
    const data = await adminService.getUserTransactions(req.params.id, {
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 20, 100),
    });
    return success(res, data, 'Transactions fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getReferralBonusSettings = async (req, res) => {
  try {
    const data = await adminService.getReferralBonusSettings();
    return success(res, data, 'Referral bonus settings fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateReferralBonusSettings = async (req, res) => {
  try {
    const { basic, standard, premium } = req.body;
    const data = await adminService.updateReferralBonusSettings({ basic, standard, premium });
    return success(res, data, 'Referral bonus settings updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getTierLimitsSettings = async (req, res) => {
  try {
    const data = await adminService.getTierLimitsSettings();
    return success(res, data, 'Tier limit settings fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateTierLimitsSettings = async (req, res) => {
  try {
    const tier = Number(req.params.tier);
    if (![1, 2].includes(tier)) return error(res, 'tier must be 1 or 2', 400);
    const { dailyLimitNGN, weeklyLimitNGN } = req.body;
    if (dailyLimitNGN == null || weeklyLimitNGN == null) return error(res, 'dailyLimitNGN and weeklyLimitNGN are required', 400);
    const data = await adminService.updateTierLimitsSettings(tier, { dailyLimitNGN, weeklyLimitNGN }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Tier limit settings updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getSignupBonusSettings = async (req, res) => {
  try {
    const data = await adminService.getSignupBonusSettings();
    return success(res, data, 'Signup bonus setting fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateSignupBonusSettings = async (req, res) => {
  try {
    const data = await adminService.updateSignupBonusSettings(req.body.amount);
    return success(res, data, 'Signup bonus setting updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getCashbackSettings = async (req, res) => {
  try {
    const data = await adminService.getCashbackSettings();
    return success(res, data, 'Cashback settings fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateCashbackSettings = async (req, res) => {
  try {
    const { customer, agent } = req.body;
    const data = await adminService.updateCashbackSettings({ customer, agent }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Cashback settings updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getFaceCheckSettings = async (req, res) => {
  try {
    return success(res, await faceCheck.getSettings(), 'Face check settings fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateFaceCheckSettings = async (req, res) => {
  try {
    const before = await faceCheck.getSettings();
    const data = await faceCheck.updateSettings(req.body);
    audit.record({ adminId: req.user._id, action: 'settings.face_check.update', before, after: data, ip: req.ip });
    return success(res, data, 'Face check settings updated');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const resetUserFace = async (req, res) => {
  try {
    await faceCheck.reset(req.params.id);
    audit.record({ adminId: req.user._id, action: 'user.face.reset', targetUserId: req.params.id, ip: req.ip });
    return success(res, {}, 'Face verification reset');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getFaceReminderStats = async (req, res) => {
  try {
    return success(res, await faceReminder.getStats(), 'Face verification progress');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const sendFaceReminders = async (req, res) => {
  try {
    const data = await faceReminder.sendReminders({ deadline: req.body?.deadline });
    audit.record({ adminId: req.user._id, action: 'face_check.remind', after: data, ip: req.ip });
    return success(res, data, `Reminder sent to ${data.sent} users`);
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const getFeatureFlags = async (req, res) => {
  try {
    const data = await adminService.getFeatureFlagsAdmin();
    return success(res, data, 'Feature flags fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateFeatureFlags = async (req, res) => {
  try {
    const data = await adminService.updateFeatureFlagsAdmin(req.body, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Feature flags updated');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const getAidapayOverview = async (req, res) => {
  try {
    const data = await adminService.getAidapayOverview();
    return success(res, data, 'AidaPay overview fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 502);
  }
};

const getDojahOverview = async (req, res) => {
  try {
    const data = await adminService.getDojahOverview();
    return success(res, data, 'Dojah overview fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 502);
  }
};

const getEsimOverview = async (req, res) => {
  try {
    const data = await adminService.getEsimOverview();
    return success(res, data, 'eSIM overview fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 502);
  }
};

const getEsimPricingSettings = async (req, res) => {
  try {
    const data = await adminService.getEsimPricingSettings();
    return success(res, data, 'eSIM pricing settings fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const updateEsimPricingSettings = async (req, res) => {
  try {
    const { usdToNgnRate, markupPercent } = req.body;
    const data = await adminService.updateEsimPricingSettings({ usdToNgnRate, markupPercent }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'eSIM pricing settings updated');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getDataPlansAdmin = async (req, res) => {
  try {
    const data = await adminService.getDataPlansAdmin();
    return success(res, data, 'Data plans fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const setDataPlanPrice = async (req, res) => {
  try {
    const { customer, agent, costSeen } = req.body;
    const data = await adminService.setDataPlanPrice(req.params.planId, { customer, agent, costSeen }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Price updated');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const removeDataPlanPrice = async (req, res) => {
  try {
    const data = await adminService.removeDataPlanPrice(req.params.planId, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Price removed — plan hidden from users');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getExamPlansAdmin = async (req, res) => {
  try {
    const data = await adminService.getExamPlansAdmin();
    return success(res, data, 'Exam plans fetched');
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const setExamPlanPrice = async (req, res) => {
  try {
    const { customer, agent, costSeen } = req.body;
    const data = await adminService.setExamPlanPrice(req.params.planId, { customer, agent, costSeen }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Price updated');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const removeExamPlanPrice = async (req, res) => {
  try {
    const data = await adminService.removeExamPlanPrice(req.params.planId, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Price removed — plan hidden from users');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const sendAnnouncement = async (req, res) => {
  try {
    const { title, body, displayType } = req.body;
    if (!title || !body) return error(res, 'Title and body are required', 400);
    if (!['notification', 'popup'].includes(displayType)) {
      return error(res, 'displayType must be "notification" or "popup"', 400);
    }
    const data = await adminService.sendAnnouncement({ title, body, displayType }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Announcement sent');
  } catch (err) {
    return error(res, err.message, 400);
  }
};

const notifyUser = async (req, res) => {
  try {
    const { title, body } = req.body;
    if (!title || !body) return error(res, 'title and body are required', 400);
    const data = await adminService.notifyUser(req.params.id, { title, body }, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Notification sent');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getAnnouncements = async (req, res) => {
  try {
    const { page, limit } = req.query;
    const data = await adminService.getAnnouncements({ page: Number(page) || 1, limit: Math.min(Number(limit) || 20, 50) });
    return success(res, data, 'Announcements fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getStuckDeposits = async (req, res) => {
  try {
    const data = await adminService.getStuckDeposits();
    return success(res, data, 'Stuck deposits fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const reconcileDeposit = async (req, res) => {
  try {
    const data = await adminService.reconcileDeposit(req.params.id, { adminId: req.user._id, ip: req.ip }, req.body?.transactionId);
    return success(res, data, 'Deposit reconciled');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getStuckTransactions = async (req, res) => {
  try {
    const data = await adminService.getStuckTransactions();
    return success(res, data, 'Stuck transactions fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const forceFailTransaction = async (req, res) => {
  try {
    const data = await adminService.forceFailTransaction(req.params.id, { adminId: req.user._id, ip: req.ip, reason: req.body?.reason });
    return success(res, data, 'Transaction marked failed and refunded');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getPendingWithdrawals = async (req, res) => {
  try {
    const data = await adminService.getPendingWithdrawals();
    return success(res, data, 'Pending withdrawals fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const reconcileWithdrawal = async (req, res) => {
  try {
    const data = await adminService.reconcileWithdrawal(req.params.id, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Withdrawal reconciled');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const approveWithdrawal = async (req, res) => {
  try {
    const data = await adminService.approveWithdrawal(req.params.id, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Withdrawal approved');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const rejectWithdrawal = async (req, res) => {
  try {
    const data = await adminService.rejectWithdrawal(req.params.id, req.body.reason, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'Withdrawal rejected');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getLedger = async (req, res) => {
  try {
    const { page, limit, userId, search } = req.query;
    const data = await adminService.getLedger({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 30, 100),
      userId: userId ?? '',
      search: search ?? '',
    });
    return success(res, data, 'Ledger fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getPendingKyc = async (req, res) => {
  try {
    const data = await adminService.getPendingKyc();
    return success(res, data, 'Pending KYC fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const approveKyc = async (req, res) => {
  try {
    const data = await adminService.approveKyc(req.params.id, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'KYC approved');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const rejectKyc = async (req, res) => {
  try {
    const { reason } = req.body;
    const data = await adminService.rejectKyc(req.params.id, reason, { adminId: req.user._id, ip: req.ip });
    return success(res, data, 'KYC rejected');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getAjoPlans = async (req, res) => {
  try {
    const { page, limit, status, mode } = req.query;
    const data = await ajoReport.getAjoPlans({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 30, 100),
      // strings only: a query like ?status[$ne]=x must not reach the database
      status: typeof status === 'string' ? status : '',
      mode: typeof mode === 'string' ? mode : '',
    });
    return success(res, data, 'Ajo plans fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const search = async (req, res) => {
  try {
    return success(res, await adminSearch.search(req.query.q), 'Search results');
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const getBonusReport = async (req, res) => {
  try {
    return success(res, await bonusReport.getBonusReport(), 'Bonus report fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const emailAction = (fn, message) => async (req, res) => {
  try {
    return success(res, await fn(req), message);
  } catch (err) {
    return error(res, err.message, err.statusCode || 500);
  }
};

const getEmailCampaign = emailAction(() => emailCampaign.getOverview(), 'Email campaign overview');
const previewEmailCampaign = emailAction((req) => emailCampaign.preview(req.body), 'Preview');
const testEmailCampaign = emailAction((req) => emailCampaign.sendTest(req.user._id, req.body), 'Test email sent');
const sendEmailCampaign = emailAction(async (req) => {
  const result = await emailCampaign.sendToAll(req.user._id, req.body, { confirmCount: req.body.confirmCount });
  audit.record({ adminId: req.user._id, action: 'email_campaign.send', after: { subject: req.body.subject, ...result }, ip: req.ip });
  return result;
}, 'Email sent');

const getDuplicateIds = async (req, res) => {
  try {
    return success(res, await duplicateIds.getDuplicateIds(), 'Shared IDs fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getMoneyCheck = async (req, res) => {
  try {
    return success(res, await moneyCheck.getMoneyCheck(), 'Money check fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const setMoneyHeld = async (req, res) => {
  try {
    const held = await moneyCheck.setHeld(req.body);
    audit.record({ adminId: req.user._id, action: 'money_check.held.update', after: held, ip: req.ip });
    return success(res, held, 'Balances saved');
  } catch (err) {
    return error(res, err.message, err.statusCode || 400);
  }
};

const getSavingsLocks = async (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const data = await adminService.getSavingsLocks({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 30, 100),
      status: status ?? '',
    });
    return success(res, data, 'Savings locks fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getAuditLog = async (req, res) => {
  try {
    const { page, limit, adminId, targetUserId, action } = req.query;
    const data = await adminService.getAuditLog({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 30, 100),
      adminId: adminId ?? '',
      targetUserId: targetUserId ?? '',
      action: action ?? '',
    });
    return success(res, data, 'Audit log fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const exportTransactionsCsv = async (req, res) => {
  try {
    const { type, status, userId, from, to } = req.query;
    const csv = await adminService.exportTransactionsCsv({ type, status, userId, from, to });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="transactions-${Date.now()}.csv"`);
    return res.send(csv);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const exportUsersCsv = async (req, res) => {
  try {
    const { search, role, status } = req.query;
    const csv = await adminService.exportUsersCsv({ search, role, status });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="users-${Date.now()}.csv"`);
    return res.send(csv);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

const getChartData = async (req, res) => {
  try {
    const data = await adminService.getChartData();
    return success(res, data, 'Chart data fetched');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

module.exports = {
  getStats,
  getUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  getTransactions,
  getTransactionDetail,
  getUserTransactions,
  getReferralBonusSettings,
  updateReferralBonusSettings,
  getTierLimitsSettings,
  updateTierLimitsSettings,
  getSignupBonusSettings,
  updateSignupBonusSettings,
  getCashbackSettings,
  updateCashbackSettings,
  getFeatureFlags,
  getFaceCheckSettings,
  getFaceReminderStats,
  sendFaceReminders,
  updateFaceCheckSettings,
  resetUserFace,
  updateFeatureFlags,
  getStuckDeposits,
  reconcileDeposit,
  getStuckTransactions,
  forceFailTransaction,
  getPendingWithdrawals,
  reconcileWithdrawal,
  approveWithdrawal,
  rejectWithdrawal,
  getLedger,
  getPendingKyc,
  approveKyc,
  rejectKyc,
  getSavingsLocks,
  getMoneyCheck,
  getDuplicateIds,
  getEmailCampaign,
  previewEmailCampaign,
  testEmailCampaign,
  sendEmailCampaign,
  getBonusReport,
  search,
  setMoneyHeld,
  getAjoPlans,
  getAuditLog,
  exportTransactionsCsv,
  exportUsersCsv,
  getChartData,
  sendAnnouncement,
  notifyUser,
  getAnnouncements,
  getAidapayOverview,
  getDojahOverview,
  getEsimOverview,
  getEsimPricingSettings,
  updateEsimPricingSettings,
  getDataPlansAdmin,
  setDataPlanPrice,
  removeDataPlanPrice,
  getExamPlansAdmin,
  setExamPlanPrice,
  removeExamPlanPrice,
};
