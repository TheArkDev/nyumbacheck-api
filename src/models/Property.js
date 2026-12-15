const mongoose = require('mongoose');
// Physical property (building). Units are rentable spaces within it.
const propertySchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: String,
  county: { type: String, required: true },
  neighbourhood: { type: String, required: true },
  address: String,
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  units: [{ label: String, type: { type: String }, bedrooms: Number, bathrooms: Number }],
}, { timestamps: true });
propertySchema.index({ location: '2dsphere' });
module.exports = mongoose.model('Property', propertySchema);
