const escapeRegex = require('../../utils/escapeRegex');
const priceGuard = require('../../services/planPriceGuard.service');
const mongoose = require('mongoose');
const User = require('../../models/User');
const Wallet = require('../../models/Wallet');
const Transaction = require('../../models/Transaction');
const Ledger = require('../../models/Ledger');
const SavingsLock = require('../../models/SavingsLock');
const referralService = require('../referral/referral.service');
const walletService = require('../wallet/wallet.service');
const Paystack = require('../../providers/paystack/paystack.client');
const AidaPay = require('../../providers/aidapay/aidapay.client');
const aidapayMonitor = require('../../services/aidapayMonitor.service');
const EsimAccess = require('../../providers/esim/esimAccess.client');
const Dojah = require('../../providers/dojah/dojah.client');
const esimService = require('../esim/esim.service');
const audit = require('../../services/audit.service');
const cashbackService = require('../../services/cashback.service');
const featureFlags = require('../../services/featureFlags.service');
const Notification = require('../../models/Notification');
const emailService = require('../../services/email.service');
const Announcement = require('../../models/Announcement');
const BankAccount = require('../../models/BankAccount');
const dataService = require('../vtu/data/data.service');
const dataPlanPricing = require('../../services/dataPlanPricing.service');
const examService = require('../vtu/exam/exam.service');
const examPlanPricing = require('../../services/examPlanPricing.service');
const ledgerService = require('../../services/ledger.service');

// A wallet_fund past this age that's still "pending" means the webhook
// never arrived and nobody completed the browser-side verify call either —
// worth surfacing to an admin instead of staying stuck forever.
const STUCK_DEPOSIT_AGE_MS = 15 * 60 * 1000;

const getStats = async () => {
  const now = new Date();
  const startOfDay   = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek  = new Date(startOfDay); startOfWeek.setDate(startOfDay.getDate() - startOfDay.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [userCounts, txStats, dailyTx, weeklyTx, monthlyTx, recentUsers] = await Promise.all([
    // User counts by status
    User.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),

    // All-time transaction stats by status
    Transaction.aggregate([
      { $group: {
        _id: '$status',
        count: { $sum: 1 },
        volume: { $sum: '$amount' },
        margin: { $sum: { $ifNull: ['$meta.marginAmount', 0] } },
      }},
    ]),

    // Today's transactions
    Transaction.aggregate([
      { $match: { createdAt: { $gte: startOfDay }, status: 'success' } },
      { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: '$amount' }, margin: { $sum: { $ifNull: ['$meta.marginAmount', 0] } } } },
    ]),

    // This week's transactions
    Transaction.aggregate([
      { $match: { createdAt: { $gte: startOfWeek }, status: 'success' } },
      { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: '$amount' }, margin: { $sum: { $ifNull: ['$meta.marginAmount', 0] } } } },
    ]),

    // This month's transactions
    Transaction.aggregate([
      { $match: { createdAt: { $gte: startOfMonth }, status: 'success' } },
      { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: '$amount' }, margin: { $sum: { $ifNull: ['$meta.marginAmount', 0] } } } },
    ]),

    // 5 most recent users
    User.find().sort({ createdAt: -1 }).limit(5)
      .select('firstName lastName email phone role status createdAt'),
  ]);

  const byStatus = Object.fromEntries(userCounts.map(({ _id, count }) => [_id, count]));
  const txByStatus = Object.fromEntries(txStats.map(({ _id, count, volume, margin }) => [_id, { count, volume, margin }]));

  return {
    users: {
      total: Object.values(byStatus).reduce((s, c) => s + c, 0),
      active: byStatus.active ?? 0,
      suspended: byStatus.suspended ?? 0,
      pendingKyc: byStatus.pending_kyc ?? 0,
    },
    transactions: {
      allTime: {
        success: txByStatus.success?.count ?? 0,
        failed:  txByStatus.failed?.count  ?? 0,
        pending: txByStatus.pending?.count ?? 0,
        volume:  txByStatus.success?.volume ?? 0,
        margin:  txByStatus.success?.margin ?? 0,
      },
      today:  { count: dailyTx[0]?.count ?? 0,   volume: dailyTx[0]?.volume ?? 0,   margin: dailyTx[0]?.margin ?? 0 },
      week:   { count: weeklyTx[0]?.count ?? 0,  volume: weeklyTx[0]?.volume ?? 0,  margin: weeklyTx[0]?.margin ?? 0 },
      month:  { count: monthlyTx[0]?.count ?? 0, volume: monthlyTx[0]?.volume ?? 0, margin: monthlyTx[0]?.margin ?? 0 },
    },
    recentUsers,
  };
};

const getUsers = async ({ page = 1, limit = 20, search = '', role = '', status = '' } = {}) => {
  const skip = (page - 1) * limit;
  const filter = {};

  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { firstName: re },
      { lastName: re },
      { 'email.address': re },
      { 'phone.number': re },
      { referralCode: re },
    ];
  }
  if (role)   filter.role   = role;
  if (status) filter.status = status;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('firstName lastName email phone role status referralCode createdAt lastLoginAt kyc.tier'),
    User.countDocuments(filter),
  ]);

  // Attach wallet balances
  const userIds = users.map((u) => u._id);
  const wallets = await Wallet.find({ userId: { $in: userIds } }).select('userId balance tier');
  const walletMap = Object.fromEntries(wallets.map((w) => [w.userId.toString(), w]));

  const enriched = users.map((u) => {
    const w = walletMap[u._id.toString()];
    // Flattened alongside the wallet's own (unrelated) `tier` — this is the
    // KYC verification tier (0 unverified, 1 NIN, 2 BVN), not the wallet tier.
    return { ...u.toObject(), kycTier: u.kyc?.tier ?? 0, wallet: w ? { balance: w.balance, tier: w.tier } : null };
  });

  return { users: enriched, total, page, limit, pages: Math.ceil(total / limit) };
};

const getUserById = async (id) => {
  const [user, wallet, recentTx] = await Promise.all([
    User.findById(id).select('firstName lastName email phone role status referralCode referredBy twoFactorEnabled lastLoginAt lastLoginIp registrationIp createdAt kyc.tier kyc.verifiedAt kyc.submittedAt kyc.faceVerifiedAt'),
    Wallet.findOne({ userId: id }).select('balance tier dailySpendLimit totalFunded totalSpent frozenAmount'),
    Transaction.find({ userId: id }).sort({ createdAt: -1 }).limit(10)
      .select('reference type direction amount status createdAt meta failureReason'),
  ]);
  if (!user) return null;
  // Flattened alongside the user doc's own `kyc` object for easy display —
  // this is the KYC verification tier (0 unverified, 1 NIN, 2 BVN), distinct
  // from the wallet's own (unrelated) `tier` field returned below.
  const userWithTier = { ...user.toObject(), kycTier: user.kyc?.tier ?? 0 };
  return { user: userWithTier, wallet, recentTx };
};

const updateUserStatus = async (id, status, { adminId, reason, ip } = {}) => {
  const allowed = ['active', 'suspended', 'pending_kyc'];
  if (!allowed.includes(status)) throw new Error('Invalid status');
  const before = await User.findById(id).select('status');
  if (!before) return null;
  const updated = await User.findByIdAndUpdate(id, { status }, { new: true }).select('firstName lastName status');
  audit.record({
    adminId, action: 'user.status.update', targetUserId: id,
    before: { status: before.status }, after: { status }, reason, ip,
  });
  return updated;
};

const updateUserRole = async (id, role, { adminId, ip } = {}) => {
  const allowed = ['customer', 'agent', 'sub_agent', 'admin', 'developer', 'support', 'finance'];
  if (!allowed.includes(role)) throw new Error('Invalid role');
  const before = await User.findById(id).select('role');
  if (!before) return null;
  const updated = await User.findByIdAndUpdate(id, { role }, { new: true }).select('firstName lastName role');
  audit.record({
    adminId, action: 'user.role.update', targetUserId: id,
    before: { role: before.role }, after: { role }, ip,
  });
  return updated;
};

const getTransactions = async ({ page = 1, limit = 30, type = '', status = '', userId = '', from = '', to = '' } = {}) => {
  const skip = (page - 1) * limit;
  const filter = {};

  if (type)   filter.type   = type;
  if (status) filter.status = status;
  if (userId) filter.userId = userId;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to)   filter.createdAt.$lte = new Date(to);
  }

  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('userId', 'firstName lastName phone')
      .select('reference type direction amount status balanceBefore balanceAfter meta failureReason providerReference createdAt processedAt'),
    Transaction.countDocuments(filter),
  ]);

  return { transactions, total, page, limit, pages: Math.ceil(total / limit) };
};

// Full record (every field, not the trimmed .select() the list view uses)
// plus its ledger trail — the list is a scan surface, this is where an
// admin actually debugs one transaction (provider response, retry count,
// the exact balance movement it caused).
const getTransactionDetail = async (id) => {
  const transaction = await Transaction.findById(id)
    .populate('userId', 'firstName lastName phone email role')
    .populate('walletId', 'balance');
  if (!transaction) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });

  const ledgerEntries = await Ledger.find({ transactionId: transaction._id }).sort({ createdAt: 1 });

  return { transaction, ledgerEntries };
};

const getUserTransactions = async (userId, { page = 1, limit = 20 } = {}) => {
  const skip = (page - 1) * limit;
  const [transactions, total] = await Promise.all([
    Transaction.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('reference type direction amount status meta failureReason createdAt'),
    Transaction.countDocuments({ userId }),
  ]);
  return { transactions, total, page, limit, pages: Math.ceil(total / limit) };
};

const getReferralBonusSettings = async () => {
  const byTierKobo = await referralService.getBonusByTier();
  return {
    basic: byTierKobo.basic / 100,
    standard: byTierKobo.standard / 100,
    premium: byTierKobo.premium / 100,
  };
};

const updateReferralBonusSettings = async ({ basic, standard, premium }) => {
  const updatedKobo = await referralService.updateBonusByTier({ basic, standard, premium });
  return {
    basic: updatedKobo.basic / 100,
    standard: updatedKobo.standard / 100,
    premium: updatedKobo.premium / 100,
  };
};

// Tier 1 = NIN-verified, Tier 2 = BVN-verified — see wallet.service.js#debit()
// for where these are actually enforced, on every transaction.
const getTierLimitsSettings = async () => {
  const limits = await walletService.getTierLimits();
  return {
    1: { dailyLimitNGN: limits[1].dailyLimit / 100, weeklyLimitNGN: limits[1].weeklyLimit / 100 },
    2: { dailyLimitNGN: limits[2].dailyLimit / 100, weeklyLimitNGN: limits[2].weeklyLimit / 100 },
  };
};

const updateTierLimitsSettings = async (tier, { dailyLimitNGN, weeklyLimitNGN }, { adminId, ip } = {}) => {
  const before = await getTierLimitsSettings();
  const updated = await walletService.updateTierLimit(tier, { dailyLimitNGN, weeklyLimitNGN });
  audit.record({ adminId, action: 'settings.tierLimits.update', before: before[tier], after: { dailyLimitNGN, weeklyLimitNGN }, ip });
  return { dailyLimitNGN: updated.dailyLimit / 100, weeklyLimitNGN: updated.weeklyLimit / 100 };
};

const getSignupBonusSettings = async () => {
  const kobo = await referralService.getSignupBonus();
  return { amount: kobo / 100 };
};

const updateSignupBonusSettings = async (amount) => {
  const kobo = await referralService.updateSignupBonus(amount);
  return { amount: kobo / 100 };
};

// ── Cashback & feature flags ─────────────────────────────────────────────

const getCashbackSettings = async () => cashbackService.getCashbackRates();

const updateCashbackSettings = async ({ customer, agent }, { adminId, ip } = {}) => {
  const before = await cashbackService.getCashbackRates();
  const after = await cashbackService.updateCashbackRates({ customer, agent });
  audit.record({ adminId, action: 'settings.cashback.update', before, after, ip });
  return after;
};

const getFeatureFlagsAdmin = async () => featureFlags.getFlags();

const updateFeatureFlagsAdmin = async (partial, { adminId, ip } = {}) => {
  const before = await featureFlags.getFlags();
  const after = await featureFlags.updateFlags(partial);
  audit.record({ adminId, action: 'settings.features.update', before, after, ip });
  return after;
};

// ── AidaPay provider account ─────────────────────────────────────────────
//
// The VTU wallet AidaPay debits for every airtime/data/cable/electricity
// purchase — surfaced so admins can see it's running low before it starts
// failing live purchases. AidaPay returns balances in naira; converted to
// kobo here so the frontend can reuse formatNGN() like everywhere else.

const getAidapayOverview = async () => {
  const res = await AidaPay.getAccountInfo();
  const d = res.data?.data ?? {};
  return {
    name: d.names ?? null,
    email: d.email ?? null,
    phone: d.phone ?? null,
    balance: Math.round((d.balance ?? 0) * 100),
    commissionBalance: Math.round((d.commission_balance ?? 0) * 100),
    lowBalanceThreshold: aidapayMonitor.LOW_BALANCE_KOBO,
  };
};

// ── eSIM Access provider account ──────────────────────────────────────────
//
// Unlike AidaPay (a merchant account that earns its own commission), eSIM
// Access is a straight prepaid wholesale balance — fund it, spend it per
// order, no separate "commission" concept exists on their platform
// (confirmed live: their balance-query response is just { balance }, no
// other account fields). Balance is in USD; converted to NGN here using
// the same rate/markup settings esim.service.js prices packages with, so
// the admin sees it in the currency the rest of the dashboard uses.
const ESIM_LOW_BALANCE_USD = 20;

const getEsimOverview = async () => {
  if (!EsimAccess.isConfigured()) {
    return { configured: false };
  }
  const [result, { rate }] = await Promise.all([
    EsimAccess.getBalance(),
    esimService.getPricingInputs(),
  ]);
  const balanceUSD = result.obj?.balance ?? 0;
  return {
    configured: true,
    balanceUSD,
    balanceNGNKobo: Math.round(balanceUSD * rate * 100),
    lowBalanceThresholdUSD: ESIM_LOW_BALANCE_USD,
  };
};

// ── Dojah account balance ────────────────────────────────────────────────
//
// Every BVN/NIN verification call draws down this wallet — unlike
// AidaPay/eSIM Access, it has no "commission" concept either, just a
// prepaid balance (confirmed from Dojah's own docs: GET /api/v1/balance
// returns { entity: { wallet_balance } }, nothing else). A verification
// lookup is cheap compared to airtime/data float, so the low-balance bar
// is set much lower than AidaPay's ₦5,000.
const DOJAH_LOW_BALANCE_KOBO = 100000; // ₦1,000

const getDojahOverview = async () => {
  const result = await Dojah.getBalance();
  const balanceNGN = parseFloat(result.entity?.wallet_balance ?? 0);
  return {
    balance: Math.round(balanceNGN * 100),
    lowBalanceThreshold: DOJAH_LOW_BALANCE_KOBO,
  };
};

// The two numbers that set eSIM profit margin per sale: the USD→NGN rate
// (any spread above the real market rate is itself extra margin, not just
// currency conversion) and the flat markup on top of eSIM Access's raw
// cost. Delegates to esim.service.js, which actually prices packages with
// these same settings — single source of truth, no duplicated defaults.
const getEsimPricingSettings = async () => esimService.getPricingSettings();

const updateEsimPricingSettings = async ({ usdToNgnRate, markupPercent }, { adminId, ip } = {}) => {
  const before = await esimService.getPricingSettings();
  const after = await esimService.updatePricingSettings({ usdToNgnRate, markupPercent });
  audit.record({ adminId, action: 'settings.esimPricing.update', before, after, ip });
  return after;
};

// ── Data plan pricing ─────────────────────────────────────────────────────
//
// Users never see AidaPay's raw cost directly — only plans an admin has
// explicitly priced show up for purchase (data.service.js#getPlans). This
// surfaces every AidaPay plan across every known network/catalog, merged
// with whatever price (if any) is currently set, so admin can see and price
// the full live catalog in one place.

const getDataPlansAdmin = async () => {
  const combos = dataService.getAllNetworkCatalogs();
  const allPrices = await dataPlanPricing.getAllPrices();

  return Promise.all(combos.map(async ({ network, catalogKey, catalogLabel }) => {
    const plans = await dataService.getRawPlans(network, catalogKey);
    await priceGuard.review('data', plans, allPrices);
    const changes = await priceGuard.changesFor(plans.map((p) => p.planId));
    return {
      network,
      catalogKey,
      catalogLabel,
      plans: plans.map((p) => {
        const entry = allPrices[p.planId];
        return {
          ...p,
          customerPrice: entry?.customer != null ? entry.customer / 100 : null,
          agentPrice: entry?.agent != null ? entry.agent / 100 : null,
          priceChange: changes.get(p.planId) ?? null,
        };
      }),
    };
  }));
};

const setDataPlanPrice = async (planId, { customer, agent, costSeen }, { adminId, ip } = {}) => {
  if (customer == null || agent == null || Number(customer) < 0 || Number(agent) < 0) {
    throw Object.assign(new Error('Both customer and reseller prices are required and must be non-negative'), { statusCode: 400 });
  }
  const before = (await dataPlanPricing.getAllPrices())[planId] ?? null;
  const after = await dataPlanPricing.setPrice(planId, { customer: Number(customer) * 100, agent: Number(agent) * 100 });
  await priceGuard.accept('data', planId, costSeen);
  audit.record({ adminId, action: 'data_plan.price.update', before, after: { planId, ...after }, ip });
  return { planId, customerPrice: after.customer / 100, agentPrice: after.agent / 100 };
};

const removeDataPlanPrice = async (planId, { adminId, ip } = {}) => {
  const before = (await dataPlanPricing.getAllPrices())[planId] ?? null;
  await dataPlanPricing.removePrice(planId);
  await priceGuard.forget(planId);
  audit.record({ adminId, action: 'data_plan.price.remove', before, after: { planId }, ip });
  return { planId };
};

// ── Exam plan pricing ─────────────────────────────────────────────────
// Same hide-until-priced model as data plans — grouped by exam provider
// (WAEC Result Checker, WAEC Registration, etc.) since exam has no
// network/catalog split.

const getExamPlansAdmin = async () => {
  const raw = await examService.getRawPlans();
  const allPrices = await examPlanPricing.getAllPrices();
  await priceGuard.review('exam', raw, allPrices);
  const changes = await priceGuard.changesFor(raw.map((p) => p.planId));

  const groups = new Map();
  for (const p of raw) {
    if (!groups.has(p.providerCode)) groups.set(p.providerCode, { providerCode: p.providerCode, providerName: p.providerName, plans: [] });
    const entry = allPrices[p.planId];
    groups.get(p.providerCode).plans.push({
      planId: p.planId,
      name: p.name,
      rawAmount: p.rawAmount,
      customerPrice: entry?.customer != null ? entry.customer / 100 : null,
      agentPrice: entry?.agent != null ? entry.agent / 100 : null,
      priceChange: changes.get(p.planId) ?? null,
    });
  }
  return Array.from(groups.values());
};

const setExamPlanPrice = async (planId, { customer, agent, costSeen }, { adminId, ip } = {}) => {
  if (customer == null || agent == null || Number(customer) < 0 || Number(agent) < 0) {
    throw Object.assign(new Error('Both customer and reseller prices are required and must be non-negative'), { statusCode: 400 });
  }
  const before = (await examPlanPricing.getAllPrices())[planId] ?? null;
  const after = await examPlanPricing.setPrice(planId, { customer: Number(customer) * 100, agent: Number(agent) * 100 });
  await priceGuard.accept('exam', planId, costSeen);
  audit.record({ adminId, action: 'exam_plan.price.update', before, after: { planId, ...after }, ip });
  return { planId, customerPrice: after.customer / 100, agentPrice: after.agent / 100 };
};

const removeExamPlanPrice = async (planId, { adminId, ip } = {}) => {
  const before = (await examPlanPricing.getAllPrices())[planId] ?? null;
  await examPlanPricing.removePrice(planId);
  await priceGuard.forget(planId);
  audit.record({ adminId, action: 'exam_plan.price.remove', before, after: { planId }, ip });
  return { planId };
};

// ── Broadcasts ─────────────────────────────────────────────────────────
//
// Fans out a Notification to every non-suspended user, then logs the send
// itself as an Announcement so admins have a history separate from the
// (much larger, per-user) Notification collection. displayType 'popup'
// flags it in Notification.meta so the dashboard shows it as a blocking
// modal on next load instead of just sitting in the bell icon's list.

const sendAnnouncement = async ({ title, body, displayType }, { adminId, ip } = {}) => {
  const users = await User.find({ status: { $ne: 'suspended' } }, '_id');
  const docs = users.map((u) => ({
    userId: u._id,
    title,
    body,
    type: 'promo',
    meta: { broadcast: true, displayType },
  }));
  if (docs.length) await Notification.insertMany(docs);

  const announcement = await Announcement.create({
    title, body, displayType, sentBy: adminId, recipientCount: docs.length,
  });
  audit.record({ adminId, action: 'announcement.send', after: { title, displayType, recipientCount: docs.length }, ip });
  return announcement;
};

// Single-user counterpart to sendAnnouncement() above — a bell notification
// plus a best-effort email, for cases (e.g. a fraud flag) that are about one
// specific account, not a broadcast.
const notifyUser = async (userId, { title, body }, { adminId, ip } = {}) => {
  const user = await User.findById(userId).select('firstName lastName email');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
  if (!title || !body) throw Object.assign(new Error('title and body are required'), { statusCode: 400 });

  await Notification.create({ userId, title, body, type: 'security' });

  if (user.email?.address) {
    emailService
      .sendAlertEmail(user.email.address, { subject: title, heading: title, message: body })
      .catch((err) => console.error(`[admin] failed to email ${user.email.address}:`, err.message));
  }

  audit.record({ adminId, action: 'user.notify', targetUserId: userId, before: null, after: { title, body }, ip });
  return { message: 'Notification sent' };
};

const getAnnouncements = async ({ page = 1, limit = 20 } = {}) => {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Announcement.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate('sentBy', 'firstName lastName'),
    Announcement.countDocuments(),
  ]);
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
};

// ── Financial reconciliation ─────────────────────────────────────────────
//
// These exist because completion of a deposit/withdrawal normally happens
// automatically (provider webhook, or the browser-side verify call after
// checkout redirects back) — this is the manual fallback for when neither
// one fires, so an admin doesn't have to reach for a one-off DB script.

const getStuckDeposits = async () => {
  const cutoff = new Date(Date.now() - STUCK_DEPOSIT_AGE_MS);
  const deposits = await Transaction.find({
    type: 'wallet_fund',
    status: 'pending',
    createdAt: { $lt: cutoff },
  })
    .sort({ createdAt: 1 }) // oldest first — longest-stuck is most urgent
    .populate('userId', 'firstName lastName email phone')
    .select('reference userId amount meta createdAt');
  return deposits;
};

// Re-runs the same provider-verify + completion logic the browser-side
// /wallet/fund/verify call would have run — safe to call repeatedly
// (completeWalletFund only ever claims a still-pending row once).
const reconcileDeposit = async (txId, { adminId, ip } = {}, transactionId) => {
  const tx = await Transaction.findById(txId);
  if (!tx) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });
  if (tx.type !== 'wallet_fund') throw Object.assign(new Error('Not a deposit transaction'), { statusCode: 400 });
  if (tx.status !== 'pending') return { outcome: 'already_processed', status: tx.status };

  try {
    const result = await walletService.verifyPayment(tx.meta?.provider, tx.reference, transactionId);
    audit.record({
      adminId, action: 'deposit.reconcile', targetUserId: tx.userId, targetTransactionId: tx._id,
      before: { status: 'pending' }, after: { status: 'success' }, ip,
    });
    return { outcome: 'credited', ...result };
  } catch (err) {
    // The provider genuinely hasn't marked this successful (yet, or ever) —
    // that's a normal, expected outcome here, not a server error.
    return { outcome: 'not_successful', message: err.message };
  }
};

// Every other debit type (airtime, data, cable, electricity, exam, esim,
// savings, ajo, transfers) normally resolves to success/failed within
// seconds via its own provider webhook or inline response — wallet_fund
// and withdrawal have their own dedicated tabs above/below precisely
// because THEY commonly need this fallback. If one of these instead sits
// 'pending' past the cutoff, its webhook likely never arrived (the exact
// failure mode confirmed live for deposits — see the Sekinat Abdulkareem
// case) and the wallet is already debited with no resolution in sight —
// worth surfacing before a user notices their airtime/data never arrived
// and the balance is just gone.
const STUCK_TRANSACTION_AGE_MS = 15 * 60 * 1000;

const getStuckTransactions = async () => {
  const cutoff = new Date(Date.now() - STUCK_TRANSACTION_AGE_MS);
  const txs = await Transaction.find({
    type: { $nin: ['wallet_fund', 'withdrawal'] },
    direction: 'debit',
    status: 'pending',
    createdAt: { $lt: cutoff },
  })
    .sort({ createdAt: 1 })
    .populate('userId', 'firstName lastName email phone')
    .select('reference userId type amount meta createdAt');
  return txs;
};

// Manually resolves a purchase stuck pending too long: refunds the wallet
// and marks it failed. Idempotent via the same atomic claim every other
// reversal in this file uses (findOneAndUpdate on status:'pending') — if
// the real webhook finally arrives and completes it first, this becomes a
// safe no-op instead of a double-refund.
const forceFailTransaction = async (txId, { adminId, ip, reason } = {}) => {
  const existing = await Transaction.findById(txId);
  if (!existing) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });
  if (['wallet_fund', 'withdrawal'].includes(existing.type)) {
    throw Object.assign(new Error('Use the Stuck Deposits / Pending Withdrawals tools for this transaction type'), { statusCode: 400 });
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const tx = await Transaction.findOneAndUpdate(
      { _id: txId, status: 'pending' },
      { status: 'failed', failureReason: reason || 'Manually marked failed by admin — stuck past expected completion time' },
      { session, new: true }
    );
    if (!tx) {
      await session.abortTransaction();
      return { outcome: 'already_processed' };
    }

    const { wallet, balanceBefore, balanceAfter } = await walletService.refundDebit(tx.userId, tx.amount, session);
    await Transaction.findByIdAndUpdate(tx._id, { balanceAfter }, { session });
    await ledgerService.record({
      transactionId: tx._id, userId: tx.userId, walletId: wallet._id, entry: 'credit',
      amount: tx.amount, balanceBefore, balanceAfter,
      description: `Refund: ${tx.type} transaction manually marked failed (stuck pending)`,
    }, session);

    await session.commitTransaction();

    await Notification.create({
      userId: tx.userId,
      title: 'Transaction Refunded',
      body: `Your ${tx.type.replace(/_/g, ' ')} purchase of ₦${(tx.amount / 100).toLocaleString()} couldn't be completed — your wallet has been refunded.`,
      type: 'wallet',
    });
    audit.record({
      adminId, action: 'transaction.forceFail', targetUserId: tx.userId, targetTransactionId: tx._id,
      before: { status: 'pending' }, after: { status: 'failed', refunded: tx.amount }, reason, ip,
    });

    return { outcome: 'refunded', tx };
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
};

// Risk flags surfaced on every pending withdrawal, defense-in-depth
// alongside the hard KYC block now in withdraw.service.js#withdraw() —
// confirmed live as a real referral-bonus-farming pattern, not theoretical:
// throwaway accounts, created minutes before requesting a withdrawal, whose
// whole balance is bonus money, often sharing a destination bank account
// with other such accounts.
const NEW_ACCOUNT_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours
const BONUS_TYPES = ['signup_bonus', 'referral_bonus'];

const getPendingWithdrawals = async () => {
  const withdrawals = await Transaction.find({ type: 'withdrawal', status: 'pending' })
    .sort({ createdAt: 1 })
    .populate('userId', 'firstName lastName email phone createdAt kyc.verifiedAt')
    .select('reference userId amount meta providerReference providerStatus createdAt');

  const enriched = await Promise.all(withdrawals.map(async (tx) => {
    const user = tx.userId;
    if (!user) return { ...tx.toObject(), flags: [] };

    const flags = [];

    if (Date.now() - new Date(user.createdAt).getTime() < NEW_ACCOUNT_WINDOW_MS) {
      flags.push('new_account');
    }
    // Shouldn't be reachable now that withdraw() hard-blocks this — flagged
    // anyway in case this withdrawal predates that fix.
    if (!user.kyc?.verifiedAt) {
      flags.push('unverified_kyc');
    }

    const accountNumber = tx.meta?.accountNumber;
    if (accountNumber) {
      const otherUserCount = await BankAccount.countDocuments({ accountNumber, userId: { $ne: user._id } });
      if (otherUserCount > 0) flags.push('shared_bank_account');
    }

    const [bonusAgg, fundedAgg] = await Promise.all([
      Transaction.aggregate([
        { $match: { userId: user._id, type: { $in: BONUS_TYPES }, status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { userId: user._id, type: 'wallet_fund', status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);
    if ((bonusAgg[0]?.total ?? 0) > 0 && (fundedAgg[0]?.total ?? 0) === 0) {
      flags.push('bonus_only_balance');
    }

    return { ...tx.toObject(), flags };
  }));

  return enriched;
};

// Paystack transfers left "pending"/"otp" resolve via the business
// account's own approval, then a transfer.success/failed/reversed webhook —
// this re-checks that status directly for when the webhook never arrived.
const reconcileWithdrawal = async (txId, { adminId, ip } = {}) => {
  const tx = await Transaction.findById(txId);
  if (!tx) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });
  if (tx.type !== 'withdrawal') throw Object.assign(new Error('Not a withdrawal transaction'), { statusCode: 400 });
  if (tx.status !== 'pending') return { outcome: 'already_processed', status: tx.status };
  if (!tx.providerReference) return { outcome: 'no_provider_reference' };

  const result = await Paystack.verifyTransfer(tx.providerReference);
  const status = result.data?.status;

  if (status === 'success') {
    await walletService.handlePaystackWebhook({ event: 'transfer.success', data: { reference: tx.reference, status } });
    audit.record({
      adminId, action: 'withdrawal.reconcile', targetUserId: tx.userId, targetTransactionId: tx._id,
      before: { status: 'pending' }, after: { status: 'success' }, ip,
    });
    return { outcome: 'completed', status };
  }
  if (status === 'failed' || status === 'reversed') {
    await walletService.handlePaystackWebhook({ event: `transfer.${status}`, data: { reference: tx.reference, status } });
    audit.record({
      adminId, action: 'withdrawal.reconcile', targetUserId: tx.userId, targetTransactionId: tx._id,
      before: { status: 'pending' }, after: { status: 'failed', refunded: true }, ip,
    });
    return { outcome: 'refunded', status };
  }
  return { outcome: 'still_pending', status };
};

// Manual withdrawal flow (see withdraw.service.js#withdraw) — there's no
// automated payout provider, so an admin sends the money by hand to the
// bank details already on the transaction, then finalizes it here. The
// wallet was already debited when the user requested it, so approving
// just flips the status; rejecting refunds it back.
const approveWithdrawal = async (txId, { adminId, ip } = {}) => {
  const tx = await Transaction.findById(txId);
  if (!tx) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });
  if (tx.type !== 'withdrawal') throw Object.assign(new Error('Not a withdrawal transaction'), { statusCode: 400 });
  if (tx.status !== 'pending') return { outcome: 'already_processed', status: tx.status };

  await Transaction.findByIdAndUpdate(tx._id, { status: 'success', processedAt: new Date() });
  audit.record({
    adminId, action: 'withdrawal.approve', targetUserId: tx.userId, targetTransactionId: tx._id,
    before: { status: 'pending' }, after: { status: 'success' }, ip,
  });

  Notification.create({
    userId: tx.userId,
    title: 'Withdrawal Successful ✓',
    body: `₦${(tx.amount / 100).toLocaleString()} has been sent to ${tx.meta?.bankName} ${tx.meta?.accountNumber}.`,
    type: 'wallet',
    meta: { reference: tx.reference },
  }).catch(() => {});

  return { outcome: 'approved' };
};

const rejectWithdrawal = async (txId, reason, { adminId, ip } = {}) => {
  const tx = await Transaction.findById(txId);
  if (!tx) throw Object.assign(new Error('Transaction not found'), { statusCode: 404 });
  if (tx.type !== 'withdrawal') throw Object.assign(new Error('Not a withdrawal transaction'), { statusCode: 400 });
  if (tx.status !== 'pending') return { outcome: 'already_processed', status: tx.status };

  const { balanceBefore, balanceAfter } = await walletService.refundDebit(tx.userId, tx.amount, null);
  await Transaction.findByIdAndUpdate(tx._id, {
    status: 'failed', failureReason: reason || 'Rejected by admin', balanceAfter,
  });
  await ledgerService.record({
    transactionId: tx._id, userId: tx.userId, walletId: tx.walletId, entry: 'credit',
    amount: tx.amount, balanceBefore, balanceAfter,
    description: `Refund: withdrawal rejected — ${reason || 'see admin notes'}`,
  });

  audit.record({
    adminId, action: 'withdrawal.reject', targetUserId: tx.userId, targetTransactionId: tx._id,
    before: { status: 'pending' }, after: { status: 'failed', refunded: true, reason }, ip,
  });

  Notification.create({
    userId: tx.userId,
    title: 'Withdrawal Declined',
    body: `Your withdrawal of ₦${(tx.amount / 100).toLocaleString()} was declined${reason ? `: ${reason}` : '.'} The amount has been refunded to your wallet.`,
    type: 'wallet',
    meta: { reference: tx.reference },
  }).catch(() => {});

  return { outcome: 'refunded' };
};

const getLedger = async ({ page = 1, limit = 30, userId = '', search = '' } = {}) => {
  const skip = (page - 1) * limit;
  const filter = {};
  if (userId) filter.userId = userId;
  if (search) filter.description = new RegExp(escapeRegex(search), 'i');

  const [entries, total] = await Promise.all([
    Ledger.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('userId', 'firstName lastName phone')
      .populate('transactionId', 'reference type status'),
    Ledger.countDocuments(filter),
  ]);

  return { entries, total, page, limit, pages: Math.ceil(total / limit) };
};

// ── KYC review ────────────────────────────────────────────────────────────
//
// Dojah auto-approves on a name match (see auth.service.js submitKyc); this
// is the manual-review queue for the ones it couldn't — an admin needs to
// see the name mismatch itself, not just a flag, to make the call.

const getPendingKyc = async () => {
  const users = await User.find({ status: 'pending_kyc', 'kyc.submittedAt': { $ne: null } })
    .select('firstName lastName email phone kyc.submittedAt kyc.verifiedName kyc.rejectionReason')
    .select('+kyc.nin +kyc.bvn +kyc.phoneNumber')
    .sort({ 'kyc.submittedAt': 1 });

  return users.map((u) => ({
    id: u._id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email?.address,
    phone: u.phone?.number,
    submittedAt: u.kyc.submittedAt,
    verifiedName: u.kyc.verifiedName,
    idType: u.kyc.nin ? 'NIN' : u.kyc.bvn ? 'BVN' : u.kyc.phoneNumber ? 'Phone Number' : null,
    idLast4: (u.kyc.nin || u.kyc.bvn || u.kyc.phoneNumber || '').slice(-4),
    priorRejectionReason: u.kyc.rejectionReason,
  }));
};

const approveKyc = async (id, { adminId, ip } = {}) => {
  const user = await User.findById(id);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
  user.status = 'active';
  user.kyc.verifiedAt = new Date();
  await user.save();
  audit.record({
    adminId, action: 'kyc.approve', targetUserId: id,
    before: { status: 'pending_kyc' }, after: { status: 'active' }, ip,
  });
  return { id: user._id, status: user.status };
};

const rejectKyc = async (id, reason, { adminId, ip } = {}) => {
  const user = await User.findById(id);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
  // Leaves status at pending_kyc (there's no "kyc_rejected" state) but
  // clears submittedAt so this drops out of the review queue until the
  // user resubmits via /auth/kyc, which always sets submittedAt again.
  user.kyc.submittedAt = undefined;
  user.kyc.rejectionReason = reason || 'Name on ID does not match account';
  await user.save();
  audit.record({
    adminId, action: 'kyc.reject', targetUserId: id,
    before: { status: 'pending_kyc' }, after: { status: 'pending_kyc', rejectionReason: user.kyc.rejectionReason }, reason, ip,
  });
  return { id: user._id, status: user.status };
};

// ── Savings visibility ──────────────────────────────────────────────────

const getSavingsLocks = async ({ page = 1, limit = 30, status = '' } = {}) => {
  const skip = (page - 1) * limit;
  const filter = {};
  if (status) filter.status = status;

  const [locks, total, totalLockedAgg] = await Promise.all([
    SavingsLock.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('userId', 'firstName lastName email phone'),
    SavingsLock.countDocuments(filter),
    SavingsLock.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    locks, total, page, limit, pages: Math.ceil(total / limit),
    totalLockedActive: totalLockedAgg[0]?.total ?? 0,
  };
};

// ── Audit log ─────────────────────────────────────────────────────────────

const getAuditLog = async ({ page = 1, limit = 30, adminId = '', targetUserId = '', action = '' } = {}) => {
  const AuditLog = require('../../models/AuditLog');
  const skip = (page - 1) * limit;
  const filter = {};
  if (adminId) filter.adminId = adminId;
  if (targetUserId) filter.targetUserId = targetUserId;
  if (action) filter.action = action;

  const [entries, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('adminId', 'firstName lastName email')
      .populate('targetUserId', 'firstName lastName email')
      .populate('targetTransactionId', 'reference type'),
    AuditLog.countDocuments(filter),
  ]);

  return { entries, total, page, limit, pages: Math.ceil(total / limit) };
};

// ── CSV export ────────────────────────────────────────────────────────────

const EXPORT_ROW_CAP = 20000;

const toCsv = (rows, columns) => {
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => esc(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => esc(c.value(row))).join(',')).join('\n');
  return `${header}\n${body}`;
};

const exportTransactionsCsv = async ({ type = '', status = '', userId = '', from = '', to = '' } = {}) => {
  const filter = {};
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (userId) filter.userId = userId;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const transactions = await Transaction.find(filter).sort({ createdAt: -1 }).limit(EXPORT_ROW_CAP)
    .populate('userId', 'firstName lastName email phone')
    .select('reference type direction amount status balanceBefore balanceAfter failureReason createdAt');

  return toCsv(transactions, [
    { label: 'Date', value: (t) => t.createdAt.toISOString() },
    { label: 'Reference', value: (t) => t.reference },
    { label: 'User', value: (t) => t.userId ? `${t.userId.firstName} ${t.userId.lastName}` : '' },
    { label: 'Email', value: (t) => t.userId?.email?.address ?? '' },
    { label: 'Phone', value: (t) => t.userId?.phone?.number ?? '' },
    { label: 'Type', value: (t) => t.type },
    { label: 'Direction', value: (t) => t.direction },
    { label: 'Amount (NGN)', value: (t) => (t.amount / 100).toFixed(2) },
    { label: 'Status', value: (t) => t.status },
    { label: 'Balance Before (NGN)', value: (t) => (t.balanceBefore / 100).toFixed(2) },
    { label: 'Balance After (NGN)', value: (t) => (t.balanceAfter / 100).toFixed(2) },
    { label: 'Failure Reason', value: (t) => t.failureReason ?? '' },
  ]);
};

const exportUsersCsv = async ({ search = '', role = '', status = '' } = {}) => {
  const filter = {};
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { firstName: re }, { lastName: re }, { 'email.address': re }, { 'phone.number': re }, { referralCode: re },
    ];
  }
  if (role) filter.role = role;
  if (status) filter.status = status;

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(EXPORT_ROW_CAP)
    .select('firstName lastName email phone role status referralCode createdAt');
  const userIds = users.map((u) => u._id);
  const wallets = await Wallet.find({ userId: { $in: userIds } }).select('userId balance');
  const walletMap = Object.fromEntries(wallets.map((w) => [w.userId.toString(), w.balance]));

  return toCsv(users, [
    { label: 'Name', value: (u) => `${u.firstName} ${u.lastName}` },
    { label: 'Email', value: (u) => u.email?.address ?? '' },
    { label: 'Phone', value: (u) => u.phone?.number ?? '' },
    { label: 'Role', value: (u) => u.role },
    { label: 'Status', value: (u) => u.status },
    { label: 'Wallet Balance (NGN)', value: (u) => ((walletMap[u._id.toString()] ?? 0) / 100).toFixed(2) },
    { label: 'Referral Code', value: (u) => u.referralCode },
    { label: 'Joined', value: (u) => u.createdAt.toISOString() },
  ]);
};

// ── Dashboard charts ──────────────────────────────────────────────────────

const CHART_DAYS = 30;

const getChartData = async () => {
  const since = new Date();
  since.setDate(since.getDate() - CHART_DAYS);
  since.setHours(0, 0, 0, 0);

  const [dailyVolume, providerBreakdown, dailyActiveUsers] = await Promise.all([
    Transaction.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: {
        _id: { date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, status: '$status' },
        count: { $sum: 1 },
        volume: { $sum: '$amount' },
      } },
      { $sort: { '_id.date': 1 } },
    ]),

    Transaction.aggregate([
      { $match: { createdAt: { $gte: since }, type: 'wallet_fund', status: 'success' } },
      { $group: { _id: '$meta.provider', count: { $sum: 1 }, volume: { $sum: '$amount' } } },
    ]),

    Transaction.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        users: { $addToSet: '$userId' },
      } },
      { $project: { date: '$_id', count: { $size: '$users' } } },
      { $sort: { date: 1 } },
    ]),
  ]);

  // Collapse the per-status daily buckets into one row per day with
  // success/failed/pending counts and success volume, for a stacked chart.
  const byDate = {};
  for (const { _id, count, volume } of dailyVolume) {
    const d = (byDate[_id.date] ??= { date: _id.date, success: 0, failed: 0, pending: 0, volume: 0 });
    d[_id.status] = (d[_id.status] ?? 0) + count;
    if (_id.status === 'success') d.volume += volume;
  }

  return {
    dailyVolume: Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)),
    providerBreakdown: providerBreakdown.map((p) => ({ provider: p._id ?? 'unknown', count: p.count, volume: p.volume })),
    dailyActiveUsers: dailyActiveUsers.map((d) => ({ date: d.date, count: d.count })),
  };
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
  getFeatureFlagsAdmin,
  updateFeatureFlagsAdmin,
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
  getAuditLog,
  exportTransactionsCsv,
  exportUsersCsv,
  getChartData,
  sendAnnouncement,
  notifyUser,
  getAnnouncements,
  getAidapayOverview,
  getEsimOverview,
  getDojahOverview,
  getEsimPricingSettings,
  updateEsimPricingSettings,
  getDataPlansAdmin,
  setDataPlanPrice,
  removeDataPlanPrice,
  getExamPlansAdmin,
  setExamPlanPrice,
  removeExamPlanPrice,
};
