// One email to all users (e.g. season's greetings): preview it, send yourself
// a test, then send to everyone — once.
const crypto = require('crypto');
const User = require('../../models/User');
const EmailCampaign = require('../../models/EmailCampaign');
const emailService = require('../../services/email.service');
const campaignEmail = require('../../utils/campaignEmail');

const BATCH = 50;
const PAUSE_MS = 700; // the email provider allows about 2 requests a second
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Real customers with a confirmed email who haven't asked to stop.
const AUDIENCE = {
  role: { $in: ['customer', 'agent', 'sub_agent'] },
  status: { $ne: 'suspended' },
  deletedAt: null,
  'email.verified': true,
  emailOptOut: { $ne: true },
};

const recipients = () => User.find(AUDIENCE).select('firstName email.address').lean();

const preview = (payload) => {
  const { html } = campaignEmail.render(payload, { firstName: 'Ada' });
  return { html };
};

const sendTest = async (adminId, payload) => {
  const admin = await User.findById(adminId).select('firstName email.address');
  const mail = campaignEmail.render(payload, { firstName: admin.firstName });
  await emailService.sendBatch([{ to: admin.email.address, ...mail, subject: `[TEST] ${mail.subject}` }]);
  return { sentTo: admin.email.address };
};

const getOverview = async () => ({
  recipientCount: await User.countDocuments(AUDIENCE),
  history: await EmailCampaign.find().sort({ createdAt: -1 }).limit(10)
    .select('subject recipientCount sent failed createdAt finishedAt').lean(),
});

const sendToAll = async (adminId, payload, { confirmCount } = {}) => {
  campaignEmail.clean(payload); // refuse a bad email before anything is claimed
  const people = await recipients();
  if (Number(confirmCount) !== people.length) {
    throw Object.assign(new Error(`The number of recipients changed to ${people.length}. Check it and confirm again.`), { statusCode: 409 });
  }

  // The same content can only be sent once, even if two admins press send.
  const key = crypto.createHash('sha256').update(JSON.stringify(campaignEmail.clean(payload))).digest('hex');
  let campaign;
  try {
    campaign = await EmailCampaign.create({ key, subject: payload.subject, sentBy: adminId, recipientCount: people.length });
  } catch (err) {
    if (err.code === 11000) throw Object.assign(new Error('This exact email has already been sent. Change something to send another.'), { statusCode: 409 });
    throw err;
  }

  let sent = 0;
  let failed = 0;
  for (let i = 0; i < people.length; i += BATCH) {
    const chunk = people.slice(i, i + BATCH);
    try {
      // eslint-disable-next-line no-await-in-loop
      await emailService.sendBatch(chunk.map((u) => ({ to: u.email.address, ...campaignEmail.render(payload, { firstName: u.firstName }) })));
      sent += chunk.length;
    } catch (err) {
      failed += chunk.length;
      console.error(`[email-campaign] batch starting at ${i} failed:`, err.response?.data?.message ?? err.message);
    }
    // eslint-disable-next-line no-await-in-loop
    if (i + BATCH < people.length) await sleep(PAUSE_MS);
  }

  await EmailCampaign.updateOne({ _id: campaign._id }, { $set: { sent, failed, finishedAt: new Date() } });
  return { recipientCount: people.length, sent, failed };
};

module.exports = { preview, sendTest, getOverview, sendToAll, AUDIENCE };
