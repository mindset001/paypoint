const mongoose = require('mongoose');

// What AidaPay charged for a plan when an admin priced it. If that changes,
// the plan is disabled until an admin saves a price again
// (see services/planPriceGuard.service.js).
const planCostSchema = new mongoose.Schema(
  {
    planId: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['data', 'exam'], required: true },
    costKobo: { type: Number, required: true },   // latest AidaPay cost seen
    changedFromKobo: Number,                      // cost the price was based on
    disabledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlanCost', planCostSchema);
