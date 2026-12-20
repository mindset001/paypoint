const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');
const faceCheck = require('../src/services/faceCheck.service');
const reminders = require('../src/modules/admin/faceReminder.service');

const setup = (t, { enabled = true } = {}) => {
  t.mock.method(faceCheck, 'getSettings', async () => ({ enabled }));
  t.mock.method(User, 'countDocuments', async () => 10);
  const query = t.mock.method(User, 'find', () => ({ select: () => ({ lean: async () => [{ _id: 'a' }, { _id: 'b' }, { _id: 'c' }] }) }));
  t.mock.method(Notification, 'distinct', async () => ['b']); // reminded this week
  const insert = t.mock.method(Notification, 'insertMany', async () => {});
  return { query, insert };
};

test('reminds only people who have not verified and were not reminded this week', async (t) => {
  const { query, insert } = setup(t);
  assert.deepStrictEqual(await reminders.sendReminders(), { sent: 2, alreadyRemindedThisWeek: 1 });
  assert.deepStrictEqual(insert.mock.calls[0].arguments[0].map((d) => d.userId), ['a', 'c']);
  assert.strictEqual(query.mock.calls[0].arguments[0]['kyc.faceVerifiedAt'], null);
  assert.strictEqual(insert.mock.calls[0].arguments[0][0].meta.faceReminder, true);
});

test('uses the deadline wording when a date is given', async (t) => {
  const { insert } = setup(t);
  await reminders.sendReminders({ deadline: '5 January' });
  assert.match(insert.mock.calls[0].arguments[0][0].title, /from 5 January/);
});

test('refuses to remind while face checks are off', async (t) => {
  const { insert } = setup(t, { enabled: false });
  await assert.rejects(reminders.sendReminders(), (e) => e.statusCode === 400);
  assert.strictEqual(insert.mock.callCount(), 0);
});

test('reports who has verified and who is due a reminder', async (t) => {
  setup(t);
  assert.deepStrictEqual(await reminders.getStats(), { users: 10, verified: 7, notVerified: 3, dueForReminder: 2 });
});
