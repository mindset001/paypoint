const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const { getDuplicateIds } = require('../src/modules/admin/duplicateIds.service');

test('lists accounts that share a NIN, with the number masked', async (t) => {
  const pipelines = [];
  t.mock.method(User, 'aggregate', async (pipeline) => {
    pipelines.push(pipeline);
    return pipelines.length === 1
      ? [{ _id: '12345678901', count: 2, accounts: [
          { _id: 'a', firstName: 'Ada', lastName: 'Obi', phone: '0801', status: 'active', verifiedAt: new Date() },
          { _id: 'b', firstName: 'Ada', lastName: 'Obi', status: 'suspended' },
        ] }]
      : [];
  });
  const { groups } = await getDuplicateIds();
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].type, 'NIN');
  assert.strictEqual(groups[0].masked, '•••••••8901');
  assert.ok(!JSON.stringify(groups).includes('12345678901'));
  assert.deepStrictEqual(groups[0].accounts.map((a) => [a.name, a.verified]), [['Ada Obi', true], ['Ada Obi', false]]);
  assert.deepStrictEqual(pipelines[0][2], { $match: { count: { $gt: 1 } } });
});
