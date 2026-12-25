// An agent's own earnings: cashback and bonuses credited to them, and what
// they have bought. Only money that is recorded as a transaction — what they
// earn by selling on outside the app isn't visible here.
const Transaction = require('../../models/Transaction');
const User = require('../../models/User');
const agentMarkup = require('../../utils/agentMarkup');

const DAY_MS = 24 * 60 * 60 * 1000;
const WAT_OFFSET_MS = 60 * 60 * 1000; // Nigeria is UTC+1 all year
const PURCHASES = ['airtime', 'data', 'bulk_airtime', 'bulk_data', 'cable', 'electricity', 'exam', 'esim'];
const BONUSES = ['referral_bonus', 'signup_bonus'];

// Midnight in Nigeria, as a UTC instant.
const startOfToday = (now) => new Date(Math.floor((now.getTime() + WAT_OFFSET_MS) / DAY_MS) * DAY_MS - WAT_OFFSET_MS);

const empty = () => ({ today: 0, last7Days: 0, last30Days: 0, allTime: 0 });

const getEarnings = async (userId, now = new Date()) => {
  const today = startOfToday(now);
  const week = new Date(today.getTime() - 6 * DAY_MS);
  const month = new Date(today.getTime() - 29 * DAY_MS);
  // One pass: each transaction adds to every window it falls in.
  const within = (from) => ({ $cond: [{ $gte: ['$createdAt', from] }, 1, 0] });
  const amountIn = (from) => ({ $cond: [{ $gte: ['$createdAt', from] }, '$amount', 0] });

  const rows = await Transaction.aggregate([
    { $match: { userId, status: 'success', type: { $in: ['cashback', ...BONUSES, ...PURCHASES] } } },
    { $addFields: { kind: { $switch: { branches: [
      { case: { $eq: ['$type', 'cashback'] }, then: 'cashback' },
      { case: { $in: ['$type', BONUSES] }, then: 'bonuses' },
    ], default: 'purchases' } } } },
    { $group: {
      _id: '$kind',
      today: { $sum: amountIn(today) }, last7Days: { $sum: amountIn(week) }, last30Days: { $sum: amountIn(month) }, allTime: { $sum: '$amount' },
      countToday: { $sum: within(today) }, count7Days: { $sum: within(week) }, count30Days: { $sum: within(month) }, countAll: { $sum: 1 },
    } },
  ]);
  const kind = (name) => rows.find((r) => r._id === name);
  const amounts = (r) => (r ? { today: r.today, last7Days: r.last7Days, last30Days: r.last30Days, allTime: r.allTime } : empty());

  const recentCashback = await Transaction.find({ userId, type: 'cashback', status: 'success' })
    .sort({ createdAt: -1 }).limit(10).select('amount createdAt').lean();

  const p = kind('purchases');
  return {
    cashbackKobo: amounts(kind('cashback')),
    bonusesKobo: amounts(kind('bonuses')),
    purchasesKobo: amounts(p),
    purchaseCount: p
      ? { today: p.countToday, last7Days: p.count7Days, last30Days: p.count30Days, allTime: p.countAll }
      : empty(),
    recentCashback: recentCashback.map((t) => ({ amountKobo: t.amount, createdAt: t.createdAt })),
  };
};

// ── Selling: markup settings and the sales they have produced ─────────

const getMarkups = async (userId) => {
  const user = await User.findById(userId).select('agentMarkups').lean();
  return { markups: user?.agentMarkups ?? {}, limits: agentMarkup.LIMITS };
};

const setMarkups = async (userId, input) => {
  const markups = agentMarkup.clean(input);
  await User.updateOne({ _id: userId }, { $set: { agentMarkups: markups } });
  return { markups, limits: agentMarkup.LIMITS };
};

// Sales with a markup, newest first, plus totals: what customers were charged,
// what the agent paid Paycen, and the difference.
const getSales = async (userId, now = new Date()) => {
  const today = startOfToday(now);
  const week = new Date(today.getTime() - 6 * DAY_MS);
  const month = new Date(today.getTime() - 29 * DAY_MS);
  const match = { userId, status: 'success', 'meta.agentMarkup': { $gt: 0 } };
  const bucket = (from) => ({ $cond: [{ $gte: ['$createdAt', from] }, 1, 0] });
  const profitIn = (from) => ({ $cond: [{ $gte: ['$createdAt', from] }, '$meta.agentMarkup', 0] });

  const [[totals], recent] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      { $group: {
        _id: null,
        salesAll: { $sum: 1 }, sales30: { $sum: bucket(month) }, sales7: { $sum: bucket(week) }, salesToday: { $sum: bucket(today) },
        profitAll: { $sum: '$meta.agentMarkup' }, profit30: { $sum: profitIn(month) }, profit7: { $sum: profitIn(week) }, profitToday: { $sum: profitIn(today) },
        costAll: { $sum: '$amount' },
      } },
    ]),
    Transaction.find(match).sort({ createdAt: -1 }).limit(25)
      .select('reference type amount createdAt meta.agentMarkup meta.phone meta.meterNumber meta.smartcardNumber meta.recipients meta.network').lean(),
  ]);

  const t = totals ?? {};
  return {
    sales: { today: t.salesToday ?? 0, last7Days: t.sales7 ?? 0, last30Days: t.sales30 ?? 0, allTime: t.salesAll ?? 0 },
    profitKobo: { today: t.profitToday ?? 0, last7Days: t.profit7 ?? 0, last30Days: t.profit30 ?? 0, allTime: t.profitAll ?? 0 },
    paidToPaycenKobo: t.costAll ?? 0,
    chargedToCustomersKobo: (t.costAll ?? 0) + (t.profitAll ?? 0),
    recent: recent.map((r) => ({
      reference: r.reference,
      type: r.type,
      createdAt: r.createdAt,
      costKobo: r.amount,
      chargeKobo: r.amount + r.meta.agentMarkup,
      profitKobo: r.meta.agentMarkup,
      // Bulk sales cover several numbers.
      recipient: r.meta.phone ?? r.meta.meterNumber ?? r.meta.smartcardNumber
        ?? (r.meta.recipients ? `${r.meta.recipients.length} numbers` : null),
    })),
  };
};

module.exports = { getEarnings, startOfToday, getMarkups, setMarkups, getSales };
