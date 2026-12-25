// An agent sets what they add on top of their reseller price, per service.
// The app records it with each purchase so their dashboard can show what they
// charge customers and what they earn. No money moves: Paycen charges the
// agent the reseller price, and the agent collects their own price from the
// customer.

// Which markup setting applies to which kind of purchase.
const GROUP_OF = {
  airtime: 'airtime', bulk_airtime: 'airtime',
  data: 'data', bulk_data: 'data',
  cable: 'cable', electricity: 'electricity', exam: 'exam',
};
const GROUPS = ['airtime', 'data', 'cable', 'electricity', 'exam'];
const LIMITS = { percentMax: 30, fixedMaxNaira: 10000 };

const fail = (message) => Object.assign(new Error(message), { statusCode: 400 });

// Checks what an agent submitted and returns only valid settings.
const clean = (input = {}) => {
  const out = {};
  for (const group of GROUPS) {
    const entry = input[group];
    if (!entry || !(Number(entry.value) > 0)) continue;
    const value = Number(entry.value);
    if (entry.type === 'percent') {
      if (value > LIMITS.percentMax) throw fail(`A percentage markup can be at most ${LIMITS.percentMax}%`);
      out[group] = { type: 'percent', value };
    } else if (entry.type === 'fixed') {
      if (value > LIMITS.fixedMaxNaira) throw fail(`A fixed markup can be at most ₦${LIMITS.fixedMaxNaira.toLocaleString()}`);
      out[group] = { type: 'fixed', value };
    } else {
      throw fail('Choose a percentage or a fixed amount');
    }
  }
  return out;
};

// Markup in kobo for one purchase. `units` is how many numbers/items it covers
// (bulk purchases), since a fixed markup applies to each.
const markupKobo = (settings, type, amountKobo, units = 1) => {
  const entry = settings?.[GROUP_OF[type]];
  if (!entry) return 0;
  return entry.type === 'percent'
    ? Math.round((amountKobo * entry.value) / 100)
    : Math.round(entry.value * 100) * Math.max(1, units);
};

module.exports = { GROUP_OF, GROUPS, LIMITS, clean, markupKobo };
