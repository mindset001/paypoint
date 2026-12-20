// One search box for support: finds users and transactions from whatever the
// customer quotes — a name, phone, email, referral code or transaction reference.
const User = require('../../models/User');
const Transaction = require('../../models/Transaction');
const escapeRegex = require('../../utils/escapeRegex');
const { phoneVariants } = require('../../utils/phone');

const LIMIT = 10;
const MIN_LENGTH = 3;

const search = async (input) => {
  const q = String(input ?? '').trim().slice(0, 60);
  if (q.length < MIN_LENGTH) {
    throw Object.assign(new Error(`Type at least ${MIN_LENGTH} characters`), { statusCode: 400 });
  }
  const re = new RegExp(escapeRegex(q), 'i');
  const digits = q.replace(/\D/g, '');
  const [first, ...rest] = q.split(/\s+/);

  const userMatches = [
    { firstName: re }, { lastName: re }, { 'email.address': re }, { referralCode: new RegExp(`^${escapeRegex(q)}$`, 'i') },
  ];
  if (digits.length >= MIN_LENGTH) userMatches.push({ 'phone.number': new RegExp(escapeRegex(digits.replace(/^0/, '')), 'i') });
  if (/^\+?[0-9]{10,14}$/.test(q)) userMatches.push({ 'phone.number': { $in: phoneVariants(q) } });
  // "Ada Obi": first and last name together.
  if (rest.length) userMatches.push({ firstName: new RegExp(`^${escapeRegex(first)}$`, 'i'), lastName: new RegExp(escapeRegex(rest.join(' ')), 'i') });

  // Exact matches only: references and recipient details are identifiers, not words.
  const txMatches = [
    { reference: q }, { reference: q.toUpperCase() }, { providerReference: q },
    { 'meta.phone': q }, { 'meta.accountNumber': q }, { 'meta.smartcardNumber': q }, { 'meta.meterNumber': q },
  ];
  if (digits.length >= 10 && digits !== q) txMatches.push({ 'meta.phone': digits });

  const [users, transactions] = await Promise.all([
    User.find({ $or: userMatches })
      .sort({ createdAt: -1 }).limit(LIMIT)
      .select('firstName lastName email.address phone.number role status referralCode createdAt').lean(),
    Transaction.find({ $or: txMatches })
      .sort({ createdAt: -1 }).limit(LIMIT)
      .populate('userId', 'firstName lastName')
      .select('reference type direction amount status createdAt userId failureReason').lean(),
  ]);

  return {
    users: users.map((u) => ({
      _id: u._id,
      name: `${u.firstName} ${u.lastName}`,
      email: u.email?.address ?? null,
      phone: u.phone?.number ?? null,
      role: u.role,
      status: u.status,
      referralCode: u.referralCode,
      createdAt: u.createdAt,
    })),
    transactions: transactions.map((t) => ({
      _id: t._id,
      reference: t.reference,
      type: t.type,
      direction: t.direction,
      amountKobo: t.amount,
      status: t.status,
      failureReason: t.failureReason ?? null,
      createdAt: t.createdAt,
      user: t.userId ? { _id: t.userId._id, name: `${t.userId.firstName} ${t.userId.lastName}` } : null,
    })),
  };
};

module.exports = { search };
