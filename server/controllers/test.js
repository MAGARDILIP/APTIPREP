import Test from '../models/Test.js';
import Question from '../models/Question.js';
import Attempt from '../models/Attempt.js';
import { generateInviteCode } from '../utils/inviteCodeGen.js';
import Invite from '../models/Invite.js';
import { createNotification, notifyMany } from '../services/notificationService.js';
import { getIO } from '../socket/socketHandler.js';

// GET /api/tests — List tests (creator's own + public)
export const getTests = async (req, res) => {
  try {
    const {
      page = 1, limit = 20,
      status, category, search, mine,
    } = req.query;

    const filter = {};

    if (mine === 'true') {
      filter.createdBy = req.user.id;
    } else if (req.query.registered === 'true') {
      // Fetch tests the user registered for + tests they created
      filter.$or = [
        { registeredUsers: req.user.id },
        { createdBy: req.user.id },
      ];
    } else if (req.user.role !== 'admin') {
      filter.$or = [
        { createdBy: req.user.id },
        { isPublished: true, accessType: 'public' },
      ];
    }

    if (status) filter.status = status;
    if (category) filter.categoryId = category;

    if (search) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
        ],
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [tests, total] = await Promise.all([
      Test.find(filter)
        .populate('createdBy', 'name email')
        .populate('categoryId', 'name slug icon')
        .populate('subcategoryId', 'name slug')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Test.countDocuments(filter),
    ]);

    // Enrich with user's attempt status for each test
    const testIds = tests.map(t => t._id);
    const userAttempts = await Attempt.find({
      userId: req.user.id,
      testId: { $in: testIds },
      isPractice: false,
    }).select('testId submittedAt score isActive').lean();

    // Build a map: testId → best attempt info
    const attemptMap = {};
    userAttempts.forEach(a => {
      const key = a.testId.toString();
      // Prioritize submitted attempts, then active ones
      if (!attemptMap[key] || (a.submittedAt && !attemptMap[key].submittedAt)) {
        attemptMap[key] = a;
      }
    });

    // Attach attempt info to each test
    const enrichedTests = tests.map(t => {
      const attempt = attemptMap[t._id.toString()];
      return {
        ...t,
        userAttempt: attempt ? {
          attemptId: attempt._id,
          submitted: !!attempt.submittedAt,
          score: attempt.score,
          isActive: attempt.isActive,
        } : null,
      };
    });

    res.json({
      tests: enrichedTests,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Get tests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/tests/:id — Single test (with questions if owner/admin)
export const getTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id)
      .populate('createdBy', 'name email avatar')
      .populate('categoryId', 'name slug icon')
      .populate('subcategoryId', 'name slug')
      .populate('sections.questions', 'text type options difficulty marks negativeMarks codeSnippet language subject topic tags');

    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // If not owner/admin, hide correct answers
    const isOwner = test.createdBy._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      // Strip correct answers from questions
      const sanitized = test.toObject();
      sanitized.sections = sanitized.sections.map(section => ({
        ...section,
        questions: section.questions.map(q => ({
          ...q,
          options: q.options.map(o => ({ text: o.text, _id: o._id })),
          explanation: undefined,
        })),
      }));
      return res.json({ test: sanitized });
    }

    res.json({ test });
  } catch (error) {
    console.error('Get test error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/tests — Create test
export const createTest = async (req, res) => {
  try {
    const {
      title, description, instructions,
      category, subcategory,
      sections, duration,
      scheduledStart, scheduledEnd, startTime, endTime,
      accessType, maxAttempts,
      proctoring, shuffleQuestions, shuffleOptions,
      showLeaderboard, showResultAfter,
      isPlatformTest, tags,
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ message: 'Test title is required' });
    }

    if (!sections || sections.length === 0) {
      return res.status(400).json({ message: 'At least one section with questions is required' });
    }

    // Calculate total questions and max score
    let totalQuestions = 0;
    let maxScore = 0;
    for (const section of sections) {
      if (!section.questions || section.questions.length === 0) {
        return res.status(400).json({ message: `Section "${section.name}" has no questions` });
      }
      totalQuestions += section.questions.length;
      const marksPerQ = section.marksPerQuestion || 1;
      maxScore += section.questions.length * marksPerQ;
    }

    // System limit: max 200 questions per test
    if (totalQuestions > 200) {
      return res.status(400).json({ message: `Maximum 200 questions per test allowed. You have ${totalQuestions}.` });
    }

    // Validate: test window must be >= duration
    const resolvedStart = startTime || scheduledStart;
    const resolvedEnd = endTime || scheduledEnd;
    if (resolvedStart && resolvedEnd) {
      const windowMs = new Date(resolvedEnd) - new Date(resolvedStart);
      const durationMs = (parseInt(duration) || 60) * 60000;
      if (windowMs < durationMs) {
        return res.status(400).json({
          message: `Test window (${Math.round(windowMs / 60000)} min) must be at least equal to the test duration (${parseInt(duration) || 60} min).`,
        });
      }
    }

    // Generate invite code
    const inviteCode = await generateInviteCode();

    const test = await Test.create({
      createdBy: req.user.id,
      title: title.trim(),
      description: description?.trim() || '',
      instructions: instructions?.trim() || '',
      categoryId: category,
      subcategoryId: subcategory,
      sections,
      duration: parseInt(duration) || 60,
      totalQuestions,
      maxScore,
      startTime: startTime || scheduledStart || null,
      endTime: endTime || scheduledEnd || null,
      accessType: accessType || 'public',
      maxAttempts: maxAttempts || 1,
      inviteCode,
      settings: {
        fullscreenEnforced: proctoring?.fullscreen ?? true,
        tabSwitchDetection: proctoring?.tabSwitch ?? true,
        blockKeyboard: proctoring?.blockKeyboard ?? true,
        cameraProctoring: proctoring?.webcam ?? false,
        cameraRequired: proctoring?.webcam ?? false,
        showLeaderboardDuringTest: showLeaderboard ?? true,
      },
      shuffleQuestions: shuffleQuestions ?? false,
      shuffleOptions: shuffleOptions ?? false,
      showResultAfter: showResultAfter || 'submit',
      isPlatformTest: req.user.role === 'admin' ? (isPlatformTest ?? false) : false,
      tags: tags || [],
      status: 'draft',
    });

    // Create invite record (with 30-day extended life past end time for result viewing)
    const extendedExpiry = scheduledEnd 
      ? new Date(new Date(scheduledEnd).getTime() + 30 * 24 * 60 * 60 * 1000) 
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await Invite.create({
      testId: test._id,
      code: inviteCode,
      createdBy: req.user.id,
      expiresAt: extendedExpiry,
    });

    // Mark questions as used
    const allQuestionIds = sections.flatMap(s => s.questions);
    await Question.updateMany(
      { _id: { $in: allQuestionIds } },
      { $addToSet: { usedInTests: test._id } }
    );

    await test.populate('createdBy', 'name email');
    await test.populate('categoryId', 'name slug icon');

    res.status(201).json({ message: 'Test created', test });
  } catch (error) {
    console.error('Create test error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// PUT /api/tests/:id — Update test
export const updateTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Don't allow editing live tests
    if (test.status === 'live') {
      return res.status(403).json({ message: 'Cannot edit a live test' });
    }

    const allowedUpdates = [
      'title', 'description', 'instructions', 'categoryId', 'subcategoryId',
      'sections', 'duration', 'startTime', 'endTime',
      'accessType', 'maxAttempts',
      'shuffleQuestions', 'shuffleOptions',
      'showResultAfter', 'tags', 'status',
    ];

    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) {
        test[field] = req.body[field];
      }
    }

    if (req.body.category !== undefined) test.categoryId = req.body.category;
    if (req.body.subcategory !== undefined) test.subcategoryId = req.body.subcategory;
    if (req.body.scheduledStart !== undefined) test.startTime = req.body.scheduledStart;
    if (req.body.scheduledEnd !== undefined) test.endTime = req.body.scheduledEnd;

    // Handle settings map
    if (req.body.proctoring !== undefined) {
      if (!test.settings) test.settings = {};
      test.settings.fullscreenEnforced = req.body.proctoring.fullscreen ?? test.settings.fullscreenEnforced;
      test.settings.tabSwitchDetection = req.body.proctoring.tabSwitch ?? test.settings.tabSwitchDetection;
      test.settings.blockKeyboard = req.body.proctoring.blockKeyboard ?? test.settings.blockKeyboard;
      test.settings.cameraProctoring = req.body.proctoring.webcam ?? test.settings.cameraProctoring;
      test.settings.cameraRequired = req.body.proctoring.webcam ?? test.settings.cameraRequired;
    }
    if (req.body.showLeaderboard !== undefined) {
      if (!test.settings) test.settings = {};
      test.settings.showLeaderboardDuringTest = req.body.showLeaderboard;
    }

    // Recalculate totals if sections changed
    if (req.body.sections) {
      let totalQuestions = 0;
      let maxScore = 0;
      for (const section of test.sections) {
        totalQuestions += section.questions.length;
        maxScore += section.questions.length * (section.marksPerQuestion || 1);
      }

      // System limit: max 200 questions per test
      if (totalQuestions > 200) {
        return res.status(400).json({ message: `Maximum 200 questions per test allowed. You have ${totalQuestions}.` });
      }

      test.totalQuestions = totalQuestions;
      test.maxScore = maxScore;
    }

    await test.save();
    await test.populate('createdBy', 'name email');
    await test.populate('categoryId', 'name slug icon');

    res.json({ message: 'Test updated', test });
  } catch (error) {
    console.error('Update test error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// PUT /api/tests/:id/publish — Publish test
export const publishTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (test.sections.length === 0 || test.totalQuestions === 0) {
      return res.status(400).json({ message: 'Cannot publish a test with no questions' });
    }

    // Validate: test window must be >= duration
    if (test.startTime && test.endTime) {
      const windowMs = new Date(test.endTime) - new Date(test.startTime);
      const durationMs = test.duration * 60000;
      if (windowMs < durationMs) {
        return res.status(400).json({
          message: `Test window (${Math.round(windowMs / 60000)} min) must be at least equal to the duration (${test.duration} min).`,
        });
      }
    }

    test.isPublished = true;
    test.status = test.startTime && new Date(test.startTime) > new Date()
      ? 'scheduled'
      : 'live';

    await test.save();
    try { getIO().emit('test-status-changed', test._id); } catch (e) { console.error('Socket error:', e.message); }
    await test.populate('createdBy', 'name email');

    res.json({ message: `Test ${test.status === 'scheduled' ? 'scheduled' : 'published'}`, test });
  } catch (error) {
    console.error('Publish test error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// DELETE /api/tests/:id
export const deleteTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (test.status === 'live') {
      return res.status(403).json({ message: 'Cannot delete a live test. End it first.' });
    }

    // Remove test reference from questions
    const allQuestionIds = test.sections.flatMap(s => s.questions);
    await Question.updateMany(
      { _id: { $in: allQuestionIds } },
      { $pull: { usedInTests: test._id } }
    );

    // Delete invite
    await Invite.deleteMany({ testId: test._id });

    await Test.findByIdAndDelete(req.params.id);
    try { getIO().emit('test-status-changed', test._id); } catch (e) { console.error('Socket error:', e.message); }
    res.json({ message: 'Test deleted' });
  } catch (error) {
    console.error('Delete test error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/tests/:id/duplicate — Duplicate test
export const duplicateTest = async (req, res) => {
  try {
    const original = await Test.findById(req.params.id).lean();
    if (!original) {
      return res.status(404).json({ message: 'Test not found' });
    }

    const inviteCode = await generateInviteCode();

    const duplicate = await Test.create({
      ...original,
      _id: undefined,
      title: `${original.title} (Copy)`,
      createdBy: req.user.id,
      inviteCode,
      status: 'draft',
      isPublished: false,
      startTime: null,
      endTime: null,
      attemptCount: 0,
      createdAt: undefined,
      updatedAt: undefined,
    });

    await Invite.create({
      testId: duplicate._id,
      code: inviteCode,
      createdBy: req.user.id,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    await duplicate.populate('createdBy', 'name email');

    res.status(201).json({ message: 'Test duplicated', test: duplicate });
  } catch (error) {
    console.error('Duplicate test error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/tests/join/:code — Join by invite code
export const joinByCode = async (req, res) => {
  try {
    const invite = await Invite.findOne({ code: req.params.code.toUpperCase() });
    if (!invite) {
      return res.status(404).json({ message: 'Invalid invite code' });
    }

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return res.status(410).json({ message: 'Invite code has expired' });
    }

    const test = await Test.findById(invite.testId)
      .populate('createdBy', 'name avatar')
      .populate('categoryId', 'name icon')
      .select('-sections.questions');

    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    res.json({ test });
  } catch (error) {
    console.error('Join by code error:', error);
    res.status(500).json({ message: 'Server error', errStack: error.stack });
  }
};

// PUT /api/tests/:id/reschedule — Reschedule a test
export const rescheduleTest = async (req, res) => {
  try {
    const { startTime, endTime, reason } = req.body;

    const test = req.test || await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (test.status === 'live') {
      return res.status(403).json({ message: 'Cannot reschedule a live test. Use emergency end first.' });
    }

    if (test.status === 'ended') {
      return res.status(403).json({ message: 'Cannot reschedule an ended test. Use "Run Again" instead.' });
    }

    if (!startTime || !endTime) {
      return res.status(400).json({ message: 'Start time and end time are required' });
    }

    const newStart = new Date(startTime);
    const newEnd = new Date(endTime);

    if (newEnd <= newStart) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    // Log reschedule
    test.rescheduleLog.push({
      oldStartTime: test.startTime,
      oldEndTime: test.endTime,
      newStartTime: newStart,
      newEndTime: newEnd,
      rescheduledBy: req.user.id,
      rescheduledAt: new Date(),
      reason: reason || '',
    });

    test.startTime = newStart;
    test.endTime = newEnd;
    test.rescheduleCount = (test.rescheduleCount || 0) + 1;

    // Re-evaluate status
    if (newStart > new Date()) {
      test.status = 'scheduled';
    }

    await test.save();

    // Notify participants who attempted previous sessions
    const participants = await Attempt.distinct('userId', { testId: test._id });
    if (participants.length > 0) {
      await notifyMany(participants, {
        type: 'test_rescheduled',
        title: `Test Rescheduled: ${test.title}`,
        message: `The test has been rescheduled to ${newStart.toLocaleString()}. ${reason ? `Reason: ${reason}` : ''}`,
        actionUrl: `/exam/${test._id}`,
        metadata: { testId: test._id },
      });
    }

    await test.populate('createdBy', 'name email');
    res.json({ message: 'Test rescheduled', test });
  } catch (error) {
    console.error('Reschedule test error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// POST /api/tests/:id/run-again — Run an ended test again as new session
export const runAgainTest = async (req, res) => {
  try {
    const original = await Test.findById(req.params.id).lean();
    if (!original) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (original.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { startTime, endTime } = req.body;

    if (!startTime || !endTime) {
      return res.status(400).json({ message: 'New start and end times are required' });
    }

    const inviteCode = await generateInviteCode();

    const newTest = await Test.create({
      ...original,
      _id: undefined,
      title: original.title,
      createdBy: req.user.id,
      inviteCode,
      status: new Date(startTime) > new Date() ? 'scheduled' : 'live',
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      totalAttempts: 0,
      rescheduleCount: 0,
      rescheduleLog: [],
      sessionNumber: (original.sessionNumber || 1) + 1,
      parentTestId: original.parentTestId || original._id,
      builtFromTest: original._id,
      emergencyEndedAt: null,
      emergencyEndedBy: null,
      createdAt: undefined,
      updatedAt: undefined,
    });

    // Create invite record
    await Invite.create({
      testId: newTest._id,
      code: inviteCode,
      createdBy: req.user.id,
      expiresAt: new Date(endTime),
    });

    await newTest.populate('createdBy', 'name email');

    res.status(201).json({ message: `Session ${newTest.sessionNumber} created`, test: newTest });
  } catch (error) {
    console.error('Run again error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// PUT /api/tests/:id/emergency-end — Emergency end a live test
export const emergencyEndTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (test.status !== 'live') {
      return res.status(400).json({ message: 'Only live tests can be emergency ended' });
    }

    test.status = 'ended';
    test.emergencyEndedAt = new Date();
    test.emergencyEndedBy = req.user.id;
    await test.save();

    try { getIO().emit('test-status-changed', test._id); } catch (e) { console.error('Socket error:', e.message); }

    // Count active attempts (will be auto-submitted by cron)
    const activeCount = await Attempt.countDocuments({
      testId: test._id,
      isActive: true,
      submittedAt: null,
    });

    // Notify all participants
    const participants = await Attempt.distinct('userId', { testId: test._id });
    if (participants.length > 0) {
      await notifyMany(participants, {
        type: 'emergency_ended',
        title: `Test Ended: ${test.title}`,
        message: 'The test has been ended by the administrator. Active attempts will be auto-submitted.',
        actionUrl: `/dashboard`,
        metadata: { testId: test._id },
      });
    }

    res.json({
      message: 'Test emergency ended',
      activeAttempts: activeCount,
      test: { _id: test._id, status: test.status },
    });
  } catch (error) {
    console.error('Emergency end error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// POST /api/tests/:id/register — Register user for a scheduled test
export const registerForTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Check if already registered
    if (test.registeredUsers.map(u => u.toString()).includes(req.user.id)) {
      return res.json({ message: 'Already registered for this test' });
    }

    // System limit: max 200 participants per test
    if (test.registeredUsers.length >= 200) {
      return res.status(400).json({ message: 'This test is full (maximum 200 participants)' });
    }

    test.registeredUsers.push(req.user.id);
    await test.save();

    res.json({ message: 'Registered for test successfully' });
  } catch (error) {
    console.error('Register for test error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/tests/:id/release-results — Release results for a manual-release test
export const releaseResults = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (test.showResultAfter !== 'manual') {
      return res.status(400).json({ message: 'This test does not use manual result release' });
    }

    if (test.resultsReleased) {
      return res.status(400).json({ message: 'Results have already been released' });
    }

    test.resultsReleased = true;
    test.resultsReleasedAt = new Date();
    await test.save();

    // Notify all participants who attempted this test (in-app only, no email)
    const participants = await Attempt.distinct('userId', {
      testId: test._id,
      isPractice: false,
      submittedAt: { $ne: null },
    });

    if (participants.length > 0) {
      await notifyMany(participants, {
        type: 'result_released',
        title: `Results Released: ${test.title}`,
        message: 'The test results are now available. Check your performance!',
        actionUrl: `/my-tests`,
        metadata: { testId: test._id },
      });
    }

    try { getIO().emit('test-results-released', test._id); } catch (e) { console.error('Socket error:', e.message); }

    res.json({
      message: 'Results released successfully',
      notified: participants.length,
      test: { _id: test._id, resultsReleased: true, resultsReleasedAt: test.resultsReleasedAt },
    });
  } catch (error) {
    console.error('Release results error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

