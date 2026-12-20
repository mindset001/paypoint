const test = require('node:test');
const assert = require('node:assert');
const router = require('../src/modules/admin/admin.routes');

// Which roles get past a route's role check (the second handler is `authorize`).
const allowed = (method, path, role) => {
  const layer = router.stack.find((l) => l.route && l.route.path === path && l.route.methods[method]);
  assert.ok(layer, `no ${method} ${path} route`);
  const check = layer.route.stack[1].handle;
  let result = null;
  check({ user: { role } }, { status: () => ({ json: () => { result = false; } }) }, () => { result = true; });
  return result;
};

const can = (role, method, path) => allowed(method, path, role);

test('support can handle users, KYC and look things up — nothing that moves money', () => {
  for (const [m, p] of [['get', '/users'], ['get', '/users/:id'], ['post', '/users/:id/notify'], ['post', '/kyc/:id/approve'], ['get', '/transactions'], ['get', '/duplicate-ids']]) {
    assert.ok(can('support', m, p), `${m} ${p}`);
  }
  for (const [m, p] of [['get', '/stats'], ['get', '/money-check'], ['post', '/withdrawals/:id/approve'], ['get', '/ledger'], ['get', '/savings'],
    ['get', '/users/export'], ['patch', '/users/:id/role'], ['get', '/settings/features'], ['get', '/audit-log'], ['post', '/announcements']]) {
    assert.ok(!can('support', m, p), `support must not ${m} ${p}`);
  }
});

test('finance adds money screens but cannot change prices, settings or roles', () => {
  for (const [m, p] of [['get', '/users'], ['get', '/stats'], ['get', '/money-check'], ['post', '/withdrawals/:id/approve'], ['get', '/transactions/export']]) {
    assert.ok(can('finance', m, p), `${m} ${p}`);
  }
  for (const [m, p] of [['patch', '/users/:id/role'], ['patch', '/data-plans/:planId'], ['patch', '/settings/tier-limits/:tier'], ['patch', '/settings/face-check'],
    ['get', '/users/export'], ['get', '/audit-log'], ['post', '/announcements'], ['post', '/face-check/remind']]) {
    assert.ok(!can('finance', m, p), `finance must not ${m} ${p}`);
  }
});

test('admins and developers can use everything; customers nothing', () => {
  for (const layer of router.stack.filter((l) => l.route)) {
    const method = Object.keys(layer.route.methods)[0];
    assert.ok(can('admin', method, layer.route.path), `admin ${method} ${layer.route.path}`);
    assert.ok(can('developer', method, layer.route.path), `developer ${method} ${layer.route.path}`);
    assert.ok(!can('customer', method, layer.route.path), `customer ${method} ${layer.route.path}`);
  }
});
