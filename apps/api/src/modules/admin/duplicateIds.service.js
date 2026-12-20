// NINs and BVNs that more than one account has submitted. New submissions are
// refused (auth.service.js#submitKyc); this finds the ones from before that.
const User = require('../../models/User');

const mask = (value) => `${'•'.repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;

const groupsFor = async (field, label) => {
  const rows = await User.aggregate([
    { $match: { [`kyc.${field}`]: { $type: 'string' } } },
    { $group: {
      _id: `$kyc.${field}`,
      count: { $sum: 1 },
      accounts: { $push: {
        _id: '$_id', firstName: '$firstName', lastName: '$lastName', phone: '$phone.number',
        status: '$status', verifiedAt: '$kyc.verifiedAt', createdAt: '$createdAt',
      } },
    } },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } },
  ]);
  return rows.map((row) => ({
    type: label,
    masked: mask(row._id),
    accounts: row.accounts.map((a) => ({
      _id: a._id,
      name: `${a.firstName} ${a.lastName}`,
      phone: a.phone ?? null,
      status: a.status,
      verified: !!a.verifiedAt,
      createdAt: a.createdAt,
    })),
  }));
};

const getDuplicateIds = async () => {
  const [nin, bvn] = await Promise.all([groupsFor('nin', 'NIN'), groupsFor('bvn', 'BVN')]);
  return { groups: [...nin, ...bvn] };
};

module.exports = { getDuplicateIds };
