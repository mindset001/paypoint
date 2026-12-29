// Reminds users who haven't completed face verification, without messaging
// anyone twice in a week or anyone who has already done it.
const User = require('../../models/User');
const Notification = require('../../models/Notification');
const faceCheck = require('../../services/faceCheck.service');

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CHUNK = 500;
const NOT_SUSPENDED_USER = { role: { $in: ['customer', 'agent', 'sub_agent'] }, status: { $ne: 'suspended' }, deletedAt: null };

const message = (deadline) => (deadline
  ? {
    title: `Face verification required from ${deadline}`,
    body: `From ${deadline}, you'll need to complete face verification to buy, transfer or withdraw. Adding money, saving and Ajo will still work. Open Paycen and tap "Set up face verification" on the home screen. It takes under a minute. Need help? Email support@paycen.ng.`,
  }
  : {
    title: 'Verify your face, keep your money safe',
    body: 'Tap "Set up face verification" on your home screen and take a quick selfie. It\'s matched to your NIN or BVN photo and isn\'t stored. Until it\'s done you can still add money, save and use Ajo, but buying, transferring and withdrawing will be switched off. It takes under a minute.',
  });

// Who still needs a reminder, and how many were reminded within the week.
const audience = async () => {
  const since = new Date(Date.now() - WEEK_MS);
  const [everyone, todo, recent] = await Promise.all([
    User.countDocuments(NOT_SUSPENDED_USER),
    User.find({ ...NOT_SUSPENDED_USER, 'kyc.faceVerifiedAt': null }).select('_id').lean(),
    Notification.distinct('userId', { 'meta.faceReminder': true, createdAt: { $gte: since } }),
  ]);
  const reminded = new Set(recent.map(String));
  const due = todo.filter((u) => !reminded.has(String(u._id)));
  return { everyone, notVerified: todo.length, due };
};

const getStats = async () => {
  const { everyone, notVerified, due } = await audience();
  return { users: everyone, verified: everyone - notVerified, notVerified, dueForReminder: due.length };
};

const sendReminders = async ({ deadline } = {}) => {
  if (!(await faceCheck.getSettings()).enabled) {
    throw Object.assign(new Error('Turn face checks on first — users would be told about something they cannot do yet.'), { statusCode: 400 });
  }
  const text = typeof deadline === 'string' && deadline.trim() ? message(deadline.trim().slice(0, 40)) : message();
  const { due, notVerified } = await audience();

  for (let i = 0; i < due.length; i += CHUNK) {
    // eslint-disable-next-line no-await-in-loop
    await Notification.insertMany(due.slice(i, i + CHUNK).map((u) => ({
      userId: u._id, ...text, type: 'system', meta: { faceReminder: true, displayType: 'popup' },
    })));
  }
  return { sent: due.length, alreadyRemindedThisWeek: notVerified - due.length };
};

module.exports = { getStats, sendReminders, message };
