const emailService = require('./email.service');
const User = require('../models/User');
const Notification = require('../models/Notification');

// System-triggered alert to every admin: popup notification plus best-effort
// email.
const alertAdmins = async ({ title, body, meta = {} }) => {
  const admins = await User.find(
    { role: { $in: ['admin', 'developer'] }, status: { $ne: 'suspended' } },
    'email'
  );
  if (!admins.length) return;

  await Notification.insertMany(
    admins.map((a) => ({ userId: a._id, title, body, type: 'system', meta: { ...meta, displayType: 'popup' } }))
  );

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
