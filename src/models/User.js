const mongoose = require('mongoose');
// Identity and authority are verified SEPARATELY (never one universal badge).
const statusEnum = ['none', 'pending', 'verified', 'rejected'];
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['tenant', 'landlord', 'agent', 'inspector', 'admin'], default: 'tenant' },
  advertiser: {
    identityStatus: { type: String, enum: statusEnum, default: 'none' },
    authorityStatus: { type: String, enum: statusEnum, default: 'none' },
    verifiedAt: Date,
  },
  savedListings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
}, { timestamps: true });
module.exports = mongoose.model('User', userSchema);
