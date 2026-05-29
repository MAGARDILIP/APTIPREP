import mongoose from 'mongoose';

const sectionSchema = new mongoose.Schema({
  name: { type: String, required: true },
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  timeLimit: { type: Number, default: 0 }, // minutes, 0 = no per-section limit
  marksPerQuestion: { type: Number, default: 1 },
  negativeMarks: { type: Number, default: 0 },
  partialMarking: { type: Boolean, default: false },
}, { _id: true });

const rescheduleLogSchema = new mongoose.Schema({
  oldStartTime: Date,
  oldEndTime: Date,
  newStartTime: Date,
  newEndTime: Date,
  rescheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rescheduledAt: { type: Date, default: Date.now },
  reason: { type: String, default: '' },
}, { _id: false });

const testSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Test title is required'],
    trim: true,
    maxlength: 200,
  },
  description: {
    type: String,
    default: '',
    maxlength: 2000,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  visibility: {
    type: String,
    enum: ['public', 'private'],
    default: 'public',
  },
  isPlatformTest: {
    type: Boolean,
    default: false,
  },
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
  },
  subcategoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subcategory',
  },
  startTime: {
    type: Date,
    required: [
      function () { return this.status !== 'draft'; },
      'Start time is required for published tests',
    ],
  },
  endTime: {
    type: Date,
    required: [
      function () { return this.status !== 'draft'; },
      'End time is required for published tests',
    ],
  },
  duration: {
    type: Number, // minutes per attempt
    required: [true, 'Duration is required'],
    min: 1,
  },
  totalQuestions: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 0 },
  sections: [sectionSchema],
  shuffleQuestions: { type: Boolean, default: false },
  shuffleOptions: { type: Boolean, default: false },
  maxAttemptsPerUser: { type: Number, default: 1, min: 1 },
  inviteCode: { type: String, unique: true, sparse: true },
  inviteLink: { type: String },
  status: {
    type: String,
    enum: ['draft', 'scheduled', 'live', 'ended'],
    default: 'draft',
  },
  isArchived: { type: Boolean, default: false },
  builtFromTest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Test',
    default: null,
  },
  settings: {
    fullscreenEnforced: { type: Boolean, default: true },
    tabSwitchDetection: { type: Boolean, default: true },
    blockKeyboard: { type: Boolean, default: true },
    maxViolations: { type: Number, default: 3 },
    cameraProctoring: { type: Boolean, default: false },
    cameraRequired: { type: Boolean, default: false },
    snapshotInterval: { type: Number, default: 60 }, // seconds
    faceDetectionAlerts: { type: Boolean, default: true },
    autoSubmitOnFaceViolations: { type: Number, default: 0 }, // 0 = disabled
    showLeaderboardDuringTest: { type: Boolean, default: true },
  },
  showResultAfter: { 
    type: String, 
    enum: ['submit', 'end', 'manual'], 
    default: 'submit' 
  },
  resultsReleased: { type: Boolean, default: false },
  resultsReleasedAt: { type: Date, default: null },
  rescheduleCount: { type: Number, default: 0 },
  rescheduleLog: [rescheduleLogSchema],
  sessionNumber: { type: Number, default: 1 },
  parentTestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Test',
    default: null,
  },
  emergencyEndedAt: { type: Date, default: null },
  emergencyEndedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  totalAttempts: { type: Number, default: 0 }, // live attempts only
  registeredUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  rating: {
    average: { type: Number, default: 0 },
    count: { type: Number, default: 0 },
  },
}, {
  timestamps: true,
});

// Indexes
testSchema.index({ createdBy: 1 });
testSchema.index({ status: 1 });
testSchema.index({ categoryId: 1 });
testSchema.index({ subcategoryId: 1 });
testSchema.index({ visibility: 1, status: 1 });
testSchema.index({ startTime: 1 });
testSchema.index({ endTime: 1 });
// inviteCode already indexed via unique: true
testSchema.index({ isPlatformTest: 1 });
testSchema.index({ isArchived: 1 });
testSchema.index({ title: 'text', description: 'text' });

// Pre-save hook to automatically calculate total questions and marks
testSchema.pre('save', function (next) {
  if (this.sections) {
    let qCount = 0;
    let mCount = 0;
    for (const section of this.sections) {
      const qLen = section.questions?.length || 0;
      qCount += qLen;
      mCount += qLen * (section.marksPerQuestion || 1);
    }
    this.totalQuestions = qCount;
    this.totalMarks = mCount;
  }
  next();
});

testSchema.set('toJSON', { virtuals: true });
testSchema.set('toObject', { virtuals: true });

// Virtual: maxScore aliases totalMarks for frontend compatibility
testSchema.virtual('maxScore').get(function () {
  return this.totalMarks;
});

const Test = mongoose.model('Test', testSchema);
export default Test;
