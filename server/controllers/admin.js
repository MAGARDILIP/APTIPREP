/**
 * Admin Controller — Platform analytics, user management, test management.
 * All endpoints require admin role.
 */
import User from '../models/User.js';
import Test from '../models/Test.js';
import Attempt from '../models/Attempt.js';
import Question from '../models/Question.js';
import Notification from '../models/Notification.js';
import Category from '../models/Category.js';

// GET /api/admin/stats — Platform analytics
export const getPlatformStats = async (req, res) => {
  try {
    const [
      userCount, activeUsers, testCount, questionCount,
      attemptCount, liveTests, scheduledTests,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Test.countDocuments(),
      Question.countDocuments(),
      Attempt.countDocuments({ isPractice: false }),
      Test.countDocuments({ status: 'live' }),
      Test.countDocuments({ status: 'scheduled' }),
    ]);

    // Recent signups (last 7 days)
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentSignups = await User.countDocuments({ createdAt: { $gte: weekAgo } });

    // Recent attempts (last 7 days)
    const recentAttempts = await Attempt.countDocuments({
      createdAt: { $gte: weekAgo },
      isPractice: false,
    });

    // Top categories
    const topCategories = await Test.aggregate([
      { $match: { categoryId: { $ne: null } } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
      { $unwind: '$category' },
      { $project: { name: '$category.name', count: 1 } },
    ]);

    // Daily signups for the last 14 days
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const dailySignups = await User.aggregate([
      { $match: { createdAt: { $gte: twoWeeksAgo } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      }},
      { $sort: { _id: 1 } },
    ]);

    res.json({
      stats: {
        users: { total: userCount, active: activeUsers, recentSignups },
        tests: { total: testCount, live: liveTests, scheduled: scheduledTests },
        questions: questionCount,
        attempts: { total: attemptCount, recent: recentAttempts },
      },
      topCategories,
      dailySignups,
    });
  } catch (error) {
    console.error('Get platform stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/admin/users — List all users with pagination
export const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role, status } = req.query;
    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    if (role) filter.role = role;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash -refreshToken')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      User.countDocuments(filter),
    ]);

    // Attach attempt counts
    const userIds = users.map((u) => u._id);
    const attemptCounts = await Attempt.aggregate([
      { $match: { userId: { $in: userIds }, isPractice: false } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);
    const countMap = {};
    attemptCounts.forEach((a) => { countMap[a._id.toString()] = a.count; });

    const enriched = users.map((u) => ({
      ...u,
      attemptCount: countMap[u._id.toString()] || 0,
    }));

    res.json({
      users: enriched,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/admin/users/:id — Update user (role, active status)
export const updateUser = async (req, res) => {
  try {
    const { role, isActive } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent self-demotion
    if (user._id.toString() === req.user.id && role && role !== 'admin') {
      return res.status(400).json({ message: 'Cannot remove your own admin role' });
    }

    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();
    res.json({ message: 'User updated', user });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/admin/tests — List all tests (admin view)
export const getAllTests = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    const filter = {};

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (status) filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [tests, total] = await Promise.all([
      Test.find(filter)
        .populate('createdBy', 'name email')
        .populate('categoryId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Test.countDocuments(filter),
    ]);

    res.json({
      tests,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Get all tests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/admin/categories — List all categories with stats
export const getCategoriesWithStats = async (req, res) => {
  try {
    const categories = await Category.find().lean();

    // Add test counts per category
    const counts = await Test.aggregate([
      { $match: { categoryId: { $ne: null } } },
      { $group: { _id: '$categoryId', testCount: { $sum: 1 } } },
    ]);
    const countMap = {};
    counts.forEach((c) => { countMap[c._id.toString()] = c.testCount; });

    const enriched = categories.map((cat) => ({
      ...cat,
      testCount: countMap[cat._id.toString()] || 0,
    }));

    res.json({ categories: enriched });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/admin/broadcast — Send notification to all users
export const broadcastNotification = async (req, res) => {
  try {
    const { title, message, type = 'general', actionUrl = '' } = req.body;

    if (!title || !message) {
      return res.status(400).json({ message: 'Title and message are required' });
    }

    const users = await User.find({ isActive: true }, '_id');
    const notifications = users.map((u) => ({
      userId: u._id,
      type,
      title,
      message,
      actionUrl,
    }));

    await Notification.insertMany(notifications);

    res.json({ message: `Broadcast sent to ${users.length} users` });
  } catch (error) {
    console.error('Broadcast error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
