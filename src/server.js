require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connect = require('./config/db');
const Listing = require('./models/Listing');

const app = express();
app.use(helmet(), cors(), express.json({ limit: '1mb' }));
app.get('/health', (_q, r) => r.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/images', require('./routes/images'));
app.use('/api/admin', require('./routes/admin'));
app.use((err, _q, res, _n) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

connect().then(() => {
  // Hourly: expire stale listings so availability stays accurate.
  setInterval(() => Listing.updateMany({ status: 'published', expiresAt: { $lte: new Date() } }, { status: 'expired' }).catch(console.error), 36e5);
  app.listen(process.env.PORT || 4000, () => console.log('API on :' + (process.env.PORT || 4000)));
}).catch((e) => { console.error(e); process.exit(1); });
