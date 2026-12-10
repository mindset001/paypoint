const User = require('../models/User');

// The app crops and shrinks pictures to a small square before upload, so
// anything bigger than this didn't come from it.
const MAX_BYTES = 100 * 1024;

// Declared type -> the bytes that type must start with.
const SIGNATURES = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
};

const fail = (message) => Object.assign(new Error(message), { statusCode: 400 });

// Accepts only a base64 JPEG/PNG data URL whose content matches its label —
// no SVG (can carry script) and no remote URLs.
const validate = (image) => {
  const match = typeof image === 'string' && /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  if (!match) throw fail('Upload a JPEG or PNG picture');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > MAX_BYTES) throw fail('Picture is too large');
  if (!SIGNATURES[match[1]].every((b, i) => bytes[i] === b)) throw fail('That file is not a valid picture');
  return image;
};

const get = async (userId) => {
  const user = await User.findById(userId).select('+avatar');
  return { image: user?.avatar ?? null };
};

const set = async (userId, image) => {
  await User.updateOne({ _id: userId }, { $set: { avatar: validate(image) } });
  return { image };
};

const remove = async (userId) => {
  await User.updateOne({ _id: userId }, { $unset: { avatar: '' } });
  return { image: null };
};

module.exports = { get, set, remove, validate };
