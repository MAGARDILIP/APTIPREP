import User from '../models/User.js';
import bcrypt from 'bcrypt';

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

// Change password (authenticated user)
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' });
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      return res.status(400).json({ message: 'Password must contain uppercase, lowercase, and a number' });
    }

    // Fetch user with passwordHash
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Prevent reusing the same password
    const isSame = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSame) {
      return res.status(400).json({ message: 'New password must be different from current password' });
    }

    // Hash and save new password
    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
