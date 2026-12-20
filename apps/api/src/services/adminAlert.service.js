const emailService = require('./email.service');
const User = require('../models/User');
const Notification = require('../models/Notification');

// System-triggered alert to every admin: popup notification plus best-effort
// email.
const alertAdmins = async ({ title, body, meta = {}, inApp = true }) => {
  const admins = await User.find(
    { role: { $in: ['admin', 'developer', 'finance'] }, status: { $ne: 'suspended' } },
    'email'
  );
  if (!admins.length) return;

  // inApp: false = email only (e.g. the daily summary, which shouldn't pop up).
  if (inApp) {
    await Notification.insertMany(
      admins.map((a) => ({ userId: a._id, title, body, type: 'system', meta: { ...meta, displayType: 'popup' } }))
    );
  }

  await Promise.all(
    admins
      .filter((a) => a.email?.address)
      .map((a) =>
        emailService
          .sendAlertEmail(a.email.address, { subject: title, heading: title, message: body })
          .catch((err) => console.error(`[admin-alert] failed to email ${a.email.address}:`, err.message))
      )
  );
};

module.exports = { alertAdmins };
