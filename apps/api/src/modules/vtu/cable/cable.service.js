const mongoose = require('mongoose');
const AidaPay = require('../../../providers/aidapay/aidapay.client');
const walletService = require('../../wallet/wallet.service');
const ledger = require('../../../services/ledger.service');
const fraud = require('../../../services/fraud.service');
const Transaction = require('../../../models/Transaction');
const otp = require('../../../utils/otp');
const referralService = require('../../referral/referral.service');
const cashbackService = require('../../../services/cashback.service');
const pricing = require('../../../services/pricing.service');
const availability = require('../../../services/aidapayAvailability.service');

const PROVIDERS = ['DSTV', 'GOTV', 'STARTIMES'];

// Live-filtered against AidaPay's current cable-tv-subscription provider
// list — same reasoning as airtime's getAvailableNetworks.
const getAvailableProviders = async () => {
  const providers = await availability.getProviders(AidaPay.SLUGS.cable);
  const live = new Set(providers.map((p) => p.provider_name?.toLowerCase()));
  return PROVIDERS.filter((p) => live.has(p.toLowerCase()));
};

const getPlans = async (provider, user) => {
  const providerCode = await AidaPay.resolveProviderCode(AidaPay.SLUGS.cable, provider);
  const result = await AidaPay.getPackages(providerCode);
  const packages = result.data?.data ?? [];
  return packages.map((p) => ({
    planCode: p.package_api_code,
    name: p.package_name,
    amount: pricing.priceFor(Number(p.package_amount), user),
  }));
};

// Never trust a client-supplied amount for what to charge — look up the
// package's real AidaPay price directly.
const getRawPackagePrice = async (providerCode, planCode) => {
  const result = await AidaPay.getPackages(providerCode);
  const pkg = (result.data?.data ?? []).find((p) => p.package_api_code === planCode);
  if (!pkg) throw Object.assign(new Error('Plan not found'), { statusCode: 404 });
  return Number(pkg.package_amount);
};

const verifySmartcard = async (provider, smartcardNumber) => {
  const providerCode = await AidaPay.resolveProviderCode(AidaPay.SLUGS.cable, provider);
  const { name } = await AidaPay.verifyRecipient(providerCode, smartcardNumber);
  return { name, currentPackage: '' };
};

const subscribe = async (userId, { provider, smartcardNumber, planCode, pin }) => {
  const User = require('../../../models/User');
  const user = await User.findById(userId).select('+pinHash');
  if (!await user.comparePin(pin)) throw Object.assign(new Error('Invalid PIN'), { statusCode: 403 });

  const providerCode = await AidaPay.resolveProviderCode(AidaPay.SLUGS.cable, provider);
  const rawAmount = await getRawPackagePrice(providerCode, planCode);
  const chargedAmount = pricing.priceFor(rawAmount, user);
  const amountKobo = Math.round(chargedAmount * 100);
  await fraud.checkVelocity(userId);

  const session = await mongoose.startSession();
  session.startTransaction();
  let tx;
  try {
    const { balanceBefore, balanceAfter, wallet } = await walletService.debit(userId, amountKobo, session);
    const ref = otp.generateRef();
    [tx] = await Transaction.create([{ reference: ref, userId, walletId: wallet._id, type: 'cable', direction: 'debit', amount: amountKobo, status: 'pending', balanceBefore, balanceAfter, meta: { cableProvider: provider, smartcardNumber, marginAmount: amountKobo - Math.round(rawAmount * 100) }, processedAt: new Date() }], { session });
    await ledger.record({ transactionId: tx._id, userId, walletId: wallet._id, entry: 'debit', amount: amountKobo, balanceBefore, balanceAfter, description: `${provider} subscription ${planCode}` }, session);
    await session.commitTransaction();
  } catch (err) { await session.abortTransaction(); throw err; } finally { session.endSession(); }

  try {
    const result = await AidaPay.buy({ recipient: smartcardNumber, providerCode, ref: tx.reference, packageCode: planCode });
    const txn = result.data?.data?.transaction_data;

    const charged = Number(txn?.amount_paid ?? txn?.amount);
    if (Number.isFinite(charged) && Math.abs(charged - rawAmount) > 0.5) {
      console.error(`[aidapay] price mismatch on ${provider} cable ${tx.reference}: expected raw ₦${rawAmount}, AidaPay charged ₦${charged}`);
    }

    // AidaPay can return "Processing" instead of "Completed" — leave the
    // transaction 'pending' so a later Cancelled/Refund webhook can still
    // reach it (see airtime.service.js for the full explanation).
    const isCompleted = txn?.status === 'Completed';
    await Transaction.findByIdAndUpdate(tx._id, { status: isCompleted ? 'success' : 'pending', providerReference: txn?.transaction_hash, providerStatus: txn?.status, providerResponse: result.data });
    if (isCompleted) {
      referralService.creditReferralBonusIfQualifying(userId, tx._id)
        .catch((err) => console.error('[referral]', err));
      cashbackService.creditCashbackIfApplicable(userId, user.role, tx._id, amountKobo)
        .catch((err) => console.error('[cashback]', err));
    }
    return { message: isCompleted ? 'Cable subscription successful' : 'Your cable subscription is processing — we\'ll notify you once it completes', reference: tx.reference };
  } catch (providerErr) {
    const { balanceBefore: revBefore, balanceAfter: revAfter } = await walletService.refundDebit(userId, amountKobo, null);
    await Transaction.findByIdAndUpdate(tx._id, { status: 'failed', failureReason: providerErr.message, balanceAfter: revAfter });
    await ledger.record({
      transactionId: tx._id, userId, walletId: tx.walletId, entry: 'credit',
      amount: amountKobo, balanceBefore: revBefore, balanceAfter: revAfter,
      description: `Refund: ${provider} cable subscription failed`,
    });
    throw Object.assign(new Error(`${providerErr.message} — your wallet has been reversed.`), { statusCode: 502 });
  }
};

module.exports = { getPlans, getAvailableProviders, verifySmartcard, subscribe };
