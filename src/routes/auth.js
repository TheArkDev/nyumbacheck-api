const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
const pub = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, advertiser: u.advertiser });

router.post('/register', async (req, res) => {
  const p = z.object({
    name: z.string().min(2), email: z.string().email(), phone: z.string().optional(),
    password: z.string().min(8), role: z.enum(['tenant', 'landlord', 'agent']).default('tenant'),
  }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.flatten() });
  if (await User.findOne({ email: p.data.email })) return res.status(409).json({ error: 'Email already registered' });
  const u = await User.create({ ...p.data, passwordHash: await bcrypt.hash(p.data.password, 12) });
  res.status(201).json({ token: sign(u), user: pub(u) });
});

router.post('/login', async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.passwordHash)))
    return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ token: sign(u), user: pub(u) });
});

router.get('/me', requireAuth, async (req, res) => res.json(pub(await User.findById(req.user.id))));
module.exports = router;
