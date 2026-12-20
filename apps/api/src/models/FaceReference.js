const mongoose = require('mongoose');

// The user's first passed selfie; later selfies are compared with it. Kept in
// its own collection so it is never loaded with, or returned alongside, a user.
const faceReferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    image: { type: String, required: true }, // bare base64 JPEG
  },
  { timestamps: true }
);

module.exports = mongoose.model('FaceReference', faceReferenceSchema);
