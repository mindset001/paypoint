const test = require('node:test');
const assert = require('node:assert');
const Dojah = require('../src/providers/dojah/dojah.client');
const settings = require('../src/services/settings.service');
const User = require('../src/models/User');
const FaceReference = require('../src/models/FaceReference');
const Transaction = require('../src/models/Transaction');
const faceCheck = require('../src/services/faceCheck.service');

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]).toString('base64');
const selfie = `data:image/jpeg;base64,${jpeg}`;
const live = { entity: { liveness: { liveness_check: true }, face: { multiface_detected: false } } };

const setup = (t, { reference = null, match = true, liveness = live } = {}) => {
  t.mock.method(Dojah, 'checkLiveness', async () => liveness);
  t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(FaceReference, 'findOne', async () => reference);
  return {
    create: t.mock.method(FaceReference, 'create', async () => {}),
    compare: t.mock.method(Dojah, 'compareFaces', async () => ({ entity: { match } })),
  };
};

test('the first live selfie becomes the reference, with no NIN or BVN', async (t) => {
  const { create, compare } = setup(t);
  await faceCheck.verifyUser('u', selfie);
  assert.deepStrictEqual(create.mock.calls[0].arguments[0], { userId: 'u', image: jpeg });
  assert.strictEqual(compare.mock.callCount(), 0);
});

test('later selfies must match the reference, which is never replaced', async (t) => {
  const { create } = setup(t, { reference: { image: 'first' }, match: false });
  await assert.rejects(faceCheck.verifyUser('u', selfie), /does not match/);
  assert.strictEqual(create.mock.callCount(), 0);
});

test('rejects a non-live or missing selfie without saving it', async (t) => {
  const { create } = setup(t, { liveness: { entity: { liveness: { liveness_check: false } } } });
  await assert.rejects(faceCheck.verifyUser('u', selfie), /live face/);
  await assert.rejects(faceCheck.verifyUser('u', undefined), /selfie/);
  assert.strictEqual(create.mock.callCount(), 0);
});

test('new accounts must set it up; older ones only when requireAll is on', () => {
  const config = { enabled: true, requireAll: false, enabledAt: '2026-12-20T00:00:00Z' };
  const older = { createdAt: new Date('2026-12-01') };
  const newer = { createdAt: new Date('2026-12-21') };
  assert.strictEqual(faceCheck.isRequired(config, newer), true);
  assert.strictEqual(faceCheck.isRequired(config, older), false);
  assert.strictEqual(faceCheck.isRequired({ ...config, requireAll: true }, older), true);
  assert.strictEqual(faceCheck.isRequired({ ...config, enabled: false }, newer), false);
  assert.strictEqual(faceCheck.isRequired(config, { ...newer, kyc: { faceVerifiedAt: new Date() } }), false);
});

const payouts = (t, { enabled = true, sent = [], fresh = false }) => {
  t.mock.method(settings, 'get', async () => ({ enabled, payoutThresholdNGN: 1000 }));
  t.mock.method(Transaction, 'find', () => ({ select: () => ({ lean: async () => sent }) }));
  return t.mock.method(User, 'updateOne', async () => ({ modifiedCount: fresh ? 1 : 0 }));
};

test('small payouts need no selfie', async (t) => {
  const used = payouts(t, {});
  await faceCheck.requireForPayout('u', 50000);
  assert.strictEqual(used.mock.callCount(), 0);
});

test('split payments that add up past the threshold need one', async (t) => {
  payouts(t, { sent: [{ amount: 60000 }] });
  await assert.rejects(faceCheck.requireForPayout('u', 50000), /Face check required/);
});

test('a fresh selfie allows the payout, and off means no checks', async (t) => {
  payouts(t, { fresh: true });
  await faceCheck.requireForPayout('u', 200000);
  payouts(t, { enabled: false });
  await faceCheck.requireForPayout('u', 200000);
});
