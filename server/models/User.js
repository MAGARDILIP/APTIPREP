import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: 2,
    maxlength: 100,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['admin', 'student'],
    default: 'student',
  },
  avatar: {
    type: String,
    default: '',
  },
  college: {
    type: String,
    trim: true,
    default: '',
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  bookmarks: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question',
  }],
  refreshToken: {
    type: String,
    default: null,
  },
  notificationPrefs: {
    test_invite: { type: String, enum: ['inapp', 'email', 'both', 'none'], default: 'both' },
    test_starting_soon: { type: String, enum: ['inapp', 'email', 'both', 'none'], default: 'both' },
    result_unlocked: { type: String, enum: ['inapp', 'email', 'both', 'none'], default: 'inapp' },
    rank_achieved: { type: String, enum: ['inapp', 'email', 'both', 'none'], default: 'inapp' },
    platform_test_new: { type: String, enum: ['inapp', 'email', 'both', 'none'], default: 'inapp' },
  },
  preferences: {
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    fontSize: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
  },
  stats: {
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    lastActiveDate: { type: Date, default: null },
    longestStreak: { type: Number, default: 0 },
    testsAttempted: { type: Number, default: 0 },
    testsCreated: { type: Number, default: 0 },
    questionsAnswered: { type: Number, default: 0 },
  },
  badges: [{
    name: { type: String },
    description: { type: String },
    icon: { type: String },
    awardedAt: { type: Date, default: Date.now },
  }],
}, {
  timestamps: true,
});

// Index for frequent queries (email already indexed via unique: true)
userSchema.index({ role: 1 });
userSchema.index({ college: 1 });

// Virtual for initials (avatar fallback)
userSchema.virtual('initials').get(function () {
  return this.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
});

// Ensure virtuals are included in JSON
userSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.refreshToken;
    delete ret.__v;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);
export default User;
