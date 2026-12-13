const mongoose = require('mongoose');

// One row per signed-in device. Deleting the row signs that device out.
const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },   // current refresh token
    previousTokenHash: String,                     // accepted briefly after rotation
    rotatedAt: Date,
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Session', sessionSchema);
