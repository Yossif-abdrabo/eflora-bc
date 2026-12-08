/**
 * User model — citizen-scientist profiles.
 * Authentication (password hashing / JWT) is out of scope for this module,
 * but the schema is ready for it (passwordHash is never returned in JSON).
 */
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    displayName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['citizen', 'expert', 'admin'], default: 'citizen' },
    region: { type: String, default: '' }, // e.g. "Vancouver Island"
    observationCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
