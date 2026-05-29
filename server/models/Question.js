import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true },
  isCorrect: { type: Boolean, required: true, default: false },
}, { _id: false });

const flagReasonSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const questionSchema = new mongoose.Schema({
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['single', 'multiple'],
    required: true,
  },
  text: {
    type: String,
    required: [true, 'Question text is required'],
  },
  options: {
    type: [optionSchema],
    validate: {
      validator: function (v) {
        return v.length >= 2 && v.length <= 6;
      },
      message: 'Questions must have between 2 and 6 options',
    },
  },
  explanation: {
    type: String,
    default: '',
  },
  subject: {
    type: String,
    default: '',
  },
  topic: {
    type: String,
    default: '',
  },
  group: {
    type: String,
    required: [true, 'Group is required'],
    trim: true,
  },
  language: {
    type: String,
    default: '',
    // Optional language tag for code-related questions: 'c', 'cpp', 'java', 'python', 'javascript', 'sql', etc.
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  codeSnippet: {
    type: String,
    default: '',
  },
  marks: {
    type: Number,
    default: 1,
    min: 0,
  },
  negativeMarks: {
    type: Number,
    default: 0,
    min: 0,
  },
  tags: [{
    type: String,
    trim: true,
  }],
  isGlobal: {
    type: Boolean,
    default: false,
  },
  usedInTests: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Test',
  }],
  flagCount: {
    type: Number,
    default: 0,
  },
  flagReasons: [flagReasonSchema],
  isResolved: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Indexes
questionSchema.index({ createdBy: 1 });
questionSchema.index({ type: 1 });
questionSchema.index({ subject: 1, topic: 1 });
questionSchema.index({ difficulty: 1 });
questionSchema.index({ isGlobal: 1 });
questionSchema.index({ tags: 1 });
questionSchema.index({ createdBy: 1, group: 1 });
questionSchema.index({ flagCount: -1 });

// Validate at least one correct option
questionSchema.pre('save', function (next) {
  const hasCorrect = this.options.some(opt => opt.isCorrect);
  if (!hasCorrect) {
    return next(new Error('At least one option must be marked as correct'));
  }

  if (this.type === 'single') {
    const correctCount = this.options.filter(opt => opt.isCorrect).length;
    if (correctCount !== 1) {
      return next(new Error('Single correct questions must have exactly one correct option'));
    }
  }

  if (this.type === 'multiple') {
    const correctCount = this.options.filter(opt => opt.isCorrect).length;
    if (correctCount < 1) {
      return next(new Error('Multiple correct questions must have at least one correct option'));
    }
  }

  next();
});

const Question = mongoose.model('Question', questionSchema);
export default Question;
