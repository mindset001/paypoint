const mongoose = require('mongoose');
const agentMarkup = require('../utils/agentMarkup');

const transactionSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    walletId: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet', required: true },
    type: {
      type: String,
      enum: [
        'airtime', 'data', 'bulk_airtime', 'bulk_data', 'cable', 'electricity', 'exam',
        'wallet_fund', 'wallet_transfer_debit', 'wallet_transfer_credit',
        'commission', 'cashback', 'referral_bonus', 'signup_bonus', 'refund', 'savings', 'withdrawal',
        'ajo_contribution', 'ajo_payout', 'esim',
      ],
      required: true,
    },
    direction: { type: String, enum: ['debit', 'credit'], required: true },
    amount: { type: Number, required: true },       // in kobo
    fee: { type: Number, default: 0 },              // in kobo
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'reversed'],
      default: 'pending',
    },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    meta: {
      // VTU
      network: String,
      phone: String,
      dataBundle: String,
      cableProvider: String,
      smartcardNumber: String,
      disco: String,
      meterNumber: String,
      meterType: String,
      token: String,
      units: String,
      examType: String,
      examPlan: String,
      examPin: String,
      quantity: Number,
      agentMarkup: Number, // kobo — what an agent added for their own customer (see utils/agentMarkup.js)
      marginAmount: Number, // kobo — chargedAmount minus AidaPay's raw cost, 0 for resellers
      // Bulk airtime/data — one Transaction per batch, per-recipient outcome
      // recorded here (see airtime.service.js#bulkBuy, data.service.js#bulkBuy)
      recipients: [{
        _id: false,
        phone: String,
        amount: Number, // naira, not kobo — matches what the UI already shows per recipient
        status: { type: String, enum: ['pending', 'success', 'failed'] },
        reason: String,
        providerReference: String,
      }],
      // Wallet funding
      provider: String,
      channel: String,
      // Transfer
      counterpartyUserId: mongoose.Schema.Types.ObjectId,
      counterpartyName: String,
      narration: String,
      // Bank withdrawal
      bankName: String,
      accountNumber: String,
      // Ajo/contribution — ties a debit/credit back to its plan+cycle
      ajoPlanId: mongoose.Schema.Types.ObjectId,
      ajoCycle: Number,
      // eSIM — ties a debit back to its order
      esimOrderId: mongoose.Schema.Types.ObjectId,
      iccid: String,
      // Referral
      refereeId: mongoose.Schema.Types.ObjectId,
      // Cashback
      sourceTransactionId: mongoose.Schema.Types.ObjectId,
      cashbackRate: Number, // percent, e.g. 1.5, as applied at the time
    },
    providerReference: String,
    providerStatus: String,
    providerResponse: mongoose.Schema.Types.Mixed,
    failureReason: String,
    retryCount: { type: Number, default: 0 },
    processedAt: Date,
  },
  { timestamps: true }
);

// reference already has unique:true — skip duplicate index declaration
// transactionSchema.index({ reference: 1 }, { unique: true });
transactionSchema.index({ userId: 1, createdAt: -1 });
transactionSchema.index({ status: 1, createdAt: -1 });
transactionSchema.index({ type: 1, userId: 1 });
// unique+sparse: backstops idempotency for completion paths that have no
// pre-existing pending row to atomically claim (e.g. reserved-account
// deposits) — a concurrent duplicate insert hits this instead of double-crediting
transactionSchema.index({ providerReference: 1 }, { unique: true, sparse: true });
transactionSchema.index({ 'meta.phone': 1, type: 1, createdAt: -1 });

// Snapshot an agent's markup onto each of their purchases as it is created, so
// their sales history keeps the prices they actually charged even if they
// change their settings later. Never allowed to get in the way of a purchase.
transactionSchema.pre('save', async function recordAgentMarkup() {
  if (!this.isNew || this.direction !== 'debit' || !agentMarkup.GROUP_OF[this.type]) return;
  try {
    const user = await mongoose.model('User').findById(this.userId).select('role agentMarkups').lean();
    if (user?.role !== 'agent') return;
    const units = this.meta?.recipients?.length || this.meta?.quantity || 1;
    const markup = agentMarkup.markupKobo(user.agentMarkups, this.type, this.amount, units);
    if (markup > 0) this.set('meta.agentMarkup', markup);
  } catch (err) {
    console.error('[agent-markup] skipped:', err.message);
  }
});

module.exports = mongoose.model('Transaction', transactionSchema);
