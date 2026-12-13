const test = require('node:test');
const assert = require('node:assert');
const devCode = require('../src/utils/devCode');

const withEnv = (t, vars) => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  delete process.env.RENDER;
  delete process.env.RENDER_EXTERNAL_URL;
  Object.assign(process.env, vars);
};

test('returns the code only in local development', (t) => {
  withEnv(t, { NODE_ENV: 'development' });
  assert.deepStrictEqual(devCode('123456'), { devOtp: '123456' });
});

test('never returns it on Render, even in development mode', (t) => {
  withEnv(t, { NODE_ENV: 'development', RENDER: 'true' });
  assert.deepStrictEqual(devCode('123456'), {});
  delete process.env.RENDER;
  process.env.RENDER_EXTERNAL_URL = 'https://api.onrender.com';
  assert.deepStrictEqual(devCode('123456'), {});
});

test('never returns it when NODE_ENV is production or unset', (t) => {
  withEnv(t, { NODE_ENV: 'production' });
  assert.deepStrictEqual(devCode('123456'), {});
  delete process.env.NODE_ENV;
  assert.deepStrictEqual(devCode('123456'), {});
});
