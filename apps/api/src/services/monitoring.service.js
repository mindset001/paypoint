// Quiet background watch: odd-activity alerts and a morning summary, both to
// admins and finance. Runs on a timer (see server.js).
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const settings = require('./settings.service');
const adminAlert = require('./adminAlert.service');
const moneyCheck = require('../modules/admin/moneyCheck.service');

const HOUR_MS = 60 * 60 * 1000;
const COOLDOWN_MS = 6 * HOUR_MS;      // same alert at most every 6 hours
const SUMMARY_HOUR_UTC = 6;           // 07:00 in Nigeria
const ALERTS_KEY = 'monitor_alert_sent';
const SUMMARY_KEY = 'monitor_summary_sent';

const LIMITS = { failedPerHour: 10, stuckMinutes: 30, stuckCount: 5, signupsPerHour: 20 };
const SPENDING = ['airtime', 'data', 'bulk_airtime', 'bulk_data', 'cable', 'electricity', 'exam', 'esim'];

const naira = (kobo) => `₦${(kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

// ── Odd-activity checks ────────────────────────────────────────────────
// Each returns a message when something needs a look, otherwise null.
const checks = [
  {
    rule: 'failed-spike',
    title: 'Many failed transactions',
    run: async (since) => {
      const n = await Transaction.countDocuments({ status: 'failed', createdAt: { $gte: since } });
      return n >= LIMITS.failedPerHour ? `${n} transactions failed in the last hour. A provider may be down or out of balance.` : null;
    },
  },
  {
    rule: 'stuck-pending',
    title: 'Transactions stuck pending',
    run: async () => {
      const n = await Transaction.countDocuments({
        status: 'pending', type: { $in: SPENDING },
        createdAt: { $lt: new Date(Date.now() - LIMITS.stuckMinutes * 60 * 1000) },
      });
      return n >= LIMITS.stuckCount ? `${n} purchases have been pending for over ${LIMITS.stuckMinutes} minutes. See Admin → Reconciliation.` : null;
    },
  },
  {
    rule: 'pin-lockouts',
    title: 'Accounts locked after wrong PINs',
    run: async () => {
      const n = await User.countDocuments({ pinLockedUntil: { $gt: new Date() } });
      return n > 0 ? `${n} account${n === 1 ? ' is' : 's are'} locked after repeated wrong PINs. Someone may be guessing.` : null;
    },
  },
  {
    rule: 'signup-surge',
    title: 'Unusual number of sign-ups',
    run: async (since) => {
      const n = await User.countDocuments({ createdAt: { $gte: since } });
      return n >= LIMITS.signupsPerHour ? `${n} accounts were created in the last hour. Check Referrals & Bonuses for farming.` : null;
    },
  },
  {
    rule: 'ajo-overpaid',
    title: 'Ajo paid out more than it collected',
    run: async () => {
      const { ajoPaidOverKobo } = await moneyCheck.getMoneyCheck();
      return ajoPaidOverKobo > 0 ? `Ajo plans have paid out ${naira(ajoPaidOverKobo)} more than was collected. See Admin → Money Check.` : null;
    },
  },
];

const runChecks = async (now = new Date()) => {
  const since = new Date(now.getTime() - HOUR_MS);
  const sent = await settings.get(ALERTS_KEY, {});
  const fired = [];

  for (const { rule, title, run } of checks) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const message = await run(since);
      if (!message) continue;
      if (sent[rule] && now - new Date(sent[rule]) < COOLDOWN_MS) continue;
      // eslint-disable-next-line no-await-in-loop
      await adminAlert.alertAdmins({ title, body: message, meta: { monitor: rule } });
      sent[rule] = now.toISOString();
      fired.push(rule);
    } catch (err) {
      console.error(`[monitor] ${rule} check failed:`, err.message);
    }
  }
  if (fired.length) await settings.set(ALERTS_KEY, sent);
  return fired;
};

// ── Morning summary ────────────────────────────────────────────────────
const buildSummary = async (now = new Date()) => {
  const since = new Date(now.getTime() - 24 * HOUR_MS);
  const [newUsers, [bought], [funded], failed, stuck, [withdrawals], pendingKyc, money] = await Promise.all([
    User.countDocuments({ createdAt: { $gte: since } }),
    Transaction.aggregate([
      { $match: { status: 'success', type: { $in: SPENDING }, createdAt: { $gte: since } } },
      { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: '$amount' }, margin: { $sum: { $ifNull: ['$meta.marginAmount', 0] } } } },
    ]),
    Transaction.aggregate([
      { $match: { status: 'success', type: 'wallet_fund', createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Transaction.countDocuments({ status: 'failed', createdAt: { $gte: since } }),
    Transaction.countDocuments({ status: 'pending', type: { $in: SPENDING }, createdAt: { $lt: new Date(now.getTime() - LIMITS.stuckMinutes * 60 * 1000) } }),
    Transaction.aggregate([
      { $match: { type: 'withdrawal', status: 'pending' } },
      { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } },
    ]),
    User.countDocuments({ status: 'pending_kyc' }),
    moneyCheck.getMoneyCheck().catch(() => null),
  ]);

  const lines = [
    `New users: ${newUsers}`,
    `Wallet funding: ${naira(funded?.total ?? 0)}`,
    `Purchases: ${bought?.count ?? 0} worth ${naira(bought?.volume ?? 0)}, margin ${naira(bought?.margin ?? 0)}`,
    `Failed: ${failed} · Stuck pending: ${stuck}`,
    `Withdrawals waiting for you: ${withdrawals?.count ?? 0}${withdrawals ? ` (${naira(withdrawals.total)})` : ''}`,
    `KYC waiting for review: ${pendingKyc}`,
  ];
  if (money?.differenceKobo != null) {
    lines.push(`Money check: ${money.differenceKobo < 0 ? 'SHORT by' : 'surplus of'} ${naira(Math.abs(money.differenceKobo))} (update your balances first)`);
  } else {
    lines.push('Money check: enter your balances in Admin → Money Check');
  }
  if (money?.ajoPaidOverKobo > 0) lines.push(`WARNING: Ajo paid out ${naira(money.ajoPaidOverKobo)} more than it collected`);
  return lines;
};

// Once a day, from 07:00 Nigerian time; a late start still sends it that day.
const sendDailySummary = async (now = new Date()) => {
  const today = now.toISOString().slice(0, 10);
  if (now.getUTCHours() < SUMMARY_HOUR_UTC || (await settings.get(SUMMARY_KEY, null)) === today) return false;
  // Marked first, so two overlapping runs can't both send it.
  await settings.set(SUMMARY_KEY, today);
  const lines = await buildSummary(now);
  await adminAlert.alertAdmins({ title: 'Paycen daily summary', body: lines.join('<br>'), inApp: false });
  return true;
};

const tick = async () => {
  await runChecks();
  await sendDailySummary();
};

module.exports = { tick, runChecks, sendDailySummary, buildSummary, LIMITS };
