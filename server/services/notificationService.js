/**
 * Notification Service — Creates and delivers notifications via MongoDB, Redis, Socket.io, and Email.
 */
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { getRedis } from '../config/redis.js';
import { getIO } from '../socket/socketHandler.js';
import { sendNotificationEmail } from './emailService.js';

/**
 * Create and deliver a notification to a user.
 * @param {Object} options
 * @param {string} options.userId - Target user ID
 * @param {string} options.type - Notification type enum
 * @param {string} options.title - Notification title
 * @param {string} options.message - Notification message
 * @param {string} [options.actionUrl] - Optional action URL
 * @param {Object} [options.metadata] - Optional metadata
 */
export const createNotification = async ({
  userId, type, title, message, actionUrl = '', metadata = {},
}) => {
  try {
    // Save to MongoDB
    const notification = await Notification.create({
      userId, type, title, message, actionUrl, metadata,
    });

    // Push to Redis unread list (keep last 50)
    const redis = getRedis();
    if (redis) {
      const key = `notif:${userId}:unread`;
      await redis.lpush(key, JSON.stringify({
        _id: notification._id,
        type, title, message, actionUrl, metadata,
        createdAt: notification.createdAt,
      }));
      await redis.ltrim(key, 0, 49);
    }

    // Emit via Socket.io
    try {
      const io = getIO();
      if (redis) {
        const socketId = await redis.get(`socket:${userId}`);
        if (socketId) {
          io.to(socketId).emit('notification', {
            _id: notification._id,
            type, title, message, actionUrl, metadata,
            createdAt: notification.createdAt,
          });
        }
      }
    } catch {
      // Socket not initialized yet — skip
    }

    // Only handling in-app notifications (MongoDB, Redis, Socket.io)
    // Emails are explicitly handled by specific controllers (e.g., sendInviteEmail)

    return notification;
  } catch (error) {
    console.error('Create notification error:', error.message);
    return null;
  }
};

/**
 * Send notification to multiple users
 */
export const notifyMany = async (userIds, { type, title, message, actionUrl, metadata }) => {
  const results = [];
  for (const userId of userIds) {
    const n = await createNotification({ userId, type, title, message, actionUrl, metadata });
    if (n) results.push(n);
  }
  return results;
};

/**
 * Get unread count for a user (Redis-first, fallback MongoDB)
 */
export const getUnreadCount = async (userId) => {
  const redis = getRedis();
  if (redis) {
    const count = await redis.llen(`notif:${userId}:unread`);
    if (count > 0) return count;
  }

  return await Notification.countDocuments({ userId, isRead: false });
};

/**
 * Mark notifications as read
 */
export const markAsRead = async (userId, notificationIds) => {
  await Notification.updateMany(
    { _id: { $in: notificationIds }, userId },
    { isRead: true }
  );

  // Clear Redis cache
  const redis = getRedis();
  if (redis) {
    await redis.del(`notif:${userId}:unread`);
  }
};

/**
 * Mark all as read for a user
 */
export const markAllAsRead = async (userId) => {
  await Notification.updateMany(
    { userId, isRead: false },
    { isRead: true }
  );

  const redis = getRedis();
  if (redis) {
    await redis.del(`notif:${userId}:unread`);
  }
};

export default {
  createNotification,
  notifyMany,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
