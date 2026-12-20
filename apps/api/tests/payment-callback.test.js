process.env.CLIENT_URL = 'https://paypoint-web.vercel.app/, https://www.paycen.ng';
const test = require('node:test');
const assert = require('node:assert');
const { callbackUrl } = require('../src/modules/wallet/wallet.service');

test('sends people back to the site they paid from', () => {
  assert.strictEqual(callbackUrl('paystack', 'https://www.paycen.ng'), 'https://www.paycen.ng/wallet/callback?provider=paystack');
  assert.strictEqual(callbackUrl('monnify', 'https://paypoint-web.vercel.app'), 'https://paypoint-web.vercel.app/wallet/callback?provider=monnify');
});

test('falls back to the first allowed address for an unknown or missing origin', () => {
  const expected = 'https://paypoint-web.vercel.app/wallet/callback?provider=flutterwave';
  assert.strictEqual(callbackUrl('flutterwave', 'https://evil.example'), expected);
  assert.strictEqual(callbackUrl('flutterwave', undefined), expected);
});
