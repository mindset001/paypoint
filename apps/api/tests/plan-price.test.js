const test = require('node:test');
const assert = require('node:assert');
const PlanCost = require('../src/models/PlanCost');
const adminAlert = require('../src/services/adminAlert.service');
const guard = require('../src/services/planPriceGuard.service');

const prices = { mtn1: { customer: 30000, agent: 29000 } };
const pkg = (rawAmount, planId = 'mtn1') => ({ planId, name: 'MTN 1GB', rawAmount });

const setup = (t, record) => {
  const writes = [];
  const alerts = [];
  t.mock.method(PlanCost, 'find', () => ({ lean: async () => (record ? [record] : []) }));
  t.mock.method(PlanCost, 'updateOne', async (q, u) => { writes.push(u); return { modifiedCount: 1 }; });
  t.mock.method(adminAlert, 'alertAdmins', async (a) => { alerts.push(a); });
  return { writes, alerts };
};

test('disables the plan and alerts admins when the cost changes', async (t) => {
  const { writes, alerts } = setup(t, { planId: 'mtn1', costKobo: 25000, disabledAt: null });
  const disabled = await guard.review('data', [pkg(270)], prices);
  assert.ok(disabled.has('mtn1'));
  assert.strictEqual(writes[0].$set.changedFromKobo, 25000);
  assert.match(alerts[0].body, /MTN 1GB: ₦250 → ₦270/);
});

test('a price drop counts as a change too', async (t) => {
  setup(t, { planId: 'mtn1', costKobo: 25000, disabledAt: null });
  assert.ok((await guard.review('data', [pkg(240)], prices)).has('mtn1'));
});

test('leaves an unchanged plan alone', async (t) => {
  const { writes, alerts } = setup(t, { planId: 'mtn1', costKobo: 25000, disabledAt: null });
  assert.strictEqual((await guard.review('data', [pkg(250)], prices)).size, 0);
  assert.strictEqual(writes.length + alerts.length, 0);
});

test('stays disabled without alerting again', async (t) => {
  const { alerts } = setup(t, { planId: 'mtn1', costKobo: 27000, disabledAt: new Date() });
  assert.ok((await guard.review('data', [pkg(270)], prices)).has('mtn1'));
  assert.strictEqual(alerts.length, 0);
});

test('records a baseline for plans priced before tracking, and ignores unpriced ones', async (t) => {
  const { writes, alerts } = setup(t);
  assert.strictEqual((await guard.review('data', [pkg(250), pkg(99, 'other')], prices)).size, 0);
  assert.deepStrictEqual(writes, [{ $setOnInsert: { kind: 'data', costKobo: 25000 } }]);
  assert.strictEqual(alerts.length, 0);
});

test('a failed alert does not re-enable the plan', async (t) => {
  setup(t, { planId: 'mtn1', costKobo: 25000, disabledAt: null });
  adminAlert.alertAdmins.mock.mockImplementation(async () => { throw new Error('mail down'); });
  assert.ok((await guard.review('data', [pkg(270)], prices)).has('mtn1'));
});
