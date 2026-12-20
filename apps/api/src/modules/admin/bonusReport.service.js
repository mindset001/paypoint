// Spots referral and bonus abuse: accounts that refer lots of look-alike
// accounts, and accounts that collect transfers from many others.
const Referral = require('../../models/Referral');
const Transaction = require('../../models/Transaction');
const User = require('../../models/User');

const DAY_MS = 24 * 60 * 60 * 1000;
const SAME_IP_LIMIT = 3;
const BURST_LIMIT = 5;       // this many referees inside 24 hours
const COLLECTOR_SENDERS = 3; // this many different senders in 30 days

// Warning signs about one referrer's referees. Pure, so it is easy to test.
const flagsFor = (referees) => {
  const flags = [];
  const perIp = new Map();
  for (const r of referees) if (r.registrationIp) perIp.set(r.registrationIp, (perIp.get(r.registrationIp) ?? 0) + 1);
  const sameIp = Math.max(0, ...perIp.values());
  if (sameIp >= SAME_IP_LIMIT) flags.push(`${sameIp} referees signed up from one network`);

  if (referees.length >= SAME_IP_LIMIT && referees.every((r) => !r.verified)) flags.push('none of the referees is ID-verified');

  const times = referees.map((r) => new Date(r.createdAt).getTime()).sort((a, b) => a - b);
  for (let i = 0; i + BURST_LIMIT - 1 < times.length; i++) {
    if (times[i + BURST_LIMIT - 1] - times[i] <= DAY_MS) {
      flags.push(`${BURST_LIMIT}+ referees created within 24 hours`);
      break;
    }
  }
  return flags;
};

const totalOf = async (type) => {
  const [row] = await Transaction.aggregate([
    { $match: { type, direction: 'credit', status: 'success' } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  return { totalKobo: row?.total ?? 0, count: row?.count ?? 0 };
};

const getBonusReport = async () => {
  const [byStatus, referralBonus, signupBonus, cashback, grouped, collectors] = await Promise.all([
    Referral.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    totalOf('referral_bonus'),
    totalOf('signup_bonus'),
    totalOf('cashback'),
    Referral.aggregate([
      { $group: { _id: '$referrerId', referred: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, bonusKobo: { $sum: { $ifNull: ['$bonusAmount', 0] } }, refereeIds: { $push: '$refereeId' } } },
      { $sort: { referred: -1 } },
      { $limit: 25 },
    ]),
    Transaction.aggregate([
      { $match: { type: 'wallet_transfer_credit', status: 'success', createdAt: { $gte: new Date(Date.now() - 30 * DAY_MS) } } },
      { $group: { _id: '$userId', totalKobo: { $sum: '$amount' }, transfers: { $sum: 1 }, senders: { $addToSet: '$meta.counterpartyUserId' } } },
      { $addFields: { senderCount: { $size: '$senders' } } },
      { $match: { senderCount: { $gte: COLLECTOR_SENDERS } } },
      { $sort: { totalKobo: -1 } },
      { $limit: 15 },
      { $project: { totalKobo: 1, transfers: 1, senderCount: 1 } },
    ]),
  ]);

  const referees = await User.find({ _id: { $in: grouped.flatMap((g) => g.refereeIds) } })
    .select('registrationIp createdAt kyc.verifiedAt').lean();
  const refereeById = new Map(referees.map((u) => [String(u._id), {
    registrationIp: u.registrationIp, createdAt: u.createdAt, verified: !!u.kyc?.verifiedAt,
  }]));

  const people = await User.find({ _id: { $in: [...grouped.map((g) => g._id), ...collectors.map((c) => c._id)] } })
    .select('firstName lastName phone.number status').lean();
  const personById = new Map(people.map((u) => [String(u._id), {
    name: `${u.firstName} ${u.lastName}`, phone: u.phone?.number ?? null, status: u.status,
  }]));

  const withdrawn = collectors.length
    ? await Transaction.aggregate([
      { $match: { type: 'withdrawal', status: { $in: ['pending', 'success'] }, userId: { $in: collectors.map((c) => c._id) } } },
      { $group: { _id: '$userId', total: { $sum: '$amount' } } },
    ])
    : [];
  const withdrawnBy = new Map(withdrawn.map((w) => [String(w._id), w.total]));

  const statusCount = (s) => byStatus.find((r) => r._id === s)?.count ?? 0;
  return {
    summary: {
      referrals: statusCount('pending') + statusCount('completed'),
      completed: statusCount('completed'),
      referralBonus, signupBonus, cashback,
    },
    referrers: grouped.map((g) => ({
      _id: g._id,
      ...personById.get(String(g._id)),
      referred: g.referred,
      completed: g.completed,
      bonusKobo: g.bonusKobo,
      flags: flagsFor(g.refereeIds.map((id) => refereeById.get(String(id))).filter(Boolean)),
    })),
    collectors: collectors.map((c) => ({
      _id: c._id,
      ...personById.get(String(c._id)),
      totalKobo: c.totalKobo,
      transfers: c.transfers,
      senders: c.senderCount,
      withdrawnKobo: withdrawnBy.get(String(c._id)) ?? 0,
    })),
  };
};

module.exports = { getBonusReport, flagsFor };
