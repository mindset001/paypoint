const test = require('node:test');
const assert = require('node:assert');
const { flagsFor } = require('../src/modules/admin/bonusReport.service');

const at = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600 * 1000);

test('flags many referees from one network', () => {
  const referees = [1, 2, 3].map((n) => ({ registrationIp: '1.1.1.1', createdAt: at(n * 100), verified: true }));
  assert.deepStrictEqual(flagsFor(referees), ['3 referees signed up from one network']);
});

test('flags referrers whose referees are all unverified', () => {
  const referees = [1, 2, 3].map((n) => ({ registrationIp: `1.1.1.${n}`, createdAt: at(n * 100), verified: false }));
  assert.deepStrictEqual(flagsFor(referees), ['none of the referees is ID-verified']);
});

test('flags a burst of sign-ups inside 24 hours', () => {
  const referees = [0, 1, 2, 3, 4].map((n) => ({ registrationIp: `2.2.2.${n}`, createdAt: at(n), verified: true }));
  assert.deepStrictEqual(flagsFor(referees), ['5+ referees created within 24 hours']);
});

test('leaves an ordinary referrer unflagged', () => {
  const referees = [1, 2].map((n) => ({ registrationIp: `3.3.3.${n}`, createdAt: at(n * 200), verified: false }));
  assert.deepStrictEqual(flagsFor(referees), []);
  assert.deepStrictEqual(flagsFor([]), []);
});
