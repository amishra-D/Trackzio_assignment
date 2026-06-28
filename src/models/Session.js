const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  hashedToken: { type: String, required: true, unique: true },
  jti: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
});

module.exports = mongoose.model('Session', SessionSchema);