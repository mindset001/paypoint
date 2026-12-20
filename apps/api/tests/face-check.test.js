const test = require('node:test');
const assert = require('node:assert');
const Dojah = require('../src/providers/dojah/dojah.client');
const settings = require('../src/services/settings.service');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const faceCheck = require('../src/services/faceCheck.service');

const selfie = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]).toString('base64')}`;
const live = { entity: { liveness: { liveness_check: true }, face: { multiface_detected: false } } };
const idRecord = (match) => ({ entity: { firstname: 'Ada', surname: 'Obi', selfie_verification: { match } } });

test('passes a live selfie that matches the NIN photo, sending bare base64', async (t) => {
  let sent;
  t.mock.method(Dojah, 'checkLiveness', async (image) => { sent = image; return live; });
  t.mock.method(Dojah, 'verifyNinSelfie', async () => idRecord(true));
  assert.deepStrictEqual(await faceCheck.check({ nin: '1' }, selfie), { firstName: 'Ada', lastName: 'Obi' });
  assert.ok(!sent.startsWith('data:'));
});

test('uses the BVN record when that is what the user verified with', async (t) => {
  t.mock.method(Dojah, 'checkLiveness', async () => live);
  const bvn = t.mock.method(Dojah, 'verifyBvnSelfie', async () => ({ entity: { first_name: 'Bayo', last_name: 'Eze', selfie_verification: { match: true } } }));
  assert.deepStrictEqual(await faceCheck.check({ bvn: '2' }, selfie), { firstName: 'Bayo', lastName: 'Eze' });
  assert.strictEqual(bvn.mock.callCount(), 1);
});

test('rejects a non-live selfie without paying for the ID match', async (t) => {
  t.mock.method(Dojah, 'checkLiveness', async () => ({ entity: { liveness: { liveness_check: false } } }));
  const match = t.mock.method(Dojah, 'verifyNinSelfie', async () => idRecord(true));
  await assert.rejects(faceCheck.check({ nin: '1' }, selfie), /live face/);
  assert.strictEqual(match.mock.callCount(), 0);
});

test("rejects a face that is not the NIN holder's, and a missing selfie", async (t) => {
  t.mock.method(Dojah, 'checkLiveness', async () => live);
  t.mock.method(Dojah, 'verifyNinSelfie', async () => idRecord(false));
  await assert.rejects(faceCheck.check({ nin: '1' }, selfie), /does not match/);
  await assert.rejects(faceCheck.check({ nin: '1' }, undefined), /selfie/);
});

test('face verification needs a NIN or BVN on file first', async (t) => {
  t.mock.method(User, 'findById', () => ({ select: async () => ({ kyc: {} }) }));
  await assert.rejects(faceCheck.verifyUser('u', selfie), (e) => e.statusCode === 403);
});

test('new accounts must complete it; older ones only when requireAll is on', () => {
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

test('split payments that add up past the threshold need a selfie', async (t) => {
  payouts(t, { sent: [{ amount: 60000 }] });
  await assert.rejects(faceCheck.requireForPayout('u', 50000), /Face check required/);
});

test('a fresh selfie allows the payout, and off means no checks', async (t) => {
  payouts(t, { fresh: true });
  await faceCheck.requireForPayout('u', 200000);
  payouts(t, { enabled: false });
  await faceCheck.requireForPayout('u', 200000);
});
