// Face verification: a live selfie must match the photo on the user's NIN (or
// BVN) record, via Dojah. Because each NIN/BVN can belong to only one account
// (see auth.service.js#submitKyc), one face ends up on one account. Selfies
// are passed to Dojah and never stored.
const Dojah = require('../providers/dojah/dojah.client');
const settings = require('./settings.service');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

const SETTINGS_KEY = 'face_check';
// Off until an admin switches it on, so a Dojah problem can't block anyone on deploy.
const DEFAULTS = { enabled: false, requireAll: false, payoutThresholdNGN: 20000, enabledAt: null };
const FRESH_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const getSettings = async () => ({ ...DEFAULTS, ...(await settings.get(SETTINGS_KEY, {})) });

const updateSettings = async ({ enabled, requireAll, payoutThresholdNGN }) => {
  const threshold = Number(payoutThresholdNGN);
  if (!Number.isFinite(threshold) || threshold < 0) throw fail('Enter a valid amount');
  const before = await getSettings();
  const on = enabled === true;
  return settings.set(SETTINGS_KEY, {
    enabled: on,
    requireAll: requireAll === true,
    payoutThresholdNGN: threshold,
    // Accounts created from this moment must complete it to set up.
    enabledAt: on ? before.enabledAt ?? new Date().toISOString() : null,
  });
};

// Whether this user may not carry on without a face check: every new account,
// and everyone once an admin turns on requireAll. Other existing users are
// only prompted.
const isRequired = (config, user) => {
  if (!config.enabled || user?.kyc?.faceVerifiedAt) return false;
  if (config.requireAll) return true;
  return !!config.enabledAt && new Date(user.createdAt) >= new Date(config.enabledAt);
};

// The app sends a JPEG data URL; Dojah wants the bare base64.
const toBase64 = (selfie) => {
  const match = typeof selfie === 'string' && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(selfie);
  if (!match || !Buffer.from(match[1], 'base64').subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    throw fail('Take a selfie to continue');
  }
  return match[1];
};

// Confirms the selfie is of a live person and matches the ID photo. Returns
// the name on the ID record.
const check = async ({ nin, bvn }, selfie) => {
  const image = toBase64(selfie);
  let record;
  try {
    const live = (await Dojah.checkLiveness(image)).entity;
    if (live?.liveness?.liveness_check === true && !live?.face?.multiface_detected) {
      record = (bvn ? await Dojah.verifyBvnSelfie(bvn, image) : await Dojah.verifyNinSelfie(nin, image)).entity;
    }
  } catch (err) {
    if (err.statusCode === 404) throw fail(`No record found for that ${bvn ? 'BVN' : 'NIN'} — please check and try again`);
    console.error('[face-check] Dojah request failed:', err.message);
    throw fail('Face check is unavailable right now. Please try again shortly.', 502);
  }
  if (!record) throw fail('We could not confirm a live face. Face the camera in good light, alone, without glasses.');
  if (record.selfie_verification?.match !== true) {
    throw fail(`Your selfie does not match the photo on that ${bvn ? 'BVN' : 'NIN'}. Try again in good light.`);
  }
  return {
    firstName: record.first_name ?? record.firstname ?? '',
    lastName: record.last_name ?? record.surname ?? '',
  };
};

// For a user who has already submitted a NIN/BVN: the face check itself, or a
// fresh one before a large payout.
const verifyUser = async (userId, selfie) => {
  const user = await User.findById(userId).select('+kyc.nin +kyc.bvn');
  if (!user?.kyc?.nin && !user?.kyc?.bvn) {
    throw fail('Submit your NIN or BVN first — go to Profile > Identity Verification', 403);
  }
  await check({ nin: user.kyc.nin, bvn: user.kyc.bvn }, selfie);
  const now = new Date();
  await User.updateOne(
    { _id: userId },
    { $set: { 'kyc.faceVerifiedAt': now, 'kyc.faceFreshUntil': new Date(now.getTime() + FRESH_MS) } }
  );
  return { verified: true };
};

const status = async (userId) => {
  const [config, user] = await Promise.all([getSettings(), User.findById(userId).select('+kyc.nin +kyc.bvn')]);
  return {
    enabled: config.enabled,
    requireAll: config.requireAll,
    payoutThresholdNGN: config.payoutThresholdNGN,
    verified: !!user?.kyc?.faceVerifiedAt,
    required: isRequired(config, user),
    // Has a NIN/BVN on file, so only a selfie is still needed.
    canVerify: !!(user?.kyc?.nin || user?.kyc?.bvn),
  };
};

// Admin: lets a user do the face check again.
const reset = async (userId) => {
  await User.updateOne({ _id: userId }, { $unset: { 'kyc.faceVerifiedAt': '', 'kyc.faceFreshUntil': '' } });
};

// Call before money leaves to someone else. Over the threshold (counted across
// 24 hours, so splitting doesn't help) each payout needs its own fresh check.
const requireForPayout = async (userId, amountKobo) => {
  const { enabled, payoutThresholdNGN } = await getSettings();
  if (!enabled) return;
  const recent = await Transaction.find({
    userId,
    type: { $in: ['wallet_transfer_debit', 'withdrawal'] },
    status: { $in: ['pending', 'success'] },
    createdAt: { $gte: new Date(Date.now() - DAY_MS) },
  }).select('amount').lean();
  const total = recent.reduce((n, t) => n + t.amount, amountKobo);
  if (total < payoutThresholdNGN * 100) return;

  // Used up atomically: one face check allows one payout.
  const { modifiedCount } = await User.updateOne(
    { _id: userId, 'kyc.faceFreshUntil': { $gt: new Date() } },
    { $unset: { 'kyc.faceFreshUntil': '' } }
  );
  if (!modifiedCount) {
    throw fail(`Face check required: payments to others above ₦${payoutThresholdNGN.toLocaleString('en-NG')} in 24 hours need a selfie.`, 403);
  }
};

module.exports = { getSettings, updateSettings, isRequired, check, verifyUser, status, reset, requireForPayout };
