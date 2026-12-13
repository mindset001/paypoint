process.env.JWT_ACCESS_SECRET ||= 'test-access';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh';
const test = require('node:test');
const assert = require('node:assert');
const Session = require('../src/models/Session');
const User = require('../src/models/User');
const sessions = require('../src/services/session.service');

const user = { _id: '64b000000000000000000001', role: 'customer', status: 'active' };

// A tiny in-memory stand-in for the collection.
const setup = (t) => {
  const rows = new Map();
  t.mock.method(Session, 'create', async (d) => { rows.set(String(d._id), { ...d, createdAt: new Date() }); });
  t.mock.method(Session, 'findOne', async (q) => {
    const r = rows.get(String(q._id));
    return r && r.expiresAt > new Date() ? { ...r } : null;
  });
  t.mock.method(Session, 'updateOne', async (q, u) => { Object.assign(rows.get(String(q._id)) ?? {}, u.$set); });
  t.mock.method(Session, 'deleteOne', async (q) => { rows.delete(String(q._id)); });
  t.mock.method(User, 'findById', async () => user);
  return rows;
};
const only = (rows) => [...rows.values()][0];

test('refresh rotates the token', async (t) => {
  setup(t);
  const first = await sessions.create(user);
  const second = await sessions.refresh(first.refreshToken);
  assert.notStrictEqual(second.refreshToken, first.refreshToken);
  await sessions.refresh(second.refreshToken);
});

test('a signed-out token cannot be refreshed', async (t) => {
  const rows = setup(t);
  const { refreshToken } = await sessions.create(user);
  await sessions.revoke(only(rows)._id);
  await assert.rejects(sessions.refresh(refreshToken), (e) => e.statusCode === 401);
});

test('reusing an old token after the grace period ends the session', async (t) => {
  const rows = setup(t);
  const first = await sessions.create(user);
  await sessions.refresh(first.refreshToken);
  await sessions.refresh(first.refreshToken); // within grace: a second tab
  only(rows).rotatedAt = new Date(Date.now() - 2 * 60 * 1000);
  await assert.rejects(sessions.refresh(first.refreshToken));
  assert.strictEqual(rows.size, 0);
});

test('a session never outlives the 12-hour maximum', async (t) => {
  const rows = setup(t);
  const first = await sessions.create(user);
  only(rows).createdAt = new Date(Date.now() - sessions.MAX_MS + 60 * 1000);
  await sessions.refresh(first.refreshToken);
  assert.ok(only(rows).expiresAt - Date.now() <= 60 * 1000);
});

test('tokens issued before this change are rejected', async (t) => {
  setup(t);
  const jwt = require('../src/utils/jwt');
  const old = jwt.generateRefreshToken({ userId: user._id, role: 'customer' });
  await assert.rejects(sessions.refresh(old), (e) => e.statusCode === 401);
});

test('each request restarts the 30-minute idle timer', async (t) => {
  let update;
  t.mock.method(Session, 'updateOne', async (q, u) => { update = u; return { matchedCount: 1 }; });
  assert.strictEqual(sessions.IDLE_MS, 30 * 60 * 1000);
  assert.strictEqual(await sessions.touch('abc', user._id), true);
  const [idle] = update[0].$set.expiresAt.$min;
  assert.ok(Math.abs(idle - Date.now() - sessions.IDLE_MS) < 1000);
  assert.strictEqual(await sessions.touch(undefined, user._id), false);
});
