// Local development convenience: return the one-time code in the response so
// no mailbox is needed. Never on a hosted server, whatever NODE_ENV says —
// anyone could otherwise reset anyone's password.
const isHosted = () => !!(process.env.RENDER || process.env.RENDER_EXTERNAL_URL);

const devCode = (code) =>
  (process.env.NODE_ENV === 'development' && !isHosted() ? { devOtp: code } : {});

module.exports = devCode;
