const router = require('express').Router();
const Listing = require('../models/Listing');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
router.use(requireAuth, requireRole('admin'));

router.get('/listings/pending', async (_q, res) => res.json(await Listing.find({ status: 'pending_review' })));
router.get('/listings/reported', async (_q, res) => res.json(await Listing.find({ 'reports.0': { $exists: true } })));

// Approve/reject, and set each verification dimension independently.
router.patch('/listings/:id/review', async (req, res) => {
  const { status, verification, note } = req.body;
  const upd = { reviewNote: note };
  if (status) upd.status = status;
  for (const k of ['identity', 'authority', 'location', 'inspected'])
    if (verification?.[k]) upd[`verification.${k}`] = verification[k];
  upd['verification.lastVerifiedAt'] = new Date();
  res.json(await Listing.findByIdAndUpdate(req.params.id, upd, { new: true }));
});

router.patch('/users/:id/verify', async (req, res) => {
  const { identityStatus, authorityStatus } = req.body;
  const upd = {};
  if (identityStatus) upd['advertiser.identityStatus'] = identityStatus;
  if (authorityStatus) upd['advertiser.authorityStatus'] = authorityStatus;
  upd['advertiser.verifiedAt'] = new Date();
  res.json(await User.findByIdAndUpdate(req.params.id, upd, { new: true }).select('-passwordHash'));
});
module.exports = router;
