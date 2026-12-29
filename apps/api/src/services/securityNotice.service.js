// Tells a user when something sensitive changes on their account, in the app
// and by email, so a takeover is noticed. Best effort: never blocks the action.
const Notification = require('../models/Notification');
const emailService = require('./email.service');

const FOOTER = ' If this wasn\'t you, contact support@paycen.ng straight away.';

const notifyUser = async (user, { title, body }) => {
  const message = `${body}${FOOTER}`;
  try {
    await Notification.create({ userId: user._id, title, body: message, type: 'security' });
  } catch (err) {
    console.error('[security-notice] in-app failed:', err.message);
  }
  const email = user.email?.address;
  if (email) {
    await emailService.sendAlertEmail(email, { subject: title, heading: title, message })
      .catch((err) => console.error(`[security-notice] email to ${email} failed:`, err.message));
  }
};

module.exports = { notifyUser };
