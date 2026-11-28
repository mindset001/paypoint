const mongoose = require('mongoose');
const Referral = require('../../models/Referral');
const Transaction = require('../../models/Transaction');
const Wallet = require('../../models/Wallet');
const walletService = require('../wallet/wallet.service');
const ledger = require('../../services/ledger.service');
const settings = require('../../services/settings.service');
const otp = require('../../utils/otp');
const notify = require('../notifications/notifications.service');

const BONUS_SETTING_KEY = 'referral_bonus_by_tier';
const DEFAULT_BONUS_BY_TIER = { basic: 10000, standard: 15000, premium: 25000 }; // kobo

const getBonusByTier = async () => {
  const stored = await settings.get(BONUS_SETTING_KEY);
  return { ...DEFAULT_BONUS_BY_TIER, ...(stored || {}) };
};

const getBonusAmountForTier = async (tier) => {
  const byTier = await getBonusByTier();
  return byTier[tier] ?? DEFAULT_BONUS_BY_TIER.basic;
};

const updateBonusByTier = async ({ basic, standard, premium }) => {
  const current = await getBonusByTier();
  const next = {
    basic: basic != null ? Math.round(basic * 100) : current.basic,
    standard: standard != null ? Math.round(standard * 100) : current.standard,
    premium: premium != null ? Math.round(premium * 100) : current.premium,
  };
  await settings.set(BONUS_SETTING_KEY, next);
  return next;
};

// ── Signup bonus — paid to the NEW user themselves for registering with a
// referral code (separate from the bonus above, which pays the referrer
// once the referee makes their first transaction) ──────────────────────

const SIGNUP_BONUS_KEY = 'referral_signup_bonus';
const DEFAULT_SIGNUP_BONUS = 10000; // kobo = ₦100

const getSignupBonus = async () => {
  const stored = await settings.get(SIGNUP_BONUS_KEY);
  return stored ?? DEFAULT_SIGNUP_BONUS;
};

const updateSignupBonus = async (amountNGN) => {
  const kobo = Math.max(0, Math.round(amountNGN * 100));
  await settings.set(SIGNUP_BONUS_KEY, kobo);
  return kobo;
};

// ── Minimum qualifying-purchase amount ─────────────────────────────────
//
// Both bonuses below used to fire on trivially-easy triggers (signup bonus:
// instantly, on registration alone; referrer bonus: on ANY successful VTU
// purchase, even a few naira) — exploited as: register with a referral
// code -> instant signup bonus -> immediately transfer the bonus out to a
// collector account -> withdraw. Confirmed live: 63 accounts farmed this
// way, ₦6,200 paid out, funneled into 4 collector accounts via unguarded
// transfers. Gating BOTH bonuses on the referee's first REAL purchase of a
// meaningful size closes the loop — a fresh wallet has no money to make a
// ₦200+ purchase with until the account owner actually funds it.
const MIN_QUALIFYING_KEY = 'referral_min_qualifying_amount';
const DEFAULT_MIN_QUALIFYING_AMOUNT = 20000; // kobo = ₦200

const getMinQualifyingAmount = async () => {
  const stored = await settings.get(MIN_QUALIFYING_KEY);
  return stored ?? DEFAULT_MIN_QUALIFYING_AMOUNT;
};

const updateMinQualifyingAmount = async (amountNGN) => {
  const kobo = Math.max(0, Math.round(amountNGN * 100));
  await settings.set(MIN_QUALIFYING_KEY, kobo);
  return kobo;
};

// ── Called at signup when a valid referral code was used ──────────────

const createPendingReferral = async (referrerId, refereeId, referralCode) => {
  try {
    await Referral.create({ referrerId, refereeId, referralCode });
  } catch (err) {
    console.error('[referral] failed to create pending referral:', err.message);
  }
};

// ── Called after a VTU purchase succeeds ───────────────────────────────

const creditReferralBonusIfQualifying = async (refereeId, transactionId, attempt = 1) => {
  // Checked BEFORE claiming the pending referral — a too-small purchase
  // (e.g. the very bonus money being farmed, spent on a trivial top-up to
  // "qualify") must not burn the referral's one shot at completing; a
  // later, bigger purchase can still complete it.
  const [qualifyingTx, minAmount] = await Promise.all([
    Transaction.findById(transactionId).select('amount'),
    getMinQualifyingAmount(),
  ]);
  if (!qualifyingTx || qualifyingTx.amount < minAmount) return;

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const referral = await Referral.findOneAndUpdate(
      { refereeId, status: 'pending' },
      { status: 'completed', qualifyingTransactionId: transactionId, completedAt: new Date() },
      { session, new: true }
    );

    if (!referral) {
      await session.abortTransaction();
      return;
    }

    const referrerWallet = await Wallet.findOne({ userId: referral.referrerId }).session(session);
    const bonusAmount = await getBonusAmountForTier(referrerWallet?.tier ?? 'basic');

    const { balanceBefore, balanceAfter, wallet } = await walletService.credit(
      referral.referrerId,
      bonusAmount,
      session
    );

    const ref = otp.generateRef();
    const [tx] = await Transaction.create([{
      reference: ref,
      userId: referral.referrerId,
      walletId: wallet._id,
      type: 'referral_bonus',
      direction: 'credit',
      amount: bonusAmount,
      status: 'success',
      balanceBefore,
      balanceAfter,
      meta: { refereeId, narration: 'Referral bonus' },
      processedAt: new Date(),
    }], { session });

    await ledger.record({
      transactionId: tx._id,
      userId: referral.referrerId,
      walletId: wallet._id,
      entry: 'credit',
      amount: bonusAmount,
      balanceBefore,
      balanceAfter,
      description: 'Referral bonus — referee completed first transaction',
    }, session);

    referral.bonusAmount = bonusAmount;
    await referral.save({ session });

    // Referee's own signup bonus — moved here from instant-at-registration
    // (see the comment above getMinQualifyingAmount). Same gate as the
    // referrer's bonus: only pays out once a real qualifying purchase lands.
    const signupBonusAmount = await getSignupBonus();
    let signupTx = null;
    if (signupBonusAmount > 0) {
      const { balanceBefore: refBefore, balanceAfter: refAfter, wallet: refWallet } =
        await walletService.credit(refereeId, signupBonusAmount, session);

      const signupRef = otp.generateRef();
      [signupTx] = await Transaction.create([{
        reference: signupRef,
        userId: refereeId,
        walletId: refWallet._id,
        type: 'signup_bonus',
        direction: 'credit',
        amount: signupBonusAmount,
        status: 'success',
        balanceBefore: refBefore,
        balanceAfter: refAfter,
        meta: { narration: 'Signup bonus — unlocked after your first qualifying purchase' },
        processedAt: new Date(),
      }], { session });

      await ledger.record({
        transactionId: signupTx._id,
        userId: refereeId,
        walletId: refWallet._id,
        entry: 'credit',
        amount: signupBonusAmount,
        balanceBefore: refBefore,
        balanceAfter: refAfter,
        description: 'Signup bonus — unlocked after first qualifying purchase',
      }, session);
    }

    await session.commitTransaction();

    notify.createNotification(referral.referrerId, {
      title: 'Referral Bonus 🎉',
      body: `You earned ₦${(bonusAmount / 100).toLocaleString()} because your referral made their first transaction.`,
      type: 'wallet',
      meta: { referralId: referral._id },
    });
    if (signupTx) {
      notify.createNotification(refereeId, {
        title: 'Welcome Bonus Unlocked 🎉',
        body: `You earned ₦${(signupBonusAmount / 100).toLocaleString()} for completing your first purchase!`,
        type: 'wallet',
      });
    }
  } catch (err) {
    await session.abortTransaction();
    if (err.errorLabels?.includes('TransientTransactionError') && attempt < 3) {
      return creditReferralBonusIfQualifying(refereeId, transactionId, attempt + 1);
    }
    throw err;
  } finally {
    session.endSession();
  }
};

// ── User-facing reads ───────────────────────────────────────────────────

const getStats = async (userId) => {
  const User = require('../../models/User');
  const user = await User.findById(userId).select('referralCode');

  const [totalReferred, completed, pending, earnedAgg] = await Promise.all([
    Referral.countDocuments({ referrerId: userId }),
    Referral.countDocuments({ referrerId: userId, status: 'completed' }),
    Referral.countDocuments({ referrerId: userId, status: 'pending' }),
    Referral.aggregate([
      { $match: { referrerId: new mongoose.Types.ObjectId(userId), status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$bonusAmount' } } },
    ]),
  ]);

  const totalEarnedKobo = earnedAgg[0]?.total ?? 0;
  const signupBonusKobo = await getSignupBonus();

  return {
    referralCode: user?.referralCode ?? null,
    totalReferred,
    completed,
    pending,
    totalEarnedNGN: totalEarnedKobo / 100,
    signupBonusNGN: signupBonusKobo / 100,
  };
};

const getHistory = async (userId, { page = 1, limit = 20 } = {}) => {
  const query = { referrerId: userId };
  const skip = (page - 1) * limit;
  const [referrals, total] = await Promise.all([
    Referral.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('refereeId', 'firstName lastName'),
    Referral.countDocuments(query),
  ]);
  return { referrals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

module.exports = {
  createPendingReferral,
  getBonusAmountForTier,
  getBonusByTier,
  updateBonusByTier,
  getSignupBonus,
  updateSignupBonus,
  getMinQualifyingAmount,
  updateMinQualifyingAmount,
  creditReferralBonusIfQualifying,
  getStats,
  getHistory,
};
