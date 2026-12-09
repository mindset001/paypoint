// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');

const User = require('../src/models/User');
const otp = require('../src/utils/otp');
const env = require('../src/config/env');
const emailService = require('../src/services/email.service');
const authService = require('../src/modules/auth/auth.service');

const input = { firstName: 'A', lastName: 'B', email: 'a@b.com', phone: '08012345678', password: 'Passw0rd!' };

let saved;
test.beforeEach(() => {
  saved = { findOne: User.findOne, count: User.countDocuments, save: otp.save, send: emailService.sendOtpEmail, max: env.MAX_ACCOUNTS_PER_IP };
  User.findOne = async () => null;
  otp.save = async () => {};
  emailService.sendOtpEmail = async () => {};
  env.MAX_ACCOUNTS_PER_IP = 1;
});
test.afterEach(() => {
  User.findOne = saved.findOne;
  User.countDocuments = saved.count;
  otp.save = saved.save;
  emailService.sendOtpEmail = saved.send;
  env.MAX_ACCOUNTS_PER_IP = saved.max;
});

test('rejects registration when the IP already has an account', async () => {
  let queried;
  User.countDocuments = async (q) => { queried = q; return 1; };
  await assert.rejects(authService.register({ ...input, ip: '1.2.3.4' }), (e) => e.statusCode === 403);
  assert.deepStrictEqual(queried, { registrationIp: '1.2.3.4' });
});

test('allows registration from a fresh IP and stores the IP with the pending signup', async () => {
  User.countDocuments = async () => 0;
  let pending;
  otp.save = async (_k, _c, payload) => { pending = payload; };
  await authService.register({ ...input, ip: '1.2.3.4' });
  assert.strictEqual(pending.ip, '1.2.3.4');
});

test('respects a higher MAX_ACCOUNTS_PER_IP', async () => {
  env.MAX_ACCOUNTS_PER_IP = 3;
  User.countDocuments = async () => 2;
  await authService.register({ ...input, ip: '1.2.3.4' });
  User.countDocuments = async () => 3;
  await assert.rejects(authService.register({ ...input, ip: '1.2.3.4' }), (e) => e.statusCode === 403);
});

test('MAX_ACCOUNTS_PER_IP=0 disables the check', async () => {
  env.MAX_ACCOUNTS_PER_IP = 0;
  User.countDocuments = async () => { throw new Error('should not be queried'); };
  await authService.register({ ...input, ip: '1.2.3.4' });
});
