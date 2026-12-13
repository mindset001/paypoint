const PlanCost = require('../models/PlanCost');
const adminAlert = require('./adminAlert.service');

const toKobo = (naira) => Math.round(Number(naira) * 100);
const naira = (kobo) => `₦${(kobo / 100).toLocaleString('en-NG')}`;
const LISTED = 10;

const notifyAdmins = async (changes) => {
  const lines = changes.slice(0, LISTED).map((c) => `${c.name}: ${naira(c.from)} → ${naira(c.to)}`);
  if (changes.length > LISTED) lines.push(`and ${changes.length - LISTED} more`);
  const one = changes.length === 1;
  try {
    await adminAlert.alertAdmins({
      title: `AidaPay changed ${one ? 'a plan price' : `${changes.length} plan prices`}`,
      body: `${lines.join('; ')}. ${one ? 'This plan is' : 'These plans are'} hidden from users until you save a new price in the admin panel.`,
      meta: { planPriceChange: true },
    });
  } catch (err) {
    // The plans are already disabled; a failed alert must not undo that.
    console.error('[plan-price-guard] failed to alert admins:', err.message);
  }
};

// Compares AidaPay's current cost for every *priced* plan in `packages`
// ({ planId, name, rawAmount }) with the cost it was priced at. Disables the
// ones that moved, alerts admins once, and returns the disabled plan ids.
const review = async (kind, packages, prices) => {
  const priced = packages.filter((p) => prices[p.planId] && Number.isFinite(toKobo(p.rawAmount)));
  if (!priced.length) return new Set();

  const records = await PlanCost.find({ planId: { $in: priced.map((p) => p.planId) } }).lean();
  const byId = new Map(records.map((r) => [r.planId, r]));
  const disabled = new Set();
  const changes = [];

  for (const p of priced) {
    const cost = toKobo(p.rawAmount);
    const record = byId.get(p.planId);
    if (!record) {
      // Priced before costs were tracked: today's cost becomes the baseline.
      await PlanCost.updateOne({ planId: p.planId }, { $setOnInsert: { kind, costKobo: cost } }, { upsert: true });
    } else if (record.disabledAt) {
      disabled.add(p.planId);
      if (record.costKobo !== cost) await PlanCost.updateOne({ planId: p.planId }, { $set: { costKobo: cost } });
    } else if (record.costKobo !== cost) {
      disabled.add(p.planId);
      // Conditional, so concurrent requests raise only one alert.
      const { modifiedCount } = await PlanCost.updateOne(
        { planId: p.planId, disabledAt: null },
        { $set: { costKobo: cost, changedFromKobo: record.costKobo, disabledAt: new Date() } }
      );
      if (modifiedCount) changes.push({ name: p.name, from: record.costKobo, to: cost });
    }
  }

  if (changes.length) await notifyAdmins(changes);
  return disabled;
};

// An admin saved a price: enable the plan against the cost they were shown.
// Without one, the next review takes the live cost as the baseline.
const accept = async (kind, planId, costSeenNaira) => {
  const cost = toKobo(costSeenNaira);
  if (!costSeenNaira || !Number.isFinite(cost)) return PlanCost.deleteOne({ planId });
  return PlanCost.updateOne(
    { planId },
    { $set: { kind, costKobo: cost, disabledAt: null }, $unset: { changedFromKobo: '' } },
    { upsert: true }
  );
};

const forget = (planId) => PlanCost.deleteOne({ planId });

// For the admin price list: which plans are disabled and why, in Naira.
const changesFor = async (planIds) => {
  const rows = await PlanCost.find({ planId: { $in: planIds }, disabledAt: { $ne: null } }).lean();
  return new Map(rows.map((r) => [r.planId, { from: r.changedFromKobo / 100, to: r.costKobo / 100 }]));
};

module.exports = { review, accept, forget, changesFor };
