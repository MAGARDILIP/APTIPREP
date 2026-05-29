import Question from '../models/Question.js';
import { parseCSV, parseJSON, generateCSVTemplate } from '../utils/csvParser.js';
import { body, query, validationResult } from 'express-validator';
import multer from 'multer';

// Multer setup for file uploads (CSV/JSON)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['text/csv', 'application/json', 'text/plain',
      'application/vnd.ms-excel', 'application/octet-stream'];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(csv|json)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV and JSON files are allowed'), false);
    }
  },
});

export const uploadFile = upload.single('file');

// Validation rules
export const questionValidation = [
  body('type').isIn(['single', 'multiple']),
  body('text').trim().notEmpty().withMessage('Question text is required'),
  body('group').trim().notEmpty().withMessage('Group is required'),
  body('options').isArray({ min: 2, max: 6 }).withMessage('2-6 options required'),
  body('options.*.text').notEmpty().withMessage('Option text is required'),
  body('difficulty').optional().isIn(['easy', 'medium', 'hard']),
];

// GET /api/questions — Creator's question bank (paginated, filtered)
export const getQuestions = async (req, res) => {
  try {
    const {
      page = 1, limit = 20,
      type, difficulty, subject, topic, language, group,
      search, isGlobal,
    } = req.query;

    const filter = {};

    // Show user's own questions + global questions
    if (isGlobal === 'true') {
      filter.isGlobal = true;
    } else if (req.user.role === 'admin') {
      // Admin sees all
    } else {
      filter.$or = [
        { createdBy: req.user.id },
        { isGlobal: true },
      ];
    }

    if (type) filter.type = type;
    if (difficulty) filter.difficulty = difficulty;
    if (subject) filter.subject = { $regex: subject, $options: 'i' };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };
    if (language) filter.language = language.toLowerCase();
    if (group) filter.group = { $regex: `^${group}$`, $options: 'i' };

    if (search) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { text: { $regex: search, $options: 'i' } },
          { topic: { $regex: search, $options: 'i' } },
          { subject: { $regex: search, $options: 'i' } },
          { tags: { $regex: search, $options: 'i' } },
        ],
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [questions, total] = await Promise.all([
      Question.find(filter)
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Question.countDocuments(filter),
    ]);

    res.json({
      questions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Get questions error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/questions/:id — Single question
export const getQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id)
      .populate('createdBy', 'name email');
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    res.json({ question });
  } catch (error) {
    console.error('Get question error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/questions — Create single question
export const createQuestion = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      type, text, options, explanation, subject, topic,
      language, difficulty, marks, negativeMarks, tags,
      codeSnippet, imageUrl,
    } = req.body;

    const question = await Question.create({
      createdBy: req.user.id,
      type, text, options, explanation, subject, topic,
      group: req.body.group?.trim() || '',
      language: language?.toLowerCase() || '',
      difficulty: difficulty || 'medium',
      marks: marks || 1,
      negativeMarks: negativeMarks || 0,
      tags: tags || [],
      codeSnippet: codeSnippet || '',
      imageUrl: imageUrl || '',
      isGlobal: req.user.role === 'admin' ? (req.body.isGlobal ?? false) : false,
    });

    await question.populate('createdBy', 'name email');

    res.status(201).json({ message: 'Question created', question });
  } catch (error) {
    console.error('Create question error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// PUT /api/questions/:id — Update question
export const updateQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    // Ownership check
    if (question.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to edit this question' });
    }

    // Check if question is used in scheduled/live tests
    if (question.usedInTests?.length > 0) {
      // Only allow editing explanation and tags for questions in active tests
      const allowedFields = ['explanation', 'tags', 'subject', 'topic'];
      const updateKeys = Object.keys(req.body);
      const restrictedEdit = updateKeys.some(k => !allowedFields.includes(k));
      if (restrictedEdit) {
        return res.status(403).json({
          message: 'This question is used in tests. Only explanation and tags can be edited.',
        });
      }
    }

    const allowedUpdates = [
      'type', 'text', 'options', 'explanation', 'subject', 'topic', 'group',
      'language', 'difficulty', 'marks', 'negativeMarks', 'tags',
      'codeSnippet', 'imageUrl',
    ];

    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) {
        question[field] = req.body[field];
      }
    }

    await question.save();
    await question.populate('createdBy', 'name email');

    res.json({ message: 'Question updated', question });
  } catch (error) {
    console.error('Update question error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// DELETE /api/questions/:id
export const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    if (question.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (question.usedInTests?.length > 0) {
      return res.status(403).json({
        message: 'Cannot delete — question is used in tests. Remove it from tests first.',
      });
    }

    await Question.findByIdAndDelete(req.params.id);
    res.json({ message: 'Question deleted' });
  } catch (error) {
    console.error('Delete question error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/questions/import — Bulk import CSV/JSON
export const importQuestions = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const content = req.file.buffer.toString('utf-8');
    const isCSV = req.file.originalname.toLowerCase().endsWith('.csv') ||
                  req.file.mimetype === 'text/csv';

    const { questions, errors } = isCSV
      ? parseCSV(content)
      : parseJSON(content);

    if (questions.length === 0 && errors.length > 0) {
      return res.status(400).json({
        message: 'No valid questions found',
        errors,
        imported: 0,
      });
    }

    // Save all valid questions
    const saved = await Question.insertMany(
      questions.map(q => ({
        ...q,
        createdBy: req.user.id,
        isGlobal: req.user.role === 'admin' ? (req.body.isGlobal === 'true') : false,
      }))
    );

    res.status(201).json({
      message: `${saved.length} questions imported successfully`,
      imported: saved.length,
      errors: errors.length > 0 ? errors : undefined,
      errorCount: errors.length,
      questions: saved,
    });
  } catch (error) {
    console.error('Import questions error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// GET /api/questions/template/csv — Download CSV template
export const getCSVTemplate = (req, res) => {
  const csv = generateCSVTemplate();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=question_template.csv');
  res.send(csv);
};



// POST /api/questions/:id/flag — Flag/report a question
export const flagQuestion = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason?.trim()) {
      return res.status(400).json({ message: 'Reason is required' });
    }

    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    // Check if already flagged by this user
    const alreadyFlagged = question.flagReasons.some(
      f => f.userId.toString() === req.user.id
    );
    if (alreadyFlagged) {
      return res.status(409).json({ message: 'You have already flagged this question' });
    }

    question.flagReasons.push({
      userId: req.user.id,
      reason: reason.trim(),
    });
    question.flagCount = question.flagReasons.length;
    await question.save();

    res.json({ message: 'Question flagged for review' });
  } catch (error) {
    console.error('Flag question error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/questions/groups — Get distinct group names for user's questions
export const getGroups = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'admin') {
      // Admin sees all groups
    } else {
      filter.$or = [
        { createdBy: req.user.id },
        { isGlobal: true },
      ];
    }

    const groups = await Question.distinct('group', {
      ...filter,
      group: { $ne: '' },
    });

    res.json({ groups: groups.sort() });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
