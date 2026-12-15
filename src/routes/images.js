const router = require('express').Router();
const mongoose = require('mongoose');
const multer = require('multer');
const sharp = require('sharp');
const { Readable } = require('stream');
const { requireAuth, requireRole } = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_q, f, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(f.mimetype)),
});
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'images' });

// Upload up to 10 photos; each is resized (max 1280px) and recompressed to JPEG.
router.post('/', requireAuth, requireRole('landlord', 'agent', 'inspector', 'admin'),
  upload.array('photos', 10), async (req, res) => {
    if (!req.files?.length) return res.status(400).json({ error: 'No valid images (jpeg/png/webp)' });
    const urls = [];
    for (const f of req.files) {
      const buf = await sharp(f.buffer).rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 75 }).toBuffer();
      const id = await new Promise((resolve, reject) => {
        const s = bucket().openUploadStream(f.originalname, { contentType: 'image/jpeg', metadata: { owner: req.user.id } });
        Readable.from(buf).pipe(s).on('error', reject).on('finish', () => resolve(s.id));
      });
      urls.push(`/api/images/${id}`);
    }
    res.status(201).json({ urls });
  });

router.get('/:id', async (req, res) => {
  try {
    const _id = new mongoose.Types.ObjectId(req.params.id);
    const files = await bucket().find({ _id }).toArray();
    if (!files.length) return res.status(404).end();
    res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' });
    bucket().openDownloadStream(_id).pipe(res);
  } catch { res.status(404).end(); }
});
module.exports = router;
