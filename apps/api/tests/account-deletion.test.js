const test = require('node:test');
const assert = require('node:assert');

const User = require('../src/models/User');
const Wallet = require('../src/models/Wallet');
const SavingsLock = require('../src/models/SavingsLock');
const AjoPlan = require('../src/models/AjoPlan');
const BankAccount = require('../src/models/BankAccount');
const Notification = require('../src/models/Notification');
const Session = require('../src/models/Session');
const FaceReference = require('../src/models/FaceReference');
const svc = require('../src/services/accountDeletion.service');

const saved = {};
const stub = (obj, key, fn) => { (saved[obj.modelName + key] ||= [obj, key, obj[key]]); obj[key] = fn; };
test.afterEach(() => { for (const [o, k, v] of Object.values(saved)) o[k] = v; });

const makeUser = (over = {}) => ({
  _id: 'u1', role: 'customer', passwordHash: 'h',
  comparePassword: async (p) => p === 'right',
  save: async function () { this.saved = true; },
  ...over,
});
const noBlockers = () => {
  stub(Wallet, 'findOne', async () => ({ balance: 0, frozenAmount: 0 }));
  stub(SavingsLock, 'exists', async () => null);
  stub(AjoPlan, 'exists', async () => null);
};
const withUser = (u) => stub(User, 'findById', () => ({ select: async () => u }));

test('schedules deletion 7 days out after password check', async () => {
  const u = makeUser(); withUser(u); noBlockers();
  const r = await svc.requestDeletion('u1', { password: 'right' });
  const days = (r.scheduledFor - Date.now()) / 86400000;
  assert.ok(days > 6.99 && days <= 7);
  assert.ok(u.saved);
});

test('rejects wrong password', async () => {
  withUser(makeUser()); noBlockers();
  await assert.rejects(svc.requestDeletion('u1', { password: 'nope' }), /Password is incorrect/);
});

test('refuses while wallet has funds', async () => {
  withUser(makeUser());
  stub(Wallet, 'findOne', async () => ({ balance: 500, frozenAmount: 0 }));
  stub(SavingsLock, 'exists', async () => null);
  stub(AjoPlan, 'exists', async () => null);
  await assert.rejects(svc.requestDeletion('u1', { password: 'right' }), /wallet still has funds/);
});

test('refuses admins', async () => {
  withUser(makeUser({ role: 'admin' }));
  await assert.rejects(svc.requestDeletion('u1', { password: 'right' }), (e) => e.statusCode === 403);
});

test('purge anonymizes clean accounts and cancels ones that gained funds', async () => {
  const updates = [];
  stub(User, 'find', async () => [{ _id: 'clean' }, { _id: 'funded' }]);
  stub(User, 'updateOne', async (q, u) => { updates.push([q._id, u]); });
  stub(BankAccount, 'deleteMany', async () => {});
  stub(Notification, 'deleteMany', async () => {});
  stub(Session, 'deleteMany', async () => {});
  stub(FaceReference, 'deleteOne', async () => {});
  stub(Wallet, 'findOne', async ({ userId }) => ({ balance: userId === 'funded' ? 100 : 0, frozenAmount: 0 }));
  stub(SavingsLock, 'exists', async () => null);
  stub(AjoPlan, 'exists', async () => null);
  await svc.purgeDue();
  const clean = updates.find(([id]) => id === 'clean')[1];
  assert.strictEqual(clean.$set.firstName, 'Deleted');
  assert.ok('passwordHash' in clean.$unset && 'registrationIp' in clean.$unset);
  const funded = updates.find(([id]) => id === 'funded')[1];
  assert.deepStrictEqual(funded, { $unset: { deletion: '' } });
});
