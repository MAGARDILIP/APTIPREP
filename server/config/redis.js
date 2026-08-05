import Redis from 'ioredis';

let redis = null;
let redisAvailable = false;

const createRedisClient = () => {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';

  // Upstash uses TLS (rediss://) — ioredis needs explicit tls option
  const useTls = url.startsWith('rediss://');

  const client = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 5) {
        console.warn('⚠️  Redis retry limit reached — running without Redis');
        return null; // stop retrying
      }
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
    ...(useTls && { tls: { rejectUnauthorized: false } }),
  });

  client.on('connect', () => {
    redisAvailable = true;
    console.log('✅ Redis connected');
  });

  client.on('error', (err) => {
    if (redisAvailable) {
      console.warn('⚠️  Redis error:', err.message);
    }
    redisAvailable = false;
  });

  client.on('close', () => {
    redisAvailable = false;
  });

  return client;
};

const initRedis = async () => {
  redis = createRedisClient();
  try {
    await redis.connect();
  } catch (err) {
    console.warn('⚠️  Redis not available — features requiring Redis will be disabled');
    redisAvailable = false;
  }
  return redis;
};

const isRedisAvailable = () => redisAvailable;

const getRedis = () => (redisAvailable ? redis : null);

export { redis, initRedis, isRedisAvailable, getRedis };
export default redis;
