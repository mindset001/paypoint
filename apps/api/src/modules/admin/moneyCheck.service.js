// What Paycen owes users against the money it holds.
const Wallet = require('../../models/Wallet');
const SavingsLock = require('../../models/SavingsLock');
const AjoContribution = require('../../models/AjoContribution');
const AjoPayout = require('../../models/AjoPayout');
const Transaction = require('../../models/Transaction');
const User = require('../../models/User');
const settings = require('../../services/settings.service');
const AidaPay = require('../../providers/aidapay/aidapay.client');

// Cash that can be used to pay users. Entered by an admin from each dashboard
// or bank statement.
const ACCOUNTS = ['bank', 'paystack', 'flutterwave', 'monnify'];
const HELD_KEY = 'money_held';

const total = async (Model, match, expression) => {
  const [row] = await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: expression } } }]);
  return row?.total ?? 0;
};

const byPlan = (Model) => Model.aggregate([
  { $match: { status: 'paid' } },
  { $group: { _id: '$planId', total: { $sum: '$amountKobo' } } },
]);

// Per Ajo plan: money collected but not yet paid out is owed to members.
// Paying out more than was collected is a loss, and is reported.
const ajoPosition = async () => {
  const [collected, paid] = await Promise.all([byPlan(AjoContribution), byPlan(AjoPayout)]);
  const inBy = new Map(collected.map((r) => [String(r._id), r.total]));
  let paidOverKobo = 0;
  const over = [];
  for (const row of paid) {
    const excess = row.total - (inBy.get(String(row._id)) ?? 0);
    if (excess > 0) {
      paidOverKobo += excess;
      over.push({ planId: row._id, excess });
    }
    inBy.set(String(row._id), Math.max(0, -excess));
  }
  const heldKobo = [...inBy.values()].reduce((a, b) => a + b, 0);

  const payouts = over.length
    ? await AjoPayout.find({ planId: { $in: over.map((o) => o.planId) } }).select('planId recipientUserId').lean()
    : [];
  const users = await User.find({ _id: { $in: payouts.map((p) => p.recipientUserId) } }).select('firstName lastName').lean();
  const names = new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
  const overpaid = over.map(({ planId, excess }) => ({
    planId,
    excessKobo: excess,
    recipients: [...new Set(payouts.filter((p) => String(p.planId) === String(planId)).map((p) => String(p.recipientUserId)))]
      .map((id) => ({ _id: id, name: names.get(id) ?? 'Unknown user' })),
  }));
  return { heldKobo, paidOverKobo, overpaid };
};

const aidapayKobo = async () => {
  try {
    const res = await AidaPay.getAccountInfo();
    return Math.round(Number(res.data?.data?.balance ?? 0) * 100);
  } catch {
    return null; // shown as unavailable rather than as zero
  }
};

const getMoneyCheck = async () => {
  const [wallets, savings, withdrawals, ajo, held, aidapay] = await Promise.all([
    total(Wallet, {}, { $add: ['$balance', { $ifNull: ['$frozenAmount', 0] }] }),
    total(SavingsLock, { status: 'active' }, '$amount'),
    // Already taken from the wallet but not yet in the user's bank.
    total(Transaction, { type: 'withdrawal', status: 'pending' }, '$amount'),
    ajoPosition(),
    settings.get(HELD_KEY, null),
    aidapayKobo(),
  ]);

  const owed = { wallets, savings, ajo: ajo.heldKobo, withdrawals };
  const owedKobo = wallets + savings + ajo.heldKobo + withdrawals;
  const cashKobo = held ? ACCOUNTS.reduce((n, a) => n + (held[a] ?? 0), 0) : null;

  return {
    owed,
    owedKobo,
    held: held ?? null,
    cashKobo,
    differenceKobo: cashKobo === null ? null : cashKobo - owedKobo,
    aidapayKobo: aidapay,
    ajoPaidOverKobo: ajo.paidOverKobo,
    ajoOverpaid: ajo.overpaid,
  };
};

const setHeld = async (input = {}) => {
  const held = { updatedAt: new Date().toISOString() };
  for (const account of ACCOUNTS) {
    const kobo = Math.round(Number(input[account] ?? 0) * 100);
    if (!Number.isFinite(kobo) || kobo < 0) {
      throw Object.assign(new Error('Balances must be zero or more'), { statusCode: 400 });
    }
    held[account] = kobo;
  }
  return settings.set(HELD_KEY, held);
};

module.exports = { getMoneyCheck, setHeld, ACCOUNTS };
