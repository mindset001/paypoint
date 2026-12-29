process.env.RESEND_API_KEY = 'test-key';
const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const otp = require('../src/utils/otp');
const sessions = require('../src/services/session.service');
const emailService = require('../src/services/email.service');
const authService = require('../src/modules/auth/auth.service');
const { accountNameMatches } = require('../src/utils/names');
const { assertAccountUsable } = require('../src/modules/withdraw/withdraw.service');

const hours = (n) => n * 3600 * 1000;

test('bank names match in any order, with middle names, and against the verified name', () => {
  const user = { firstName: 'Moshood', lastName: 'Shittu', kyc: { verifiedName: 'Ademola Shittu' } };
  assert.ok(accountNameMatches('SHITTU MOSHOOD ADEMOLA', user));
  assert.ok(accountNameMatches('Moshood Shittu', user));
  assert.ok(accountNameMatches('ADEMOLA SHITTU', user)); // the name on their ID
  assert.ok(!accountNameMatches('CHUKWU OBI', user));
  assert.ok(!accountNameMatches('MOSHOOD ENTERPRISES', user));
  assert.ok(!accountNameMatches('', user));
});

test("a withdrawal to someone else's account name is refused", () => {
  const account = { accountName: 'CHUKWU OBI', createdAt: new Date(Date.now() - hours(100)) };
  assert.throws(() => assertAccountUsable({ firstName: 'Ada', lastName: 'Eze' }, account), /in your own name/);
});

test('a bank account added less than 24 hours ago cannot be withdrawn to yet', () => {
  const user = { firstName: 'Ada', lastName: 'Eze' };
  const fresh = { accountName: 'ADA EZE', createdAt: new Date(Date.now() - hours(2)) };
  assert.throws(() => assertAccountUsable(user, fresh), (e) => e.statusCode === 403 && /24 hours/.test(e.message));
  assertAccountUsable(user, { ...fresh, createdAt: new Date(Date.now() - hours(25)) });
});

const staff = { _id: 'a1', role: 'admin', status: 'active', passwordHash: 'h', email: { address: 'a@x.ng', verified: true },
  comparePassword: async () => true, save: async () => {} };
const stubLogin = (t, user) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => user, then: undefined }));
  t.mock.method(emailService, 'sendOtpEmail', async () => {});
};

test('staff passwords alone give no session — a code is emailed first', async (t) => {
  stubLogin(t, staff);
  const saved = [];
  t.mock.method(otp, 'save', async (key) => { saved.push(key); });
  const create = t.mock.method(sessions, 'create', async () => ({ accessToken: 'a', refreshToken: 'r' }));
  const result = await authService.login({ identifier: 'a@x.ng', password: 'pw', ip: '1.1.1.1' });
  assert.strictEqual(result.requiresCode, true);
  assert.ok(!result.accessToken);
  assert.deepStrictEqual(saved, ['staff:a1']);
  assert.strictEqual(create.mock.callCount(), 0);
});

test('customers sign in with a password only', async (t) => {
  stubLogin(t, { ...staff, role: 'customer' });
  t.mock.method(sessions, 'create', async () => ({ accessToken: 'a', refreshToken: 'r' }));
  const result = await authService.login({ identifier: 'a@x.ng', password: 'pw', ip: '1.1.1.1' });
  assert.strictEqual(result.accessToken, 'a');
});

test('the emailed code completes a staff sign-in; a wrong one does not', async (t) => {
  t.mock.method(User, 'findOne', async () => staff);
  t.mock.method(sessions, 'create', async () => ({ accessToken: 'a', refreshToken: 'r' }));
  t.mock.method(otp, 'verify', async (key, code) => key === 'staff:a1' && code === '123456');
  assert.strictEqual((await authService.verifyStaffLogin({ identifier: 'a@x.ng', code: '123456', ip: 'x' })).accessToken, 'a');
  await assert.rejects(authService.verifyStaffLogin({ identifier: 'a@x.ng', code: '000000', ip: 'x' }), (e) => e.statusCode === 400);
});

test('a customer account cannot use the staff code route', async (t) => {
  t.mock.method(User, 'findOne', async () => ({ ...staff, role: 'customer' }));
  await assert.rejects(authService.verifyStaffLogin({ identifier: 'a@x.ng', code: '123456', ip: 'x' }), (e) => e.statusCode === 400);
});
