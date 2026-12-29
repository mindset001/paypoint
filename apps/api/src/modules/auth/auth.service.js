const User = require('../../models/User');
const Wallet = require('../../models/Wallet');
const otp = require('../../utils/otp');
const sessions = require('../../services/session.service');
const crypto = require('crypto');
const { phoneVariants } = require('../../utils/phone');
const referralService = require('../referral/referral.service');
const emailService = require('../../services/email.service');
const Dojah = require('../../providers/dojah/dojah.client');
const env = require('../../config/env');
const { namesRoughlyMatch } = require('../../utils/names');
const securityNotice = require('../../services/securityNotice.service');
const faceCheck = require('../../services/faceCheck.service');
const devCode = require('../../utils/devCode');
const { OAuth2Client } = require('google-auth-library');
const AppleAuth = require('../../providers/apple/apple.client');

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

const generateReferralCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();

// The OTP is always saved to the DB before this runs — a transient email-
// provider failure (e.g. a send-domain outage) shouldn't turn into a hard
// 500 that blocks registration/login/reset entirely. devOtp (non-prod) and
// a later resend both still work off the same saved record either way.
const sendOtpEmailSafely = async (to, code, opts) => {
  try {
    await emailService.sendOtpEmail(to, code, opts);
  } catch (err) {
    console.error(`Failed to send OTP email to ${to}:`, err.message);
  }
};

// Nothing is written to User/Wallet here — the account only gets created
// once the OTP is verified (see verifyOtp below), so an unconfirmed email
// never leaves an orphaned record behind.
// One IP, one account (limit set by MAX_ACCOUNTS_PER_IP). Existing users
// created before this field existed have no registrationIp and aren't counted.
const assertIpCanRegister = async (ip) => {
  const max = env.MAX_ACCOUNTS_PER_IP;
  if (!max || !ip) return;
  const count = await User.countDocuments({ registrationIp: ip });
  if (count >= max) {
    throw Object.assign(
      new Error('An account has already been created from this network. Please log in to it or contact support.'),
      { statusCode: 403 }
    );
  }
};

const register = async ({ firstName, lastName, email, phone, password, referralCode, ip }) => {
  await assertIpCanRegister(ip);
  const normalizedEmail = email.toLowerCase();
  const existing = await User.findOne({
    $or: [{ 'email.address': normalizedEmail }, { 'phone.number': { $in: phoneVariants(phone) } }],
  });
  if (existing) {
    const field = existing.email.address === normalizedEmail ? 'email' : 'phone number';
    throw Object.assign(new Error(`${field} already registered`), { statusCode: 409 });
  }

  let referredBy = null;
  if (referralCode) {
    const referrer = await User.findOne({ referralCode });
    if (referrer) referredBy = referrer._id;
  }

  const passwordHash = await User.hashPassword(password);

  const otpCode = otp.generate();
  await otp.save(`email:${normalizedEmail}`, otpCode, {
    firstName,
    lastName,
    email: normalizedEmail,
    phone,
    passwordHash,
    referredBy,
    referralCode: referralCode || null,
    ip: ip || null,
  });

  await sendOtpEmailSafely(normalizedEmail, otpCode, { heading: 'Your verification code' });

  return {
    message: 'OTP sent to your email address. Verify it to finish creating your account.',
    ...devCode(otpCode),
  };
};

const verifyOtp = async ({ identifier, otpCode }) => {
  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const key = isPhone ? `phone:${identifier}` : `email:${identifier.toLowerCase()}`;

  // Doesn't delete the OTP yet — the account-creation step below can
  // legitimately fail (see the race check), and burning the code on a
  // failed attempt would strand the user: every retry with the same
  // (correct) code would then see "invalid or expired" forever, since the
  // record would already be gone. Only consumed once everything succeeds.
  const result = await otp.peekAndValidate(key, otpCode);
  if (!result) throw Object.assign(new Error('Invalid or expired OTP'), { statusCode: 400 });

  let user;
  if (result.pending) {
    // First time this identifier is verified — the account didn't exist
    // until now; create it from the payload stashed at register() time.
    const payload = result.pending;

    // Re-check at creation time: several registrations from one IP can all
    // pass register()'s check while pending, then verify one after another.
    await assertIpCanRegister(payload.ip);

    // register()'s own duplicate check only looks at already-created
    // Users — it can't see another pending (unverified) registration that
    // reserved the same phone/email. Two people (or one person retrying
    // with a reused test phone) can both pass that check and each hold a
    // valid OTP for the same phone number; whichever verifies first wins,
    // so re-check right before creating instead of letting User.create()
    // throw a raw duplicate-key error after the OTP's already consumed.
    const conflict = await User.findOne({
      $or: [{ 'email.address': payload.email }, { 'phone.number': { $in: phoneVariants(payload.phone) } }],
    });
    if (conflict) {
      const field = conflict.email.address === payload.email ? 'Email' : 'Phone number';
      throw Object.assign(new Error(`${field} was registered by someone else while this code was pending — please sign up again`), { statusCode: 409 });
    }

    let code;
    do {
      code = generateReferralCode();
    } while (await User.findOne({ referralCode: code }));

    user = await User.create({
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: { address: payload.email, verified: true, verifiedAt: new Date() },
      phone: { number: payload.phone },
      passwordHash: payload.passwordHash,
      referralCode: code,
      referredBy: payload.referredBy,
      registrationIp: payload.ip || undefined,
    });

    await Wallet.create({ userId: user._id });

    if (payload.referredBy) {
      // No instant bonus here anymore — both the referee's signup bonus and
      // the referrer's bonus now pay out together, gated on the referee's
      // first real qualifying purchase (referral.service.js
      // #creditReferralBonusIfQualifying). Paying out at registration alone
      // was the exact hole a referral-farming ring exploited: register,
      // collect an instant bonus, transfer it to a collector account,
      // withdraw — confirmed live, 63 accounts / ₦6,200 before this fix.
      await referralService.createPendingReferral(payload.referredBy, user._id, payload.referralCode);
    }

    await otp.consume(key);
  } else {
    // Existing, already-created account verifying phone/email after the fact.
    const query = isPhone
      ? { 'phone.number': { $in: phoneVariants(identifier) } }
      : { 'email.address': identifier.toLowerCase() };

    user = await User.findOne(query).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
    if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

    if (isPhone) {
      user.phone.verified = true;
      user.phone.verifiedAt = new Date();
    } else {
      user.email.verified = true;
      user.email.verifiedAt = new Date();
    }
    await user.save();
    await otp.consume(key);
  }

  const tokens = await sessions.create(user);
  // Tells the app whether to send them to "Set PIN": new accounts have none,
  // an existing account verifying its email may already have one.
  const needsPin = !(await User.exists({ _id: user._id, pinHash: { $exists: true } }));

  return { user: sanitize(user), needsPin, ...tokens };
};

// Staff accounts can move money and change prices, so a password alone isn't
// enough: a code is emailed after the password is accepted. Only when email is
// set up (or it would lock staff out); STAFF_TWO_STEP=false is the emergency
// way off.
const STAFF_ROLES = ['admin', 'developer', 'finance', 'support'];
const needsTwoStep = (user) =>
  STAFF_ROLES.includes(user.role) && process.env.STAFF_TWO_STEP !== 'false' && !!env.RESEND_API_KEY;

const finishLogin = async (user, ip) => {
  user.lastLoginAt = new Date();
  user.lastLoginIp = ip;
  await user.save();
  const tokens = await sessions.create(user);
  return { user: sanitize(user), ...tokens };
};

const login = async ({ identifier, password, ip }) => {
  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const query = isPhone
    ? { 'phone.number': { $in: phoneVariants(identifier) } }
    : { 'email.address': identifier.toLowerCase() };

  const user = await User.findOne(query).select('+passwordHash +kyc.nin +kyc.bvn +kyc.phoneNumber');
  if (!user) throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 });

  if (!user.passwordHash) {
    throw Object.assign(new Error('This account uses Google Sign-In — continue with Google instead'), { statusCode: 401 });
  }
  const match = await user.comparePassword(password);
  if (!match) throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 });

  if (user.status === 'suspended') {
    throw Object.assign(new Error('Account suspended. Contact support.'), { statusCode: 403 });
  }

  if (!user.email.verified) {
    // The frontend redirects unverified logins straight to the OTP screen,
    // which assumes a code is already on its way — actually send one.
    const code = otp.generate();
    await otp.save(`email:${user.email.address}`, code);
    await sendOtpEmailSafely(user.email.address, code, { heading: 'Your verification code' });
  }

  if (needsTwoStep(user)) {
    const code = otp.generate();
    await otp.save(`staff:${user._id}`, code);
    await sendOtpEmailSafely(user.email.address, code, { heading: 'Your Paycen admin sign-in code' });
    return { requiresCode: true, ...devCode(code) };
  }

  return finishLogin(user, ip);
};

// Second step of a staff sign-in.
const verifyStaffLogin = async ({ identifier, code, ip }) => {
  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const query = isPhone
    ? { 'phone.number': { $in: phoneVariants(identifier) } }
    : { 'email.address': String(identifier).toLowerCase() };
  const user = await User.findOne(query);
  const invalid = () => Object.assign(new Error('Invalid or expired code'), { statusCode: 400 });
  if (!user || !STAFF_ROLES.includes(user.role)) throw invalid();
  if (user.status === 'suspended') throw Object.assign(new Error('Account suspended. Contact support.'), { statusCode: 403 });
  if (!(await otp.verify(`staff:${user._id}`, String(code)))) throw invalid();
  return finishLogin(user, ip);
};

// "Sign in with Google" — the frontend hands us the ID token Google's
// Identity Services button already verified client-side; this re-verifies
// it server-side (never trust a client-asserted identity) and finds or
// creates the account. Google has already proven the email is real, so
// this skips the OTP flow entirely — but Google never gives us a phone
// number, so a brand-new account here has none yet (User.phone is sparse
// for exactly this) until the user adds one post-login via addPhone below.
const googleAuth = async ({ idToken, ip }) => {
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch (err) {
    throw Object.assign(new Error('Invalid Google sign-in'), { statusCode: 401 });
  }
  if (!payload?.email) {
    throw Object.assign(new Error('Google account has no email'), { statusCode: 400 });
  }

  const normalizedEmail = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { 'email.address': normalizedEmail }] }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');

  if (user) {
    if (needsTwoStep(user)) {
      throw Object.assign(new Error('Staff accounts must sign in with email and password'), { statusCode: 403 });
    }
    if (user.status === 'suspended') {
      throw Object.assign(new Error('Account suspended. Contact support.'), { statusCode: 403 });
    }
    if (!user.googleId) {
      // Pre-existing email/password account signing in with the same Gmail
      // address for the first time — link it rather than create a duplicate.
      user.googleId = payload.sub;
    }
    if (!user.email.verified) {
      user.email.verified = true;
      user.email.verifiedAt = new Date();
    }
  } else {
    await assertIpCanRegister(ip);
    let code;
    do {
      code = generateReferralCode();
    } while (await User.findOne({ referralCode: code }));

    user = await User.create({
      registrationIp: ip,
      firstName: payload.given_name || 'Paycen',
      lastName: payload.family_name || 'User',
      email: { address: normalizedEmail, verified: true, verifiedAt: new Date() },
      googleId: payload.sub,
      referralCode: code,
    });
    await Wallet.create({ userId: user._id });
  }

  user.lastLoginAt = new Date();
  user.lastLoginIp = ip;
  await user.save();

  const tokens = await sessions.create(user);

  return { user: sanitize(user), ...tokens };
};

// "Sign in with Apple" — same shape as googleAuth above. Apple's identity
// token carries `email`/`email_verified` on every sign-in (including Hide
// My Email relay addresses, which Apple still attests as controlled by the
// user), but only sends the person's name ONCE, on their very first-ever
// sign-in with this app — the native plugin passes that through separately
// as `fullName`, so it's only used when creating a brand-new account.
const appleAuth = async ({ idToken, fullName, ip }) => {
  let payload;
  try {
    payload = await AppleAuth.verifyIdToken(idToken, { audience: env.APPLE_AUDIENCE });
  } catch (err) {
    throw Object.assign(new Error('Invalid Apple sign-in'), { statusCode: 401 });
  }
  if (!payload?.email) {
    throw Object.assign(new Error('Apple account has no email'), { statusCode: 400 });
  }

  const normalizedEmail = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ appleId: payload.sub }, { 'email.address': normalizedEmail }] }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');

  if (user) {
    if (needsTwoStep(user)) {
      throw Object.assign(new Error('Staff accounts must sign in with email and password'), { statusCode: 403 });
    }
    if (user.status === 'suspended') {
      throw Object.assign(new Error('Account suspended. Contact support.'), { statusCode: 403 });
    }
    if (!user.appleId) {
      // Pre-existing account signing in with Apple for the first time using
      // the same email — link it rather than create a duplicate.
      user.appleId = payload.sub;
    }
    if (!user.email.verified) {
      user.email.verified = true;
      user.email.verifiedAt = new Date();
    }
  } else {
    await assertIpCanRegister(ip);
    let code;
    do {
      code = generateReferralCode();
    } while (await User.findOne({ referralCode: code }));

    user = await User.create({
      registrationIp: ip,
      firstName: fullName?.givenName || 'Paycen',
      lastName: fullName?.familyName || 'User',
      email: { address: normalizedEmail, verified: true, verifiedAt: new Date() },
      appleId: payload.sub,
      referralCode: code,
    });
    await Wallet.create({ userId: user._id });
  }

  user.lastLoginAt = new Date();
  user.lastLoginIp = ip;
  await user.save();

  const tokens = await sessions.create(user);

  return { user: sanitize(user), ...tokens };
};

// Post-login gate for Google sign-ups, which never collect a phone number
// at signup — not OTP-verified immediately (no SMS provider wired up in
// this app), just recorded so the account has one on file.
const addPhone = async (userId, phone) => {
  if (!/^\+?[0-9]{10,14}$/.test(phone)) {
    throw Object.assign(new Error('Enter a valid phone number'), { statusCode: 400 });
  }
  const existing = await User.findOne({ 'phone.number': { $in: phoneVariants(phone) } });
  if (existing) throw Object.assign(new Error('That phone number is already registered'), { statusCode: 409 });

  const user = await User.findByIdAndUpdate(userId, { 'phone.number': phone }, { new: true }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
  securityNotice.notifyUser(user, { title: 'A phone number was added', body: `The phone number ${phone} was added to your Paycen account.` });
  return sanitize(user);
};

const refreshTokens = (refreshToken) => sessions.refresh(refreshToken);

// First-time setup only. Replacing a PIN must go through changePin (needs the
// current one) or forgotPin/resetPin (needs an emailed code) — otherwise a
// signed-in phone is enough to take over every payment.
const setPin = async (userId, pin) => {
  const pinHash = await User.hashPin(pin);
  // The condition is part of the write, so two requests can't both succeed.
  const { matchedCount } = await User.updateOne({ _id: userId, pinHash: null }, { $set: { pinHash } });
  if (!matchedCount) {
    throw Object.assign(new Error('You already have a PIN. Change it under Profile → Security & PIN.'), { statusCode: 409 });
  }
  return { message: 'Transaction PIN set successfully' };
};

const logout = async (sessionId) => {
  await sessions.revoke(sessionId);
  return { message: 'Logged out successfully' };
};

const resendOtp = async (identifier) => {
  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const key = isPhone ? `phone:${identifier}` : `email:${identifier.toLowerCase()}`;
  const pendingPayload = await otp.peekPayload(key);
  const code = otp.generate();
  await otp.save(key, code, pendingPayload);
  if (!isPhone) await sendOtpEmailSafely(identifier, code, { heading: 'Your verification code' });
  return {
    message: 'OTP resent',
    ...devCode(code),
  };
};

const sanitize = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  status: user.status,
  referralCode: user.referralCode,
  kycSubmittedAt: user.kyc?.submittedAt ?? null,
  // Tracked per method so submitting one (e.g. phone, which always goes to
  // manual review) doesn't block trying another, faster one (NIN/BVN) —
  // only the specific method already attempted is locked.
  kycNinSubmitted: !!user.kyc?.nin,
  kycBvnSubmitted: !!user.kyc?.bvn,
  kycPhoneSubmitted: !!user.kyc?.phoneNumber,
  // 0 unverified, 1 NIN, 2 BVN — see wallet.service.js#debit() for the
  // actual per-tier spend limits this gates.
  kycTier: user.kyc?.tier ?? 0,
  needsPhone: !user.phone?.number,
});

const forgotPassword = async (identifier) => {
  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const query = isPhone ? { 'phone.number': { $in: phoneVariants(identifier) } } : { 'email.address': identifier.toLowerCase() };
  const user = await User.findOne(query);
  if (!user) throw Object.assign(new Error('No account found with that identifier'), { statusCode: 404 });

  const code = otp.generate();
  await otp.save(`reset:${identifier}`, code);
  if (!isPhone) await sendOtpEmailSafely(user.email.address, code, { heading: 'Your password reset code' });
  return {
    message: 'Reset code sent',
    ...devCode(code),
  };
};

const resetPassword = async (identifier, otpCode, newPassword) => {
  const valid = await otp.verify(`reset:${identifier}`, otpCode);
  if (!valid) throw Object.assign(new Error('Invalid or expired code'), { statusCode: 400 });

  const isPhone = /^\+?[0-9]{10,14}$/.test(identifier);
  const query = isPhone ? { 'phone.number': { $in: phoneVariants(identifier) } } : { 'email.address': identifier.toLowerCase() };
  const user = await User.findOne(query);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();
  await sessions.revokeAll(user._id);
  securityNotice.notifyUser(user, { title: 'Your password was reset', body: 'Your Paycen password was reset, and you were signed out on all devices.' });
  return { message: 'Password reset successfully' };
};

// Checks the current password, then emails an OTP instead of changing it
// outright — the change only actually happens in confirmChangePassword once
// that code comes back, so a stolen/active session alone can't silently
// swap the password.
const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  const match = await user.comparePassword(currentPassword);
  if (!match) throw Object.assign(new Error('Current password is incorrect'), { statusCode: 400 });

  const newPasswordHash = await User.hashPassword(newPassword);
  const code = otp.generate();
  await otp.save(`changepw:${userId}`, code, { newPasswordHash });
  await sendOtpEmailSafely(user.email.address, code, { heading: 'Confirm your password change' });
  return {
    message: 'Enter the code sent to your email to confirm the password change',
    ...devCode(code),
  };
};

const confirmChangePassword = async (userId, otpCode, sessionId) => {
  const result = await otp.verify(`changepw:${userId}`, otpCode);
  if (!result) throw Object.assign(new Error('Invalid or expired code'), { statusCode: 400 });

  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  user.passwordHash = result.pending.newPasswordHash;
  await user.save();
  await sessions.revokeAll(userId, { except: sessionId });
  securityNotice.notifyUser(user, { title: 'Your password was changed', body: 'Your Paycen password was changed. Other devices were signed out.' });
  return { message: 'Password changed successfully' };
};

const verifyPin = async (userId, pin) => {
  const user = await User.findById(userId).select('+pinHash');
  if (!user?.pinHash) throw Object.assign(new Error('Set a transaction PIN first'), { statusCode: 400 });
  if (typeof pin !== 'string' || !(await user.comparePin(pin))) {
    throw Object.assign(new Error('Invalid transaction PIN'), { statusCode: 403 });
  }
  return { valid: true };
};

// Same confirm-by-OTP pattern as changePassword above.
const changePin = async (userId, currentPin, newPin) => {
  const user = await User.findById(userId).select('+pinHash');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  if (user.pinHash) {
    const match = await user.comparePin(currentPin);
    if (!match) throw Object.assign(new Error('Current PIN is incorrect'), { statusCode: 400 });
  }

  const newPinHash = await User.hashPin(newPin);
  const code = otp.generate();
  await otp.save(`changepin:${userId}`, code, { newPinHash });
  await sendOtpEmailSafely(user.email.address, code, { heading: 'Confirm your PIN change' });
  return {
    message: 'Enter the code sent to your email to confirm the PIN change',
    ...devCode(code),
  };
};

const confirmChangePin = async (userId, otpCode) => {
  const result = await otp.verify(`changepin:${userId}`, otpCode);
  if (!result) throw Object.assign(new Error('Invalid or expired code'), { statusCode: 400 });

  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  user.pinHash = result.pending.newPinHash;
  user.pinAttempts = 0;
  user.pinLockedUntil = undefined;
  await user.save();
  securityNotice.notifyUser(user, { title: 'Your transaction PIN was changed', body: 'Your Paycen transaction PIN was changed.' });
  return { message: 'PIN changed successfully' };
};

// Already-authenticated recovery path for a genuinely forgotten PIN —
// unlike changePin, doesn't need the old one, just proof of email access.
const forgotPin = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  const code = otp.generate();
  await otp.save(`pinreset:${userId}`, code);
  await sendOtpEmailSafely(user.email.address, code, { heading: 'Your PIN reset code' });
  return {
    message: 'A reset code has been sent to your email',
    ...devCode(code),
  };
};

const resetPin = async (userId, otpCode, newPin) => {
  const valid = await otp.verify(`pinreset:${userId}`, otpCode);
  if (!valid) throw Object.assign(new Error('Invalid or expired code'), { statusCode: 400 });

  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  user.pinHash = await User.hashPin(newPin);
  user.pinAttempts = 0;
  user.pinLockedUntil = undefined;
  await user.save();
  securityNotice.notifyUser(user, { title: 'Your transaction PIN was reset', body: 'Your Paycen transaction PIN was reset.' });
  return { message: 'PIN reset successfully' };
};

const updateProfile = async (userId, { firstName, lastName }) => {
  const update = {};
  if (firstName) update.firstName = firstName.trim();
  if (lastName)  update.lastName  = lastName.trim();
  const user = await User.findByIdAndUpdate(userId, update, { new: true }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
  return sanitize(user);
};

const submitKyc = async (userId, { nin, bvn, number, selfie }) => {
  if (!nin && !bvn && !number) throw Object.assign(new Error('Provide a NIN, BVN, or phone number'), { statusCode: 400 });
  if (nin && !/^\d{11}$/.test(nin)) throw Object.assign(new Error('NIN must be 11 digits'), { statusCode: 400 });
  if (bvn && !/^\d{11}$/.test(bvn)) throw Object.assign(new Error('BVN must be 11 digits'), { statusCode: 400 });
  if (number && !/^\+?[0-9]{10,14}$/.test(number)) throw Object.assign(new Error('Enter a valid phone number'), { statusCode: 400 });

  const user = await User.findById(userId).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

  // Submitting one method (e.g. phone, which always goes to manual review)
  // must never block trying a different, faster one — only the specific
  // method already attempted is locked, so re-check per method rather than
  // on the account's overall status.
  if (nin && user.kyc?.nin) throw Object.assign(new Error('You already submitted a NIN for verification'), { statusCode: 409 });
  if (bvn && user.kyc?.bvn) throw Object.assign(new Error('You already submitted a BVN for verification'), { statusCode: 409 });
  if (number && user.kyc?.phoneNumber) throw Object.assign(new Error('You already submitted a phone number for review'), { statusCode: 409 });

  // Phone-number verification has no automated lookup provider — it always
  // goes to the manual KYC review queue rather than through Dojah. But if
  // the account is already verified via NIN/BVN (e.g. submitted as a backup
  // method), don't downgrade a good account back to pending over a weaker
  // check.
  if (number) {
    const updated = await User.findByIdAndUpdate(userId, {
      'kyc.submittedAt': new Date(),
      'kyc.phoneNumber': number,
      ...(user.kyc?.verifiedAt ? {} : { status: 'pending_kyc' }),
    }, { new: true }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
    return {
      ...sanitize(updated),
      message: 'Submitted for manual review — we\'ll verify your number within 24 hours.',
    };
  }

  // One NIN/BVN, one account — and with the face check, one face. Checked
  // before paying Dojah for a lookup.
  const taken = await User.exists({ _id: { $ne: userId }, ...(nin ? { 'kyc.nin': nin } : { 'kyc.bvn': bvn }) });
  if (taken) {
    throw Object.assign(new Error(`That ${nin ? 'NIN' : 'BVN'} is already linked to another Paycen account. Contact support if this is yours.`), { statusCode: 409 });
  }

  let entity;
  const { enabled: faceRequired } = await faceCheck.getSettings();
  if (faceRequired) {
    // Matches the selfie to the ID photo and returns the record's name, so no
    // separate lookup is needed. A failed check saves nothing: they can retry.
    const record = await faceCheck.check({ nin, bvn }, selfie);
    entity = { first_name: record.firstName, last_name: record.lastName };
  } else {
    try {
      const result = nin ? await Dojah.lookupNin(nin) : await Dojah.lookupBvn(bvn);
      entity = result.entity;
    } catch (err) {
      if (err.statusCode === 404) {
        throw Object.assign(new Error(`No record found for that ${nin ? 'NIN' : 'BVN'} — please check and try again`), { statusCode: 400 });
      }
      throw Object.assign(new Error(`Verification failed: ${err.message}`), { statusCode: 502 });
    }
  }

  const verifiedName = `${entity.first_name} ${entity.last_name}`.trim();
  const isMatch = namesRoughlyMatch(entity.first_name, user.firstName) && namesRoughlyMatch(entity.last_name, user.lastName);

  const alreadyVerified = !!user.kyc?.verifiedAt;
  const set = {
    'kyc.submittedAt': new Date(),
    'kyc.verifiedName': verifiedName,
    // A mismatch on a second/backup method shouldn't downgrade an account
    // that's already verified via a different one.
    status: isMatch ? 'active' : (alreadyVerified ? user.status : 'pending_kyc'),
  };
  if (isMatch) set['kyc.verifiedAt'] = new Date();
  // Passing the face check proves they are the NIN/BVN holder, whatever the
  // name on the account says; a name mismatch is reviewed separately.
  if (faceRequired) set['kyc.faceVerifiedAt'] = new Date();
  if (nin) set['kyc.nin'] = nin;
  if (bvn) set['kyc.bvn'] = bvn;

  // $max rather than a plain set — tier is monotonic, so verifying NIN after
  // already being BVN-verified (tier 2) must never drop it back to 1.
  const update = { $set: set, ...(isMatch ? { $max: { 'kyc.tier': nin ? 1 : 2 } } : {}) };

  const updated = await User.findByIdAndUpdate(userId, update, { new: true }).select('+kyc.nin +kyc.bvn +kyc.phoneNumber');
  return {
    ...sanitize(updated),
    message: isMatch
      ? 'Identity verified successfully!'
      : alreadyVerified
        ? `The name on your ${nin ? 'NIN' : 'BVN'} record (${verifiedName}) doesn't match — your account stays verified via your other method.`
        : `The name on your account doesn't match the name on your ${nin ? 'NIN' : 'BVN'} record (${verifiedName}) — submitted for manual review.`,
  };
};

module.exports = { register, verifyOtp, login, verifyStaffLogin, googleAuth, appleAuth, addPhone, refreshTokens, setPin, logout, resendOtp, forgotPassword, resetPassword, changePassword, confirmChangePassword, changePin, confirmChangePin, forgotPin, resetPin, updateProfile, submitKyc, verifyPin };
