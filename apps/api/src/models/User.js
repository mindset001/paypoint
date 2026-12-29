const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      address: { type: String, unique: true, lowercase: true, trim: true },
      verified: { type: Boolean, default: false },
      verifiedAt: Date,
    },
    phone: {
      // sparse: a Google sign-up has no phone yet (see auth.service.js#googleAuth)
      // and must be able to coexist with other phone-less accounts — a plain
      // unique index treats every missing value as the same "null", so the
      // second such account would otherwise collide with the first.
      number: { type: String, unique: true, sparse: true, trim: true },
      verified: { type: Boolean, default: false },
      verifiedAt: Date,
    },
    // Google's stable "sub" claim — set once on a Google sign-up or when an
    // existing email/password account later signs in with the same Gmail
    // address (see auth.service.js#googleAuth).
    googleId: { type: String, unique: true, sparse: true },
    // Apple's stable "sub" claim — same role as googleId above, set once on
    // an Apple sign-up or when an existing account signs in with Apple using
    // the same email (see auth.service.js#appleAuth).
    appleId: { type: String, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    pinHash: { type: String, select: false },
    // Wrong-PIN counter and lock — see comparePin below.
    pinAttempts: { type: Number, default: 0 },
    pinLockedUntil: Date,
    role: {
      type: String,
      enum: ['customer', 'agent', 'sub_agent', 'admin', 'developer', 'support', 'finance'],
      default: 'customer',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'pending_kyc'],
      default: 'active',
    },
    // Small square profile picture as a data URL (see utils/avatar.js). Not
    // selected by default so it isn't loaded on every authenticated request.
    avatar: { type: String, select: false },
    referralCode: { type: String, unique: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    kyc: {
      nin: { type: String, select: false },
      bvn: { type: String, select: false },
      phoneNumber: { type: String, select: false }, // manual-review-only method, no automated lookup provider
      submittedAt: Date,
      verifiedAt: Date,
      faceVerifiedAt: Date, // last passed selfie check
      verifiedName: String, // name on file at Dojah, for audit against a name mismatch
      rejectionReason: String,
      // Monotonic — never decreases, even if a later verification attempt
      // on a weaker/different method fails. 0: unverified (blocked from all
      // transactions). 1: NIN verified. 2: BVN verified (higher limits — a
      // bank-linked identity check is a stronger signal than NIN alone).
      tier: { type: Number, enum: [0, 1, 2], default: 0 },
    },
    // Reseller's own markup per service — see utils/agentMarkup.js.
    agentMarkups: { type: mongoose.Schema.Types.Mixed },
    // Asked to stop general emails (campaigns). Account/security emails still go.
    emailOptOut: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: false },
    lastLoginAt: Date,
    lastLoginIp: String,
    // IP the account was created from — used to stop one IP opening many
    // accounts (see auth.service.js#assertIpCanRegister).
    // Self-service account deletion: requested -> 7-day grace period (user can
    // cancel) -> anonymized by accountDeletion.service.js#purgeDue, which sets
    // deletedAt. Transactions/ledger are kept (financial record-keeping).
    deletion: {
      requestedAt: Date,
      scheduledFor: { type: Date, index: true },
    },
    deletedAt: Date,
    registrationIp: { type: String, index: true },
  },
  { timestamps: true }
);

// unique:true fields already create indexes — only add non-unique compound index here
userSchema.index({ role: 1, status: 1 });

userSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;

// Every PIN check goes through here, so the guess limit covers purchases,
// transfers and settings alike. Throws while locked.
userSchema.methods.comparePin = async function (pin) {
  if (typeof pin !== 'string' || !this.pinHash) return false;
  const Model = this.constructor;
  const locked = () => Object.assign(
    new Error('Too many wrong PIN attempts. Try again in 15 minutes, or reset your PIN.'),
    { statusCode: 429 }
  );
  const lock = () => Model.updateOne(
    { _id: this._id },
    { $set: { pinLockedUntil: new Date(Date.now() + PIN_LOCK_MS), pinAttempts: 0 } }
  );

  // Count the attempt before checking it, so parallel guesses can't slip past.
  const row = await Model.findOneAndUpdate(
    { _id: this._id, $or: [{ pinLockedUntil: null }, { pinLockedUntil: { $lte: new Date() } }] },
    { $inc: { pinAttempts: 1 } },
    { new: true, projection: { pinAttempts: 1 } }
  );
  if (!row) throw locked();
  if (row.pinAttempts > PIN_MAX_ATTEMPTS) {
    await lock();
    throw locked();
  }
  if (await bcrypt.compare(pin, this.pinHash)) {
    await Model.updateOne({ _id: this._id }, { $set: { pinAttempts: 0 } });
    return true;
  }
  if (row.pinAttempts === PIN_MAX_ATTEMPTS) {
    await lock();
    throw locked();
  }
  return false;
};

userSchema.statics.hashPassword = async (password) => {
  return bcrypt.hash(password, 12);
};

userSchema.statics.hashPin = async (pin) => {
  return bcrypt.hash(pin, 10);
};

module.exports = mongoose.model('User', userSchema);
