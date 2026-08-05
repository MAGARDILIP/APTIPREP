import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import connectDB from './config/db.js';
import { initRedis } from './config/redis.js';
import { configureCloudinary } from './config/cloudinary.js';
import { initSocket } from './socket/socketHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { initCronJobs } from './jobs/cronJobs.js';

// Route imports
import authRoutes from './routes/auth.js';
import userRoutes from './routes/user.js';
import categoryRoutes from './routes/category.js';
import questionRoutes from './routes/question.js';
import testRoutes from './routes/test.js';
import attemptRoutes from './routes/attempt.js';
import notificationRoutes from './routes/notification.js';
import inviteRoutes from './routes/invite.js';
import adminRoutes from './routes/admin.js';

const app = express();
const server = createServer(app);

// Trust Render's reverse proxy (needed for rate limiter IP detection & secure cookies)
app.set('trust proxy', 1);

// ──────────── Middleware ────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(cors({
  origin: function (origin, callback) {
    const allowed = [
      process.env.CLIENT_URL,
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
    ].filter(Boolean);
    // Allow requests with no origin (mobile apps, Postman, server-to-server)
    if (!origin || allowed.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked: ${origin}`);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Global rate limiter (exempts /auth/refresh — it's auto-called on page load and must never be blocked)
app.use('/api', (req, res, next) => {
  if (req.path === '/auth/refresh') return next(); // skip rate limit for token refresh
  return apiLimiter(req, res, next);
});

// ──────────── Routes ────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Serve client build in production (optional — Vercel handles this normally)
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../client/dist');
  app.use(express.static(clientDist));
  // SPA fallback — serve index.html for non-API routes
  app.get('*', (req, res, next) => {
    if (req.originalUrl.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// 404 handler (only hits for /api/* routes in production)
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[ERROR] Unhandled error:', err);
  res.status(err.status || 500).json({
    message: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message,
  });
});

// ──────────── Start Server ────────────
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Initialize Redis (graceful — won't crash if unavailable)
    await initRedis();

    // Configure Cloudinary (graceful — won't crash if unconfigured)
    configureCloudinary();

    // Initialize Socket.io
    const ioInstance = initSocket(server);

    // Initialize cron jobs (auto-publish, auto-end, auto-submit)
    initCronJobs(ioInstance);

    server.listen(PORT, () => {
      console.log(`\n[INFO] Server running on http://localhost:${PORT}`);
      console.log(`[INFO] Socket.io ready`);
      console.log(`[INFO] CORS origin: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
      console.log(`[INFO] Health: http://localhost:${PORT}/api/health\n`);
    });
  } catch (error) {
    console.error('[ERROR] Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
