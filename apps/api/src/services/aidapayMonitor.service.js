const AidaPay = require('../providers/aidapay/aidapay.client');
const settings = require('./settings.service');
const adminAlert = require('./adminAlert.service');

// Matches the admin dashboard's own low-balance threshold (admin/page.tsx) —
// below this, live VTU purchases start failing provider-side.
const LOW_BALANCE_KOBO = 500000; // ₦5,000
const ALERTED_FLAG_KEY = 'aidapay_low_balance_alerted';

const alertAdmins = async (balanceKobo) => {
  const balanceStr = `₦${(balanceKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}`;
  await adminAlert.alertAdmins({
    title: 'AidaPay balance is low',
    body: `The AidaPay provider wallet is down to ${balanceStr}. Fund it soon or live VTU purchases will start failing.`,
    meta: { aidapayLowBalance: true },
  });
};

// Alerts once when balance first drops below the threshold, then stays
// quiet until it recovers above it — otherwise every 30-min check would
// re-alert admins who already know and haven't topped up yet.
const checkBalance = async () => {
  let balanceKobo;
  try {
    const res = await AidaPay.getAccountInfo();
    balanceKobo = Math.round((res.data?.data?.balance ?? 0) * 100);
  } catch (err) {
    console.error('[aidapay-monitor] failed to check balance:', err.message);
    return;
  }

  const alreadyAlerted = await settings.get(ALERTED_FLAG_KEY, false);

  if (balanceKobo < LOW_BALANCE_KOBO && !alreadyAlerted) {
    await alertAdmins(balanceKobo);
    await settings.set(ALERTED_FLAG_KEY, true);
  } else if (balanceKobo >= LOW_BALANCE_KOBO && alreadyAlerted) {
    await settings.set(ALERTED_FLAG_KEY, false);
  }
};

module.exports = { checkBalance, LOW_BALANCE_KOBO };
