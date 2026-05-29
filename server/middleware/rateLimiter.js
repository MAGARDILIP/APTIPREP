import { redis, isRedisAvailable } from '../config/redis.js';

// In-memory fallback when Redis is not available
const memoryStore = new Map();

const createRateLimiter = ({ windowMs = 60000, max = 100, keyPrefix = 'ratelimit' }) => {
  return async (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const key = `${keyPrefix}:${ip}`;

    try {
      if (isRedisAvailable()) {
        const current = await redis.incr(key);
        if (current === 1) {
          await redis.pexpire(key, windowMs);
        }

        res.setHeader('X-RateLimit-Limit', max);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, max - current));

        if (current > max) {
          const ttl = await redis.pttl(key);
          res.setHeader('Retry-After', Math.ceil(ttl / 1000));
          return res.status(429).json({
            message: 'Too many requests. Please try again later.',
            retryAfter: Math.ceil(ttl / 1000),
          });
        }
      } else {
        // In-memory fallback
        const now = Date.now();
        const record = memoryStore.get(key);

        if (!record || now - record.startTime > windowMs) {
          memoryStore.set(key, { count: 1, startTime: now });
        } else {
          record.count++;
          if (record.count > max) {
            const retryAfter = Math.ceil((record.startTime + windowMs - now) / 1000);
            res.setHeader('Retry-After', retryAfter);
            return res.status(429).json({
              message: 'Too many requests. Please try again later.',
              retryAfter,
            });
          }
        }
      }
    } catch (error) {
      console.error('Rate limiter error:', error.message);
      // On error, allow the request through
    }

    next();
  };
};

// Pre-configured rate limiters
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  keyPrefix: 'ratelimit:auth',
});

export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  keyPrefix: 'ratelimit:api',
});

export default createRateLimiter;
