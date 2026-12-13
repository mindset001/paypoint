const test = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Otp = require('../src/models/Otp');
const Transaction = require('../src/models/Transaction');
const redis = require('../src/config/redis');
const otp = require('../src/utils/otp');
const fraud = require('../src/services/fraud.service');

// One account's counter, behaving like the two queries comparePin makes.
const account = async (t) => {
  const state = { pinAttempts: 0, pinLockedUntil: null };
  t.mock.method(User, 'findOneAndUpdate', async () => {
    if (state.pinLockedUntil > new Date()) return null;
    state.pinAttempts += 1;
    return { pinAttempts: state.pinAttempts };
  });
  t.mock.method(User, 'updateOne', async (q, u) => { Object.assign(state, u.$set); });
  const user = new User({ pinHash: await bcrypt.hash('1234', 4) });
  return { user, state };
};

test('the fifth wrong PIN locks the account, even against the right one', async (t) => {
  const { user } = await account(t);
  for (let i = 0; i < 4; i++) assert.strictEqual(await user.comparePin('0000'), false);
  await assert.rejects(user.comparePin('0000'), (e) => e.statusCode === 429);
  await assert.rejects(user.comparePin('1234'), (e) => e.statusCode === 429);
});

test('a correct PIN resets the count', async (t) => {
  const { user, state } = await account(t);
  await user.comparePin('0000');
  assert.strictEqual(await user.comparePin('1234'), true);
  assert.strictEqual(state.pinAttempts, 0);
});

test('parallel guesses cannot exceed the limit', async (t) => {
  const { user } = await account(t);
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => user.comparePin('0000')));
  assert.ok(results.filter((r) => r.status === 'fulfilled').length <= 4);
});

test('an emailed code stops working after 5 guesses', async (t) => {
  const record = { code: '123456', attempts: 0 };
  t.mock.method(Otp, 'findOneAndUpdate', async () => (record.attempts >= 5 ? null : (record.attempts++, record)));
  t.mock.method(Otp, 'deleteOne', async () => {});
  for (let i = 0; i < 5; i++) assert.strictEqual(await otp.verify('k', '000000'), false);
  assert.strictEqual(await otp.verify('k', '123456'), false);
});

test('the hourly limit still applies without Redis', async (t) => {
  t.mock.method(redis, 'incr', async () => { throw new Error('down'); });
  t.mock.method(Transaction, 'countDocuments', async () => 20);
  await assert.rejects(fraud.checkVelocity('u1'), (e) => e.statusCode === 429);
});
