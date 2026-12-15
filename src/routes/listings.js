const router = require('express').Router();
const { z } = require('zod');
const Listing = require('../models/Listing');
const Property = require('../models/Property');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

// Public search: only published, unexpired listings.
router.get('/', async (req, res) => {
  const q = req.query;
  const f = { status: 'published', expiresAt: { $gt: new Date() } };
  if (q.neighbourhood) f.neighbourhood = new RegExp(`^${String(q.neighbourhood).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (q.county) f.county = new RegExp(`^${String(q.county).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (q.type) f.propertyType = q.type;
  if (q.bedrooms) f.bedrooms = Number(q.bedrooms);
  if (q.furnished) f.furnished = q.furnished === 'true';
  if (q.minRent || q.maxRent) f.rent = { ...(q.minRent && { $gte: +q.minRent }), ...(q.maxRent && { $lte: +q.maxRent }) };
  if (q.verifiedOnly === 'true') { f['verification.identity'] = 'verified'; f['verification.authority'] = 'verified'; }
  if (q.lat && q.lng) f.location = { $near: { $geometry: { type: 'Point', coordinates: [+q.lng, +q.lat] }, $maxDistance: (+q.radiusKm || 5) * 1000 } };
  if (q.q) f.$text = { $search: String(q.q) };
  const page = Math.max(1, +q.page || 1), limit = Math.min(50, +q.limit || 20);
  const items = await Listing.find(f).skip((page - 1) * limit).limit(limit).select('-reports');
  res.json({ page, items });
});

router.get('/saved/me', requireAuth, async (req, res) => {
  const u = await User.findById(req.user.id).populate('savedListings');
  res.json(u.savedListings);
});

router.get('/:id', async (req, res) => {
  const l = await Listing.findById(req.params.id).populate('advertiser', 'name role advertiser');
  if (!l || l.status !== 'published') return res.status(404).json({ error: 'Not found' });
  res.json(l);
});

const body = z.object({
  title: z.string().min(5), description: z.string().optional(),
  propertyType: z.enum(['apartment', 'bedsitter', 'studio', 'house', 'maisonette', 'single_room']),
  bedrooms: z.number().int().min(0), bathrooms: z.number().int().min(0).default(1),
  furnished: z.boolean().default(false), features: z.array(z.string()).default([]),
  rent: z.number().positive(), deposit: z.number().min(0).optional(),
  additionalCharges: z.array(z.object({ label: z.string(), amount: z.number() })).default([]),
  images: z.array(z.string()).default([]), unitLabel: z.string().optional(),
  county: z.string(), neighbourhood: z.string(), address: z.string().optional(),
  lat: z.number(), lng: z.number(),
});

// Advertiser creates a listing -> goes to admin review queue.
router.post('/', requireAuth, requireRole('landlord', 'agent'), async (req, res) => {
  const p = body.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.flatten() });
  const d = p.data;
  const prop = await Property.create({
    owner: req.user.id, county: d.county, neighbourhood: d.neighbourhood, address: d.address,
    location: { type: 'Point', coordinates: [d.lng, d.lat] },
  });
  const me = await User.findById(req.user.id);
  const l = await Listing.create({
    ...d, property: prop.id, advertiser: req.user.id,
    location: { type: 'Point', coordinates: [d.lng, d.lat] },
    verification: { identity: me.advertiser.identityStatus, authority: me.advertiser.authorityStatus },
  });
  res.status(201).json(l);
});

router.patch('/:id/rented', requireAuth, async (req, res) => {
  const l = await Listing.findOneAndUpdate({ _id: req.params.id, advertiser: req.user.id }, { status: 'rented' }, { new: true });
  l ? res.json(l) : res.status(404).json({ error: 'Not found' });
});

router.post('/:id/save', requireAuth, async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $addToSet: { savedListings: req.params.id } });
  res.json({ saved: true });
});
router.delete('/:id/save', requireAuth, async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $pull: { savedListings: req.params.id } });
  res.json({ saved: false });
});

router.post('/:id/report', requireAuth, async (req, res) => {
  await Listing.updateOne({ _id: req.params.id }, { $push: { reports: { user: req.user.id, reason: req.body.reason || 'unspecified' } } });
  res.json({ reported: true });
});

// Compare up to 4 listings side by side.
router.post('/compare', async (req, res) => {
  const ids = (req.body.ids || []).slice(0, 4);
  res.json(await Listing.find({ _id: { $in: ids }, status: 'published' }).select('title rent deposit additionalCharges bedrooms bathrooms features neighbourhood verification'));
});

module.exports = router;
