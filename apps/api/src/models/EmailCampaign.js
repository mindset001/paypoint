const mongoose = require('mongoose');

// One row per email sent to all users. `key` is a fingerprint of the content,
// so pressing "send" twice (or on two machines) can't send the same email twice.
const emailCampaignSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    subject: { type: String, required: true },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipientCount: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    finishedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('EmailCampaign', emailCampaignSchema);
