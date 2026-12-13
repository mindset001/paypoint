const test = require('node:test');
const assert = require('node:assert');
const AjoPlan = require('../src/models/AjoPlan');
const AjoContribution = require('../src/models/AjoContribution');
const AjoPayout = require('../src/models/AjoPayout');
const { getAjoPlans } = require('../src/modules/admin/ajoReport.service');

test('reports members, who has paid this cycle and who collects next', async (t) => {
  const member = (id, firstName) => ({ userId: { _id: id, firstName, lastName: 'X', phone: { number: '080' } } });
  const plan = {
    _id: 'p1', name: 'Family', mode: 'group', status: 'active', currentCycle: 2, amountKobo: 100,
    rotationOrder: ['a', 'b'], members: [member('a', 'Ada'), member('b', 'Bayo')], creatorId: null,
  };
  const chain = { sort: () => chain, skip: () => chain, limit: () => chain, populate: () => chain, lean: async () => [plan] };
  t.mock.method(AjoPlan, 'find', () => chain);
  t.mock.method(AjoPlan, 'countDocuments', async () => 1);
  t.mock.method(AjoPlan, 'distinct', async () => ['a', 'b']);
  t.mock.method(AjoContribution, 'aggregate', async () => [{ total: 300 }]);
  t.mock.method(AjoPayout, 'aggregate', async () => []);
  const rows = [
    { planId: 'p1', userId: 'a', cycleNumber: 1, status: 'paid', amountKobo: 100 },
    { planId: 'p1', userId: 'a', cycleNumber: 2, status: 'paid', amountKobo: 100 },
    { planId: 'p1', userId: 'b', cycleNumber: 1, status: 'forced', amountKobo: 100 },
    { planId: 'p1', userId: 'b', cycleNumber: 2, status: 'pending', amountKobo: 100 },
  ];
  t.mock.method(AjoContribution, 'find', () => ({ select: () => ({ lean: async () => rows }) }));

  const data = await getAjoPlans();
  const [p] = data.plans;
  assert.strictEqual(p.nextRecipient, 'Bayo X');
  assert.deepStrictEqual(p.members.map((m) => [m.cycleStatus, m.contributedKobo]), [['paid', 200], ['pending', 0]]);
  assert.strictEqual(p.contributedKobo, 200);
  assert.deepStrictEqual(data.summary, { activePlans: 1, peopleSaving: 2, totalContributed: 300, totalPaidOut: 0 });
});
