const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const escapeRegex = require('../src/utils/escapeRegex');
const { search } = require('../src/modules/admin/search.service');

const chain = (rows) => { const c = { sort: () => c, limit: () => c, select: () => c, populate: () => c, lean: async () => rows }; return c; };
const stub = (t, users = [], txs = []) => ({
  users: t.mock.method(User, 'find', () => chain(users)),
  txs: t.mock.method(Transaction, 'find', () => chain(txs)),
});

test('typed punctuation is matched literally instead of breaking the query', async (t) => {
  const { users } = stub(t);
  await search('(ada+');
  const [byFirst] = users.mock.calls[0].arguments[0].$or;
  assert.ok(byFirst.firstName.test('(ada+'));
  assert.ok(!byFirst.firstName.test('adaaa'));
  assert.strictEqual(escapeRegex('a.b*'), 'a\\.b\\*');
});

test('refuses very short searches', async (t) => {
  stub(t);
  await assert.rejects(search('ab'), (e) => e.statusCode === 400);
});

test('finds transactions by exact reference and returns tidy rows', async (t) => {
  const { txs } = stub(t, [], [{ _id: 't', reference: 'PAY-1-AB', type: 'airtime', direction: 'debit', amount: 5000, status: 'failed',
    createdAt: new Date(), userId: { _id: 'u', firstName: 'Ada', lastName: 'Obi' } }]);
  const result = await search('PAY-1-AB');
  assert.ok(txs.mock.calls[0].arguments[0].$or.some((c) => c.reference === 'PAY-1-AB'));
  assert.deepStrictEqual(result.transactions[0].user, { _id: 'u', name: 'Ada Obi' });
  assert.strictEqual(result.transactions[0].amountKobo, 5000);
});

test('matches a pasted phone number in its different forms', async (t) => {
  const { users } = stub(t);
  await search('08012345678');
  assert.ok(users.mock.calls[0].arguments[0].$or.some((c) => c['phone.number']?.$in?.includes('+2348012345678')));
});
