const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const AjoPlan = require('../src/models/AjoPlan');
const AjoContribution = require('../src/models/AjoContribution');
const AjoPayout = require('../src/models/AjoPayout');
const Transaction = require('../src/models/Transaction');
const walletService = require('../src/modules/wallet/wallet.service');
const ledger = require('../src/services/ledger.service');
const notify = require('../src/modules/notifications/notifications.service');
const scheduler = require('../src/services/ajoScheduler.service');

const run = async (t, mode, statuses) => {
  const plan = { _id: 'p', mode, currentCycle: 1, totalCycles: 1, rotationOrder: ['u'], creatorId: 'u', members: [], save: async () => {} };
  const rows = statuses.map((status) => ({ status, amountKobo: 1000 }));
  t.mock.method(AjoPlan, 'find', async () => [plan]);
  t.mock.method(AjoContribution, 'find', async () => rows);
  t.mock.method(mongoose, 'startSession', async () => ({ startTransaction() {}, commitTransaction: async () => {}, abortTransaction: async () => {}, endSession() {} }));
  const credit = t.mock.method(walletService, 'credit', async () => ({ wallet: { _id: 'w' }, balanceBefore: 0, balanceAfter: 0 }));
  t.mock.method(Transaction, 'create', async () => [{ _id: 't' }]);
  t.mock.method(ledger, 'record', async () => {});
  t.mock.method(AjoPayout, 'create', async () => {});
  t.mock.method(notify, 'createNotification', async () => {});
  await scheduler.advanceCycles();
  assert.strictEqual(plan.status, 'completed');
  return credit.mock.calls.map((c) => c.arguments[1]);
};

for (const mode of ['solo', 'group']) {
  test(`${mode}: forced contributions are never paid out`, async (t) => {
    assert.deepStrictEqual(await run(t, mode, ['paid', 'forced']), [1000]);
  });
  test(`${mode}: nothing is credited when nothing was collected`, async (t) => {
    assert.deepStrictEqual(await run(t, mode, ['forced', 'forced']), []);
  });
}
