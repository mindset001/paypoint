const test = require('node:test');
const assert = require('node:assert');
const Wallet = require('../src/models/Wallet');
const SavingsLock = require('../src/models/SavingsLock');
const AjoContribution = require('../src/models/AjoContribution');
const AjoPayout = require('../src/models/AjoPayout');
const Transaction = require('../src/models/Transaction');
const User = require('../src/models/User');
const settings = require('../src/services/settings.service');
const AidaPay = require('../src/providers/aidapay/aidapay.client');
const { getMoneyCheck } = require('../src/modules/admin/moneyCheck.service');

test('adds up what is owed, compares it with cash and flags Ajo overpayments', async (t) => {
  const sum = (Model, value) => t.mock.method(Model, 'aggregate', async () => [{ total: value }]);
  sum(Wallet, 5000); sum(SavingsLock, 2000); sum(Transaction, 300);
  // Plan a still holds 1000; plan b paid out 700 more than it collected.
  t.mock.method(AjoContribution, 'aggregate', async () => [{ _id: 'a', total: 1000 }, { _id: 'b', total: 100 }]);
  t.mock.method(AjoPayout, 'aggregate', async () => [{ _id: 'b', total: 800 }]);
  const lean = (rows) => () => ({ select: () => ({ lean: async () => rows }) });
  t.mock.method(AjoPayout, 'find', lean([{ planId: 'b', recipientUserId: 'u1' }]));
  t.mock.method(User, 'find', lean([{ _id: 'u1', firstName: 'Ada', lastName: 'Obi' }]));
  t.mock.method(settings, 'get', async () => ({ bank: 6000, paystack: 1000 }));
  t.mock.method(AidaPay, 'getAccountInfo', async () => { throw new Error('down'); });

  const r = await getMoneyCheck();
  assert.strictEqual(r.owedKobo, 8300);
  assert.strictEqual(r.differenceKobo, -1300);
  assert.strictEqual(r.aidapayKobo, null);
  assert.strictEqual(r.ajoPaidOverKobo, 700);
  assert.deepStrictEqual(r.ajoOverpaid[0].recipients, [{ _id: 'u1', name: 'Ada Obi' }]);
});
