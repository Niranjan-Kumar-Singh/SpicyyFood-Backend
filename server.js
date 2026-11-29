const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const connectDB = require('./config/config');

const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const cartRoutes = require('./routes/cartRoutes');
const checkoutRoutes = require('./routes/checkoutRoutes');
const userRoutes = require('./routes/userRoutes');
const itemRoutes = require('./routes/itemRoutes');
const orderRoutes = require('./routes/orderRoutes');
const supportRoutes = require('./routes/supportRoutes');

dotenv.config();

const app = express();
// Trust reverse proxy headers (Render/Cloudflare) for accurate rate-limiting IP detection
app.set('trust proxy', 1);
connectDB();

// Security & Performance Middleware
app.use(helmet());
app.use(compression());

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
];
const envOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];

const corsOriginValidator = (origin, callback) => {
  // Allow non-browser / same-origin requests (curl, Render health checks, etc.)
  if (!origin) return callback(null, true);
  if (DEFAULT_ALLOWED_ORIGINS.includes(origin) || envOrigins.includes(origin)) {
    return callback(null, true);
  }
  // Allow Netlify production & deploy-preview domains even if CORS_ORIGIN is not set in Render
  if (/^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked origin: ${origin}`));
};

app.use(cors({ origin: corsOriginValidator, credentials: true }));

// Rate limiting — 200 req / 15 min per IP globally; stricter on auth
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many auth attempts, please try again later.' },
});

app.use(globalLimiter);
app.use(express.json({ limit: '2mb' }));
app.use(mongoSanitize()); // Strip $ and . from req.body / params

// Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/users', userRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/support', supportRoutes);

app.get('/', (req, res) => {
  res.send('SpicyyFood Backend is live');
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// 404 & Global Error Handlers
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes('Only image files')) {
    return res.status(400).json({ message: err.message });
  }
  if (err && err.message && err.message.startsWith('CORS blocked origin')) {
    return res.status(403).json({ message: err.message });
  }
  console.error(err.stack || err);
  return res.status(500).json({ message: 'Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}).on('error', (err) => console.error('Failed to start server:', err.message));
