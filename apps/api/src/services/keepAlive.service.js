// Render's free plan sleeps a web service after 15 minutes without inbound
// traffic, which also pauses the in-process schedulers. Requesting our own
// public URL counts as traffic. RENDER_EXTERNAL_URL is set by Render, so this
// does nothing anywhere else. KEEP_ALIVE=false turns it off (paid instances
// don't sleep and don't need it).
const axios = require('axios');

const INTERVAL_MS = 10 * 60 * 1000;

const start = () => {
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.KEEP_ALIVE === 'false') return null;

  console.log(`[keep-alive] pinging ${base}/health every 10 minutes`);
  return setInterval(() => {
    axios.get(`${base}/health`, { timeout: 30000 })
      .catch((err) => console.error('[keep-alive] ping failed:', err.message));
  }, INTERVAL_MS);
};

module.exports = { start, INTERVAL_MS };
