const mongoose = require('mongoose');
const vStatus = ['none', 'pending', 'verified', 'rejected'];
const listingSchema = new mongoose.Schema({
  property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  advertiser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  unitLabel: String,
  title: { type: String, required: true },
  description: String,
  propertyType: { type: String, enum: ['apartment', 'bedsitter', 'studio', 'house', 'maisonette', 'single_room'], required: true },
  bedrooms: { type: Number, default: 0 },
  bathrooms: { type: Number, default: 1 },
  furnished: { type: Boolean, default: false },
  features: [String], // parking, water, wifi...
  rent: { type: Number, required: true }, // KES / month
  deposit: Number,
  additionalCharges: [{ label: String, amount: Number }], // service charge, water, garbage
  images: [String],
  county: String,
  neighbourhood: String,
  location: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: [Number] },
  // Each verification dimension is reported separately and exactly.
  verification: {
    identity: { type: String, enum: vStatus, default: 'none' },
    authority: { type: String, enum: vStatus, default: 'none' },
    location: { type: String, enum: vStatus, default: 'none' },
    inspected: { type: String, enum: vStatus, default: 'none' },
    lastVerifiedAt: Date,
  },
  status: { type: String, enum: ['draft', 'pending_review', 'published', 'rented', 'rejected', 'expired'], default: 'pending_review' },
  reviewNote: String,
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 864e5) }, // auto-expiry for freshness
  reports: [{ user: mongoose.Schema.Types.ObjectId, reason: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true });
listingSchema.index({ location: '2dsphere' });
listingSchema.index({ status: 1, rent: 1, bedrooms: 1, neighbourhood: 1 });
listingSchema.index({ title: 'text', description: 'text', neighbourhood: 'text' });
module.exports = mongoose.model('Listing', listingSchema);
