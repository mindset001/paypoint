const User = require('../models/User');
const Wallet = require('../models/Wallet');
const SavingsLock = require('../models/SavingsLock');
const AjoPlan = require('../models/AjoPlan');
const BankAccount = require('../models/BankAccount');
const Notification = require('../models/Notification');
const FaceReference = require('../models/FaceReference');
const sessions = require('./session.service');

const GRACE_DAYS = 7;
const GRACE_MS = GRACE_DAYS * 24 * 60 * 60 * 1000;

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

// Money or commitments still tied to the account. Deletion is refused (and
// re-checked again at purge time) rather than silently forfeiting them.
const findBlockers = async (userId) => {
  const blockers = [];
  const wallet = await Wallet.findOne({ userId });
  if (wallet && (wallet.balance > 0 || wallet.frozenAmount > 0)) {
    blockers.push('Your wallet still has funds. Withdraw or spend your balance first.');
  }
  if (await SavingsLock.exists({ userId, status: 'active' })) {
    blockers.push('You have an active savings lock. Wait for it to mature and withdraw it first.');
  }
  const inAjo = await AjoPlan.exists({
    status: { $in: ['forming', 'active'] },
    $or: [{ creatorId: userId }, { 'members.userId': userId }],
  });
  if (inAjo) blockers.push('You are part of an Ajo plan that has not finished yet.');
  return blockers;
};

const requestDeletion = async (userId, { password, pin } = {}) => {
  const user = await User.findById(userId).select('+passwordHash +pinHash');
  if (!user || user.deletedAt) throw fail('User not found', 404);
  if (!['customer', 'agent', 'sub_agent'].includes(user.role)) {
    throw fail('Staff accounts cannot be deleted from the app. Contact support.', 403);
  }
  if (user.deletion?.scheduledFor) {
    return { scheduledFor: user.deletion.scheduledFor };
  }

  // Re-authenticate: a stolen session shouldn't be able to schedule this.
  // Password accounts need the password; Google/Apple accounts (no password)
  // need their PIN if they've set one.
  if (user.passwordHash) {
    if (!password || !(await user.comparePassword(password))) throw fail('Password is incorrect');
  } else if (user.pinHash) {
    if (!pin || !(await user.comparePin(pin))) throw fail('PIN is incorrect');
  }

  const blockers = await findBlockers(userId);
  if (blockers.length) throw fail(blockers[0]);

  const now = new Date();
  user.deletion = { requestedAt: now, scheduledFor: new Date(now.getTime() + GRACE_MS) };
  await user.save();
  return { scheduledFor: user.deletion.scheduledFor };
};

const cancelDeletion = async (userId) => {
  const user = await User.findById(userId);
  if (!user || user.deletedAt) throw fail('User not found', 404);
  user.deletion = undefined;
  await user.save();
  return { message: 'Account deletion cancelled' };
};

// Erases personal data but keeps the User/Wallet rows so Transaction and
// Ledger records (kept for financial record-keeping) still resolve.
const anonymize = async (user) => {
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        firstName: 'Deleted',
        lastName: 'User',
        'email.address': `deleted+${user._id}@deleted.invalid`,
        'email.verified': false,
        status: 'suspended',
        twoFactorEnabled: false,
        deletedAt: new Date(),
      },
      $unset: {
        'phone.number': '',
        'phone.verified': '',
        'phone.verifiedAt': '',
        'email.verifiedAt': '',
        googleId: '',
        appleId: '',
        passwordHash: '',
        pinHash: '',
        kyc: '',
        avatar: '',
        lastLoginIp: '',
        lastLoginAt: '',
        registrationIp: '',
        deletion: '',
      },
    }
  );
  await BankAccount.deleteMany({ userId: user._id });
  await Notification.deleteMany({ userId: user._id });
  await FaceReference.deleteOne({ userId: user._id });
  await sessions.revokeAll(user._id);
};

const purgeDue = async () => {
  const due = await User.find({ 'deletion.scheduledFor': { $lte: new Date() }, deletedAt: { $exists: false } });
  for (const user of due) {
    // eslint-disable-next-line no-await-in-loop
    const blockers = await findBlockers(user._id);
    if (blockers.length) {
      // Funds arrived (or a commitment started) during the grace period —
      // don't erase an account that still holds money; cancel instead.
      // eslint-disable-next-line no-await-in-loop
      await User.updateOne({ _id: user._id }, { $unset: { deletion: '' } });
      console.warn(`[account-deletion] cancelled for ${user._id}: ${blockers[0]}`);
      continue;
    }
    // eslint-disable-next-line no-await-in-loop
    await anonymize(user);
    console.log(`[account-deletion] anonymized ${user._id}`);
  }
};

module.exports = { requestDeletion, cancelDeletion, purgeDue, findBlockers, GRACE_DAYS };
