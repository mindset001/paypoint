const test = require('node:test');
const assert = require('node:assert');
const User = require('../src/models/User');
const EmailCampaign = require('../src/models/EmailCampaign');
const emailService = require('../src/services/email.service');
const { render, clean } = require('../src/utils/campaignEmail');
const campaign = require('../src/modules/admin/emailCampaign.service');

const draft = {
  subject: "Season's greetings", heading: 'Happy holidays, {firstName}!',
  message: 'Thank you for a great year.\n\nSee you in 2027.', buttonText: 'Open Paycen', buttonUrl: 'https://www.paycen.ng',
  imagePath: '/email/season-greetings.png',
};

test('the email is personalised, includes the picture and escapes anything typed', () => {
  const { html, text, subject } = render({ ...draft, heading: '<script>x</script> {firstName}' }, { firstName: 'Ada' });
  assert.ok(html.includes('https://www.paycen.ng/email/season-greetings.png'));
  assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt; Ada'));
  assert.ok(!html.includes('<script>'));
  assert.match(text, /Open Paycen: https:\/\/www\.paycen\.ng/);
  assert.strictEqual(subject, "Season's greetings");
});

test('rejects unsafe links, odd pictures and incomplete emails', () => {
  assert.throws(() => clean({ ...draft, buttonUrl: 'javascript:alert(1)' }), /https/);
  assert.throws(() => clean({ ...draft, buttonText: '' }), /both/);
  assert.throws(() => clean({ ...draft, imagePath: 'https://evil.example/x.png' }), /pictures/);
  assert.throws(() => clean({ ...draft, message: '' }), /subject, a heading and a message/);
});

const people = Array.from({ length: 120 }, (_, i) => ({ firstName: `U${i}`, email: { address: `u${i}@x.ng` } }));
const stub = (t, { create } = {}) => {
  t.mock.method(User, 'find', () => ({ select: () => ({ lean: async () => people }) }));
  t.mock.method(EmailCampaign, 'create', create ?? (async () => ({ _id: 'c1' })));
  t.mock.method(EmailCampaign, 'updateOne', async () => {});
  return t.mock.method(emailService, 'sendBatch', async () => ({}));
};

test('sends in batches, one personalised email each, after the count is confirmed', async (t) => {
  const batch = stub(t);
  const result = await campaign.sendToAll('admin1', draft, { confirmCount: 120 });
  assert.deepStrictEqual(result, { recipientCount: 120, sent: 120, failed: 0 });
  assert.deepStrictEqual(batch.mock.calls.map((c) => c.arguments[0].length), [50, 50, 20]);
  assert.match(batch.mock.calls[0].arguments[0][0].html, /Happy holidays, U0!/);
});

test('refuses when the confirmed count is wrong, and sends nothing', async (t) => {
  const batch = stub(t);
  await assert.rejects(campaign.sendToAll('admin1', draft, { confirmCount: 119 }), (e) => e.statusCode === 409);
  assert.strictEqual(batch.mock.callCount(), 0);
});

test('the same email cannot be sent twice', async (t) => {
  const batch = stub(t, { create: async () => { throw Object.assign(new Error('dup'), { code: 11000 }); } });
  await assert.rejects(campaign.sendToAll('admin1', draft, { confirmCount: 120 }), /already been sent/);
  assert.strictEqual(batch.mock.callCount(), 0);
});

test('a failed batch is counted, not fatal', async (t) => {
  stub(t);
  let calls = 0;
  t.mock.method(emailService, 'sendBatch', async () => { if (++calls === 2) throw new Error('provider hiccup'); return {}; });
  const result = await campaign.sendToAll('admin1', draft, { confirmCount: 120 });
  assert.deepStrictEqual([result.sent, result.failed], [70, 50]);
});

test('only confirmed, active customers who have not opted out are included', () => {
  assert.deepStrictEqual(campaign.AUDIENCE.role.$in, ['customer', 'agent', 'sub_agent']);
  assert.strictEqual(campaign.AUDIENCE['email.verified'], true);
  assert.deepStrictEqual(campaign.AUDIENCE.emailOptOut, { $ne: true });
  assert.deepStrictEqual(campaign.AUDIENCE.status, { $ne: 'suspended' });
});
