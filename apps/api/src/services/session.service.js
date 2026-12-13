const crypto = require('crypto');
const mongoose = require('mongoose');
const Session = require('../models/Session');
const User = require('../models/User');
const jwt = require('../utils/jwt');

const IDLE_MS = 30 * 60 * 1000;  // signed out after 30 minutes unused
const MAX_MS = 12 * 60 * 60 * 1000; // and after 12 hours regardless of use
const REUSE_GRACE_MS = 60 * 1000; // two tabs refreshing at once is not theft

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const invalid = () => Object.assign(new Error('Session expired. Please sign in again.'), { statusCode: 401 });
const expiry = (createdAt) => new Date(Math.min(Date.now() + IDLE_MS, createdAt.getTime() + MAX_MS));

const tokensFor = (user, sid) => {
  const payload = { userId: user._id.toString(), role: user.role, sid: sid.toString() };
  return {
    accessToken: jwt.generateAccessToken(payload),
    // jti keeps two tokens issued in the same second from being identical
    refreshToken: jwt.generateRefreshToken({ ...payload, jti: crypto.randomUUID() }),
  };
};

const create = async (user) => {
  const _id = new mongoose.Types.ObjectId();
  const tokens = tokensFor(user, _id);
  await Session.create({ _id, userId: user._id, tokenHash: hash(tokens.refreshToken), expiresAt: expiry(new Date()) });
  return tokens;
};

const refresh = async (refreshToken) => {
  let payload;
  try {
    payload = jwt.verifyRefreshToken(refreshToken);
  } catch {
    throw invalid();
  }
  if (!payload.sid) throw invalid();

  const session = await Session.findOne({ _id: payload.sid, userId: payload.userId, expiresAt: { $gt: new Date() } });
  if (!session) throw invalid();

  const user = await User.findById(payload.userId);
  if (!user || user.deletedAt || user.status === 'suspended') throw invalid();

  const presented = hash(refreshToken);
  const current = session.tokenHash === presented;
  const justRotated = session.previousTokenHash === presented
    && Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
  if (!current && !justRotated) {
    // An already-used token came back: someone else holds a copy. End it.
    await Session.deleteOne({ _id: session._id });
    throw invalid();
  }

  const tokens = tokensFor(user, session._id);
  const update = { tokenHash: hash(tokens.refreshToken), expiresAt: expiry(session.createdAt) };
  if (current) Object.assign(update, { previousTokenHash: presented, rotatedAt: new Date() });
  // updateOne (never upsert): a sign-out racing this must stay signed out.
  await Session.updateOne({ _id: session._id }, { $set: update });
  return tokens;
};

// Checks the session on every authenticated request and, in the same query,
// restarts its idle timer (never past the maximum).
const touch = async (sid, userId) => {
  if (!sid) return false;
  const { matchedCount } = await Session.updateOne(
    { _id: sid, userId, expiresAt: { $gt: new Date() } },
    [{ $set: { expiresAt: { $min: [new Date(Date.now() + IDLE_MS), { $add: ['$createdAt', MAX_MS] }] } } }]
  );
  return matchedCount > 0;
};

const revoke = async (sid) => { await Session.deleteOne({ _id: sid }); };

const revokeAll = async (userId, { except } = {}) => {
  await Session.deleteMany({ userId, ...(except && { _id: { $ne: except } }) });
};

module.exports = { create, refresh, touch, revoke, revokeAll, IDLE_MS, MAX_MS };
