const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const { markupKobo, clean } = require('../src/utils/agentMarkup');
const { getSales } = require('../src/modules/agent/agent.service');

test('percentage markup is taken from the amount, fixed markup is per item', () => {
  const settings = { data: { type: 'fixed', value: 50 }, airtime: { type: 'percent', value: 2 } };
  assert.strictEqual(markupKobo(settings, 'airtime', 100000), 2000);
  assert.strictEqual(markupKobo(settings, 'data', 100000), 5000);
  assert.strictEqual(markupKobo(settings, 'bulk_data', 500000, 4), 20000);
  assert.strictEqual(markupKobo(settings, 'cable', 100000), 0);
  assert.strictEqual(markupKobo(undefined, 'airtime', 100000), 0);
});

test('agents cannot save absurd or invalid markups', () => {
  assert.deepStrictEqual(clean({ data: { type: 'fixed', value: 100 }, cable: { type: 'percent', value: 0 } }), { data: { type: 'fixed', value: 100 } });
  assert.throws(() => clean({ airtime: { type: 'percent', value: 90 } }), /at most 30%/);
  assert.throws(() => clean({ data: { type: 'fixed', value: 999999 } }), /at most/);
  assert.throws(() => clean({ data: { type: 'bribe', value: 5 } }), /percentage or a fixed/);
});

const purchase = (extra = {}) => new Transaction({
  reference: 'r', userId: '64b000000000000000000001', walletId: '64b000000000000000000002', type: 'airtime', direction: 'debit',
  amount: 100000, balanceBefore: 0, balanceAfter: 0, ...extra,
});
const asUser = (t, user) => t.mock.method(require('mongoose'), 'model', () => ({ findById: () => ({ select: () => ({ lean: async () => user }) }) }));

test("an agent's purchase is stamped with their markup when it is created", async (t) => {
  asUser(t, { role: 'agent', agentMarkups: { airtime: { type: 'percent', value: 2 } } });
  const tx = purchase();
  await new Promise((resolve, reject) => tx.validate().then(resolve, reject));
  // Run just our hook: the schema's own pre-save middleware.
  const hook = Transaction.schema.s.hooks._pres.get('save').find((h) => h.fn.name === 'recordAgentMarkup');
  await hook.fn.call(tx);
  assert.strictEqual(tx.meta.agentMarkup, 2000);
});

test("customers' purchases are left alone, and a lookup failure never blocks a purchase", async (t) => {
  const hook = () => Transaction.schema.s.hooks._pres.get('save').find((h) => h.fn.name === 'recordAgentMarkup').fn;
  asUser(t, { role: 'customer', agentMarkups: { airtime: { type: 'percent', value: 2 } } });
  const tx = purchase();
  await hook().call(tx);
  assert.strictEqual(tx.meta.agentMarkup, undefined);
  t.mock.restoreAll();
  t.mock.method(require('mongoose'), 'model', () => { throw new Error('db down'); });
  await hook().call(purchase());
});

test('the sales view reports profit and what customers were charged', async (t) => {
  t.mock.method(Transaction, 'aggregate', async () => [{ salesToday: 1, sales7: 2, sales30: 3, salesAll: 4, profitToday: 100, profit7: 300, profit30: 500, profitAll: 900, costAll: 10000 }]);
  t.mock.method(Transaction, 'find', () => ({ sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [
    { reference: 'r1', type: 'data', amount: 5000, createdAt: new Date(), meta: { agentMarkup: 500, phone: '0803' } },
    { reference: 'r2', type: 'bulk_data', amount: 9000, createdAt: new Date(), meta: { agentMarkup: 300, recipients: [{}, {}, {}] } },
  ] }) }) }) }));
  const r = await getSales('64b000000000000000000001');
  assert.strictEqual(r.chargedToCustomersKobo, 10900);
  assert.deepStrictEqual(r.recent.map((s) => [s.chargeKobo, s.profitKobo, s.recipient]), [[5500, 500, '0803'], [9300, 300, '3 numbers']]);
});
