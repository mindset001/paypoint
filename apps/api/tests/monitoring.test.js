const test = require('node:test');
const assert = require('node:assert');
const Transaction = require('../src/models/Transaction');
const User = require('../src/models/User');
const settings = require('../src/services/settings.service');
const adminAlert = require('../src/services/adminAlert.service');
const moneyCheck = require('../src/modules/admin/moneyCheck.service');
const monitoring = require('../src/services/monitoring.service');

const quiet = (t, over = {}) => {
  t.mock.method(Transaction, 'countDocuments', async () => over.tx ?? 0);
  t.mock.method(User, 'countDocuments', async () => over.users ?? 0);
  t.mock.method(Transaction, 'aggregate', async () => []);
  t.mock.method(moneyCheck, 'getMoneyCheck', async () => ({ ajoPaidOverKobo: 0, differenceKobo: null }));
  const store = { ...(over.store ?? {}) };
  t.mock.method(settings, 'get', async (key, fallback) => store[key] ?? fallback);
  t.mock.method(settings, 'set', async (key, value) => { store[key] = value; });
  return { store, alerts: t.mock.method(adminAlert, 'alertAdmins', async () => {}) };
};

test('a normal hour raises no alerts', async (t) => {
  const { alerts } = quiet(t);
  assert.deepStrictEqual(await monitoring.runChecks(), []);
  assert.strictEqual(alerts.mock.callCount(), 0);
});

test('a spike alerts once, then stays quiet for six hours', async (t) => {
  const { alerts } = quiet(t, { tx: 12 });
  const now = new Date('2026-12-21T10:00:00Z');
  assert.ok((await monitoring.runChecks(now)).includes('failed-spike'));
  assert.deepStrictEqual(await monitoring.runChecks(new Date(now.getTime() + 60 * 60 * 1000)), []);
  const later = await monitoring.runChecks(new Date(now.getTime() + 7 * 60 * 60 * 1000));
  assert.ok(later.includes('failed-spike'));
  assert.ok(alerts.mock.callCount() >= 2);
});

test('one failing check does not stop the others', async (t) => {
  quiet(t, { users: 25 });
  t.mock.method(Transaction, 'countDocuments', async () => { throw new Error('db hiccup'); });
  assert.ok((await monitoring.runChecks()).includes('signup-surge'));
});

test('the summary is emailed once a day, not before 07:00 Nigerian time, and never as a pop-up', async (t) => {
  const { alerts } = quiet(t);
  assert.strictEqual(await monitoring.sendDailySummary(new Date('2026-12-21T05:00:00Z')), false);
  assert.strictEqual(await monitoring.sendDailySummary(new Date('2026-12-21T06:30:00Z')), true);
  assert.strictEqual(await monitoring.sendDailySummary(new Date('2026-12-21T18:00:00Z')), false);
  assert.strictEqual(await monitoring.sendDailySummary(new Date('2026-12-22T06:30:00Z')), true);
  assert.strictEqual(alerts.mock.calls[0].arguments[0].inApp, false);
  assert.match(alerts.mock.calls[0].arguments[0].body, /New users: 0/);
});
