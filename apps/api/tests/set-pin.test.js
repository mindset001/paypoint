const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const { setPin } = require('../src/modules/auth/auth.service');

const run = (t, matchedCount) => {
  const calls = [];
  t.mock.method(User, 'hashPin', async () => 'hashed');
  t.mock.method(User, 'updateOne', async (q, u) => { calls.push([q, u]); return { matchedCount }; });
  return calls;
};

test('sets a first PIN only where none exists', async (t) => {
  const calls = run(t, 1);
  await setPin('u1', '1234');
  assert.deepStrictEqual(calls[0], [{ _id: 'u1', pinHash: null }, { $set: { pinHash: 'hashed' } }]);
});

test('refuses to overwrite an existing PIN', async (t) => {
  run(t, 0);
  await assert.rejects(setPin('u1', '9999'), (e) => e.statusCode === 409);
});
