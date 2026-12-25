const test = require('node:test');
const assert = require('node:assert');
const Transaction = require('../src/models/Transaction');
const { getEarnings, startOfToday } = require('../src/modules/agent/agent.service');
const router = require('../src/modules/agent/agent.routes');

test('"today" starts at midnight in Nigeria (UTC+1)', () => {
  assert.strictEqual(startOfToday(new Date('2026-12-25T10:00:00Z')).toISOString(), '2026-12-24T23:00:00.000Z');
  // 23:30 UTC is already the next day in Nigeria.
  assert.strictEqual(startOfToday(new Date('2026-12-25T23:30:00Z')).toISOString(), '2026-12-25T23:00:00.000Z');
});

test('only the agent\'s own successful credits and purchases are counted', async (t) => {
  const agg = t.mock.method(Transaction, 'aggregate', async () => [
    { _id: 'cashback', today: 100, last7Days: 300, last30Days: 900, allTime: 1500 },
    { _id: 'purchases', today: 5000, last7Days: 9000, last30Days: 20000, allTime: 40000, countToday: 1, count7Days: 3, count30Days: 8, countAll: 15 },
  ]);
  t.mock.method(Transaction, 'find', () => ({ sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [{ amount: 100, createdAt: new Date() }] }) }) }) }));
  const result = await getEarnings('agent-1');
  const match = agg.mock.calls[0].arguments[0][0].$match;
  assert.strictEqual(match.userId, 'agent-1');
  assert.strictEqual(match.status, 'success');
  assert.deepStrictEqual(result.cashbackKobo, { today: 100, last7Days: 300, last30Days: 900, allTime: 1500 });
  assert.deepStrictEqual(result.bonusesKobo, { today: 0, last7Days: 0, last30Days: 0, allTime: 0 });
  assert.deepStrictEqual(result.purchaseCount, { today: 1, last7Days: 3, last30Days: 8, allTime: 15 });
  assert.strictEqual(result.recentCashback.length, 1);
});

test('the route is for agents only', () => {
  const route = router.stack.find((l) => l.route?.path === '/earnings').route;
  const check = route.stack[1].handle;
  const outcome = (role) => { let ok = null; check({ user: { role } }, { status: () => ({ json: () => { ok = false; } }) }, () => { ok = true; }); return ok; };
  assert.strictEqual(outcome('agent'), true);
  assert.strictEqual(outcome('customer'), false);
});
