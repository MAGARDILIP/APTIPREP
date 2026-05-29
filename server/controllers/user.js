import User from '../models/User.js';

// Get user profile
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash -refreshToken');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update profile
export const updateProfile = async (req, res) => {
  try {
    const allowedFields = ['name', 'college', 'avatar', 'preferences', 'notificationPrefs'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (field === 'preferences' || field === 'notificationPrefs') {
          // Merge nested objects
          updates[field] = { ...req.body[field] };
        } else {
          updates[field] = req.body[field];
        }
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-passwordHash -refreshToken');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Profile updated', user });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get dashboard data
export const getDashboard = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('stats badges name');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // TODO: Aggregate attempt data for dashboard stats
    res.json({
      stats: user.stats,
      badges: user.badges,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get bookmarks
export const getBookmarks = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('bookmarks')
      .select('bookmarks');

    res.json({ bookmarks: user?.bookmarks || [] });
  } catch (error) {
    console.error('Get bookmarks error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Add bookmark
export const addBookmark = async (req, res) => {
  try {
    const { questionId } = req.params;
    await User.findByIdAndUpdate(req.user.id, {
      $addToSet: { bookmarks: questionId },
    });
    res.json({ message: 'Bookmark added' });
  } catch (error) {
    console.error('Add bookmark error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Remove bookmark
export const removeBookmark = async (req, res) => {
  try {
    const { questionId } = req.params;
    await User.findByIdAndUpdate(req.user.id, {
      $pull: { bookmarks: questionId },
    });
    res.json({ message: 'Bookmark removed' });
  } catch (error) {
    console.error('Remove bookmark error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
