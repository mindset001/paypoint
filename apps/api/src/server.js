require('dotenv').config();

// Sentry must be initialized before anything else
const Sentry = require('@sentry/node');
const env = require('./config/env');
if (env.SENTRY_DSN) {
  Sentry.init({ dsn: env.SENTRY_DSN, environment: env.NODE_ENV, tracesSampleRate: 0.2 });
}

const app = require('./app');
const { connect: connectDB } = require('./config/database');
const redis = require('./config/redis');
const aidapayMonitor = require('./services/aidapayMonitor.service');
const ajoScheduler = require('./services/ajoScheduler.service');
const accountDeletion = require('./services/accountDeletion.service');
const keepAlive = require('./services/keepAlive.service');
const planPriceSweep = require('./services/planPriceSweep.service');
const monitoring = require('./services/monitoring.service');

const AIDAPAY_CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
const PLAN_PRICE_CHECK_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const AJO_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour — due dates are date-granularity, not time-sensitive

const start = async () => {
  await connectDB();
  await redis.connect().catch(() => {});

  app.listen(env.PORT, () => {
    console.log(`Paycen API running on port ${env.PORT} [${env.NODE_ENV}]`);
  });

  keepAlive.start();

  // Single-instance in-process scheduler — fine at this app's current scale
  // (one Render web service, no horizontal scaling), would need moving to a
  // dedicated worker/cron if that changes, to avoid every instance alerting.
  aidapayMonitor.checkBalance().catch((err) => console.error('[aidapay-monitor] startup check failed:', err.message));
  setInterval(() => {
    aidapayMonitor.checkBalance().catch((err) => console.error('[aidapay-monitor] check failed:', err.message));
  }, AIDAPAY_CHECK_INTERVAL_MS);

  const watch = () => monitoring.tick().catch((err) => console.error('[monitor] failed:', err.message));
  setTimeout(watch, 60 * 1000); // a minute after start, then hourly
  setInterval(watch, 60 * 60 * 1000);

  const checkPlanPrices = () =>
    planPriceSweep.sweep().catch((err) => console.error('[plan-price] check failed:', err.message));
  checkPlanPrices();
  setInterval(checkPlanPrices, PLAN_PRICE_CHECK_INTERVAL_MS);

  ajoScheduler.tick().catch((err) => console.error('[ajo-scheduler] startup tick failed:', err.message));
  setInterval(() => {
    ajoScheduler.tick().catch((err) => console.error('[ajo-scheduler] tick failed:', err.message));
  }, AJO_CHECK_INTERVAL_MS);

  accountDeletion.purgeDue().catch((err) => console.error('[account-deletion] startup purge failed:', err.message));
  setInterval(() => {
    accountDeletion.purgeDue().catch((err) => console.error('[account-deletion] purge failed:', err.message));
  }, AJO_CHECK_INTERVAL_MS);
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
