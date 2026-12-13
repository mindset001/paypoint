const test = require('node:test');
const assert = require('node:assert');
const axios = require('axios');
const keepAlive = require('../src/services/keepAlive.service');

test('does nothing outside Render', () => {
  delete process.env.RENDER_EXTERNAL_URL;
  assert.strictEqual(keepAlive.start(), null);
});

test('pings the public health URL on each interval', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const calls = [];
  t.mock.method(axios, 'get', async (url) => { calls.push(url); });
  process.env.RENDER_EXTERNAL_URL = 'https://api.example.com';
  const timer = keepAlive.start();
  t.mock.timers.tick(keepAlive.INTERVAL_MS * 2);
  clearInterval(timer);
  delete process.env.RENDER_EXTERNAL_URL;
  assert.deepStrictEqual(calls, ['https://api.example.com/health', 'https://api.example.com/health']);
});
