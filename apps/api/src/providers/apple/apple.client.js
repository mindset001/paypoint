const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// No npm package for this (no apple-signin-auth/jwks-rsa in the project) —
// built on what's already here: `jsonwebtoken` (already a dependency) plus
// Node's built-in crypto.createPublicKey({ format: 'jwk' }) support (Node
// 15.12+), which turns one of Apple's published JWK keys straight into a
// usable public key with no extra conversion library.
const APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys';
const APPLE_ISSUER = 'https://appleid.apple.com';
const KEYS_CACHE_MS = 60 * 60 * 1000; // Apple rotates these rarely; refetch hourly, not per-request

let keysCache = null;
let keysCacheAt = 0;

const getSigningKey = async (kid) => {
  if (!keysCache || Date.now() - keysCacheAt > KEYS_CACHE_MS) {
    const res = await fetch(APPLE_KEYS_URL);
    if (!res.ok) throw new Error(`Apple keys fetch failed: ${res.status}`);
    const { keys } = await res.json();
    keysCache = keys;
    keysCacheAt = Date.now();
  }
  const jwk = keysCache.find((k) => k.kid === kid);
  if (!jwk) throw new Error('Unknown Apple signing key');
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
};

// Mirrors google-auth-library's OAuth2Client#verifyIdToken shape so
// auth.service.js's googleAuth/appleAuth read the same way — verifies the
// signature against Apple's own published key (never trust a
// client-asserted identity), plus issuer/audience/expiry.
const verifyIdToken = async (idToken, { audience } = {}) => {
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded?.header?.kid) throw new Error('Malformed Apple identity token');

  const publicKey = await getSigningKey(decoded.header.kid);
  return jwt.verify(idToken, publicKey, {
    algorithms: ['RS256'],
    issuer: APPLE_ISSUER,
    audience,
  });
};

module.exports = { verifyIdToken };
