import mongoose from 'mongoose';

const responseSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question',
    required: true,
  },
  selected: [{
    type: Number, // indices of selected options
  }],
  timeTaken: {
    type: Number, // seconds spent on this question
    default: 0,
  },
  status: {
    type: String,
    enum: ['answered', 'not-answered', 'review', 'not-visited'],
    default: 'not-visited',
  },
}, { _id: false });

const snapshotSchema = new mongoose.Schema({
  url: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  faceStatus: {
    type: String,
    enum: ['face_found', 'no_face', 'multiple_faces', 'face_away', 'unknown'],
    default: 'unknown',
  },
}, { _id: false });

const violationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: [
      'fullscreen_exit', 'tab_switch', 'window_focus_lost', 'window_blur',
      'screenshot_attempt', 'devtools_suspected',
      'no_face', 'multiple_faces', 'face_away',
      'keyboard_shortcut', 'webcam_denied',
    ],
    required: true,
  },
  timestamp: { type: Date, default: Date.now },
  details: { type: String, default: '' },
}, { _id: false });

const sectionScoreSchema = new mongoose.Schema({
  sectionName: String,
  score: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
  wrong: { type: Number, default: 0 },
  skipped: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
}, { _id: false });

const attemptSchema = new mongoose.Schema({
  testId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Test',
    required: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  startedAt: {
    type: Date,
    default: Date.now,
  },
  submittedAt: {
    type: Date,
    default: null,
  },
  isPractice: {
    type: Boolean,
    default: false,
  },
  cameraConsentAt: {
    type: Date,
    default: null,
  },
  responses: [responseSchema],
  snapshots: [snapshotSchema],
  score: {
    type: Number,
    default: 0,
  },
  maxScore: {
    type: Number,
    default: 0,
  },
  rank: {
    type: Number,
    default: 0,
  },
  totalParticipants: {
    type: Number,
    default: 0,
  },
  percentile: {
    type: Number,
    default: 0,
  },
  sectionScores: [sectionScoreSchema],
  violations: [violationSchema],
  autoSubmitted: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: true, // false after submission
  },
}, {
  timestamps: true,
});

// Indexes
attemptSchema.index({ testId: 1, userId: 1 });
attemptSchema.index({ userId: 1 });
attemptSchema.index({ testId: 1, isPractice: 1 });
attemptSchema.index({ testId: 1, isActive: 1 });
attemptSchema.index({ testId: 1, score: -1 }); // for leaderboard

// Virtual: percentage score
attemptSchema.virtual('percentage').get(function () {
  if (this.maxScore === 0) return 0;
  return Math.round((this.score / this.maxScore) * 100 * 100) / 100;
});

attemptSchema.set('toJSON', { virtuals: true });

const Attempt = mongoose.model('Attempt', attemptSchema);
export default Attempt;
