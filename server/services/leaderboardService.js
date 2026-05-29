/**
 * Leaderboard Service — Redis sorted set operations for real-time rankings.
 */
import { getRedis, isRedisAvailable } from '../config/redis.js';

/**
 * Update a user's score in the test leaderboard
 */
export const updateScore = async (testId, userId, score) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.zadd(`leaderboard:${testId}`, score, userId.toString());
};

/**
 * Get top N users from the leaderboard
 * Returns array of { userId, score, rank }
 */
export const getTopN = async (testId, n = 50) => {
  const redis = getRedis();
  if (!redis) return [];

  const ranked = await redis.zrevrange(`leaderboard:${testId}`, 0, n - 1, 'WITHSCORES');

  const results = [];
  for (let i = 0; i < ranked.length; i += 2) {
    results.push({
      userId: ranked[i],
      score: parseFloat(ranked[i + 1]),
      rank: Math.floor(i / 2) + 1,
    });
  }
  return results;
};

/**
 * Get a specific user's rank (0-indexed from Redis, we return 1-indexed)
 */
export const getUserRank = async (testId, userId) => {
  const redis = getRedis();
  if (!redis) return null;

  const rank = await redis.zrevrank(`leaderboard:${testId}`, userId.toString());
  if (rank === null) return null;

  const score = await redis.zscore(`leaderboard:${testId}`, userId.toString());
  return {
    rank: rank + 1,
    score: parseFloat(score),
  };
};

/**
 * Get total number of participants
 */
export const getParticipantCount = async (testId) => {
  const redis = getRedis();
  if (!redis) return 0;
  return await redis.zcard(`leaderboard:${testId}`);
};

/**
 * Add user to active users set for a test
 */
export const addActiveUser = async (testId, userId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.sadd(`test:${testId}:activeUsers`, userId.toString());
};

/**
 * Remove user from active users set
 */
export const removeActiveUser = async (testId, userId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.srem(`test:${testId}:activeUsers`, userId.toString());
};

/**
 * Get active user count for a test
 */
export const getActiveCount = async (testId) => {
  const redis = getRedis();
  if (!redis) return 0;
  return await redis.scard(`test:${testId}:activeUsers`);
};

/**
 * Clean up leaderboard data for a test (after archiving)
 */
export const cleanupLeaderboard = async (testId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(`leaderboard:${testId}`);
  await redis.del(`test:${testId}:activeUsers`);
  await redis.del(`test:${testId}:submittedCount`);
};

export default {
  updateScore,
  getTopN,
  getUserRank,
  getParticipantCount,
  addActiveUser,
  removeActiveUser,
  getActiveCount,
  cleanupLeaderboard,
};
