import mongoose from 'mongoose';

const entrySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  avatar: { type: String, default: '' },
  score: { type: Number, default: 0 },
  attempted: { type: Number, default: 0 },
  timeElapsed: { type: Number, default: 0 }, // seconds
  rank: { type: Number, default: 0 },
}, { _id: false });

const leaderboardSchema = new mongoose.Schema({
  testId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Test',
    required: true,
    unique: true,
  },
  entries: [entrySchema],
  updatedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

leaderboardSchema.index({ testId: 1 });

const Leaderboard = mongoose.model('Leaderboard', leaderboardSchema);
export default Leaderboard;
