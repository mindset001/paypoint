const test = require('node:test');
const assert = require('node:assert');
const { validate } = require('../src/services/avatar.service');

const url = (type, bytes) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;

test('accepts a small JPEG', () => {
  const ok = url('image/jpeg', [0xff, 0xd8, 0xff, 0xe0, 1, 2]);
  assert.strictEqual(validate(ok), ok);
});

test('rejects SVG, remote URLs, mislabelled and oversized files', () => {
  assert.throws(() => validate(url('image/svg+xml', '<svg/>')), /JPEG or PNG/);
  assert.throws(() => validate('https://example.com/a.jpg'), /JPEG or PNG/);
  assert.throws(() => validate(url('image/png', [0xff, 0xd8, 0xff])), /not a valid picture/);
  const big = Buffer.alloc(101 * 1024);
  big.set([0xff, 0xd8, 0xff]);
  assert.throws(() => validate(url('image/jpeg', big)), /too large/);
});
