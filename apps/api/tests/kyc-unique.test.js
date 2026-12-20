const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const Dojah = require('../src/providers/dojah/dojah.client');
const { submitKyc } = require('../src/modules/auth/auth.service');

test('a NIN already on another account is refused before any paid lookup', async (t) => {
  t.mock.method(User, 'findById', () => ({ select: async () => ({ firstName: 'A', lastName: 'B', kyc: {} }) }));
  const exists = t.mock.method(User, 'exists', async () => ({ _id: 'other' }));
  const lookup = t.mock.method(Dojah, 'lookupNin', async () => ({ entity: {} }));
  await assert.rejects(submitKyc('me', { nin: '12345678901' }), (e) => e.statusCode === 409 && /already linked/.test(e.message));
  assert.deepStrictEqual(exists.mock.calls[0].arguments[0], { _id: { $ne: 'me' }, 'kyc.nin': '12345678901' });
  assert.strictEqual(lookup.mock.callCount(), 0);
});
