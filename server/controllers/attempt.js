import Attempt from '../models/Attempt.js';
import Test from '../models/Test.js';
import Question from '../models/Question.js';
import { scoreQuestion } from '../utils/scoreEngine.js';
import { getRedis } from '../config/redis.js';
import { getIO } from '../socket/socketHandler.js';

/**
 * Adapts scoreQuestion to the attempt controller's calling convention.
 * Takes a question doc, selected option indices, marks config
 * and returns { isCorrect, marks }.
 */
function scoreAnswer(question, selectedIndices, marksPerQuestion, negativeMarks, partialMarking) {
  if (!selectedIndices || selectedIndices.length === 0) {
    return { isCorrect: false, marks: 0 };
  }

  const questionWithMarks = {
    ...(question.toObject ? question.toObject() : question),
    marks: marksPerQuestion,
    negativeMarks,
  };

  const response = { selected: selectedIndices };
  const points = scoreQuestion(questionWithMarks, response, partialMarking);

  // Determine correctness: positive score = correct
  const isCorrect = points > 0;

  return { isCorrect, marks: points };
}

// POST /api/attempts/start — Start a test attempt
export const startAttempt = async (req, res) => {
  try {
    const { testId, isPractice = false } = req.body;

    const test = await Test.findById(testId)
      .populate('sections.questions', 'text type options difficulty codeSnippet language subject topic imageUrl');

    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Skip validation for practice mode on ended tests
    if (!isPractice) {
      if (test.status === 'draft') {
        return res.status(403).json({ message: 'This test is not available' });
      }

      if (test.status === 'ended') {
        return res.status(403).json({ message: 'This test has ended' });
      }

      if (test.startTime && new Date(test.startTime) > new Date()) {
        return res.status(403).json({ message: 'This test has not started yet' });
      }

      if (test.endTime && new Date(test.endTime) < new Date()) {
        return res.status(403).json({ message: 'This test window has closed' });
      }
    } else {
      // Practice mode: test must exist and not be draft
      if (test.status === 'draft') {
        return res.status(403).json({ message: 'This test is not available for practice' });
      }
    }

    // Check max attempts (only for real attempts)
    if (!isPractice && test.maxAttemptsPerUser > 0) {
      const attemptCount = await Attempt.countDocuments({
        userId: req.user.id,
        testId,
        isPractice: false,
        submittedAt: { $ne: null },
      });
      if (attemptCount >= test.maxAttemptsPerUser) {
        return res.status(403).json({ message: `Maximum ${test.maxAttemptsPerUser} attempt(s) reached` });
      }
    }

    // Check for existing in-progress attempt (resume on refresh instead of creating new)
    let existing = await Attempt.findOne({
      userId: req.user.id,
      testId,
      isPractice: isPractice,
      isActive: true,
      submittedAt: null,
    });

    if (existing) {
      // Check if the attempt's timer has expired (especially important for practice)
      const startedAt = new Date(existing.startedAt);
      const elapsed = Math.floor((Date.now() - startedAt.getTime()) / 1000);
      const totalSeconds = (test.duration || 60) * 60;

      if (elapsed >= totalSeconds) {
        // Timer expired — close this attempt silently (don't return stale data)
        existing.isActive = false;
        existing.submittedAt = new Date();
        await existing.save();
        // Fall through to create a new attempt below
      } else {
        const examData = buildExamData(test, existing);
        return res.json({ message: 'Resuming attempt', attempt: existing, exam: examData });
      }
    }

    // Auto-register user if not already in registeredUsers (safety net for direct navigation)
    if (!test.registeredUsers.map(u => u.toString()).includes(req.user.id)) {
      // System limit: max 200 participants per test
      if (test.registeredUsers.length >= 200) {
        return res.status(400).json({ message: 'This test is full (maximum 200 participants)' });
      }
      test.registeredUsers.push(req.user.id);
      await test.save();
    }

    // Create new attempt with empty responses
    const responses = [];
    test.sections.forEach((section, sIdx) => {
      section.questions.forEach((q) => {
        responses.push({
          questionId: q._id,
          selected: [],
          status: 'not-visited',
          timeTaken: 0,
        });
      });
    });

    const attempt = await Attempt.create({
      userId: req.user.id,
      testId,
      startedAt: new Date(),
      isPractice,
      isActive: true,
      responses,
      violations: [],
    });

    // Build exam data (strip correct answers)
    const examData = buildExamData(test, attempt);

    // Cache attempt in Redis for real-time updates
    const redis = getRedis();
    if (redis && !isPractice) {
      await redis.setex(
        `attempt:${attempt._id}`,
        test.duration * 60 + 300,
        JSON.stringify({
          userId: req.user.id,
          testId,
          startedAt: attempt.startedAt,
        })
      );
    }

    res.status(201).json({ message: 'Attempt started', attempt, exam: examData });
  } catch (error) {
    console.error('Start attempt error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// GET /api/attempts/test/:testId/active — Check for active (in-progress) attempt without creating one
export const getActiveAttempt = async (req, res) => {
  try {
    const { testId } = req.params;
    const isPractice = req.query.isPractice === 'true';

    const existing = await Attempt.findOne({
      userId: req.user.id,
      testId,
      isPractice,
      isActive: true,
      submittedAt: null,
    }).select('_id startedAt').lean();

    if (!existing) {
      return res.json({ hasActive: false });
    }

    // Check if timer expired
    const test = await Test.findById(testId).select('duration').lean();
    const elapsed = Math.floor((Date.now() - new Date(existing.startedAt).getTime()) / 1000);
    const totalSeconds = ((test?.duration) || 60) * 60;

    if (elapsed >= totalSeconds) {
      // Expired — clean it up
      await Attempt.updateOne({ _id: existing._id }, { isActive: false, submittedAt: new Date() });
      return res.json({ hasActive: false });
    }

    res.json({ hasActive: true, attemptId: existing._id, timeRemaining: totalSeconds - elapsed });
  } catch (error) {
    console.error('Get active attempt error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Seeded pseudo-random number generator (deterministic shuffle per attempt)
function seededRandom(seed) {
  let s = 0;
  for (let i = 0; i < seed.length; i++) {
    s = ((s << 5) - s + seed.charCodeAt(i)) | 0;
  }
  return function() {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s % 10000) / 10000;
  };
}

// Fisher-Yates shuffle with seeded random
function shuffleArray(arr, rng) {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Build exam data with questions (correct answers stripped)
function buildExamData(test, attempt) {
  // Create a deterministic RNG seeded with the attempt ID so:
  // - Different users get different orders
  // - Same user on refresh gets the same order
  const rng = seededRandom(attempt._id.toString());

  const sections = test.sections.map((section) => {
    let questions = section.questions.map((q) => ({
      _id: q._id,
      text: q.text,
      type: q.type,
      options: q.options.map((o) => ({ _id: o._id, text: o.text })), // Strip isCorrect
      difficulty: q.difficulty,
      codeSnippet: q.codeSnippet,
      language: q.language,
      imageUrl: q.imageUrl,
    }));

    // Shuffle questions within section if enabled
    if (test.shuffleQuestions) {
      questions = shuffleArray(questions, rng);
    }

    // Shuffle options within each question if enabled
    if (test.shuffleOptions) {
      questions = questions.map((q) => ({
        ...q,
        options: shuffleArray(q.options, rng),
      }));
    }

    return {
      name: section.name,
      marksPerQuestion: section.marksPerQuestion,
      negativeMarks: section.negativeMarks,
      partialMarking: section.partialMarking,
      questions,
    };
  });

  return {
    testId: test._id,
    title: test.title,
    duration: test.duration,
    totalQuestions: test.totalQuestions,
    maxScore: test.totalMarks,
    sections,
    proctoring: attempt.isPractice
      ? { fullscreen: false, tabSwitch: false, webcam: false, blockKeyboard: false, cameraRequired: false }
      : {
          fullscreen: test.settings?.fullscreenEnforced ?? true,
          tabSwitch: test.settings?.tabSwitchDetection ?? true,
          webcam: test.settings?.cameraProctoring ?? false,
          blockKeyboard: test.settings?.blockKeyboard ?? true,
          cameraRequired: test.settings?.cameraRequired ?? false,
          maxViolations: test.settings?.maxViolations ?? 3,
          snapshotInterval: test.settings?.snapshotInterval ?? 60,
        },
    shuffleQuestions: test.shuffleQuestions,
    shuffleOptions: test.shuffleOptions,
    showLeaderboard: test.settings?.showLeaderboardDuringTest ?? false,
    startedAt: attempt.startedAt,
    attemptId: attempt._id,
    isPractice: attempt.isPractice,
  };
}

// PUT /api/attempts/:id/answer — Save answer for a question
export const saveAnswer = async (req, res) => {
  try {
    const { questionId, selected, status, timeTaken } = req.body;

    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    if (attempt.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (attempt.submittedAt) {
      return res.status(403).json({ message: 'Attempt already submitted' });
    }

    // Find and update the response
    const respIdx = attempt.responses.findIndex(
      (r) => r.questionId.toString() === questionId
    );

    if (respIdx === -1) {
      return res.status(404).json({ message: 'Question not found in attempt' });
    }

    if (selected !== undefined) {
      attempt.responses[respIdx].selected = selected;
    }
    if (status) {
      attempt.responses[respIdx].status = status;
    }
    if (timeTaken !== undefined) {
      attempt.responses[respIdx].timeTaken = timeTaken;
    }

    await attempt.save();

    res.json({ message: 'Answer saved' });
  } catch (error) {
    console.error('Save answer error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/attempts/:id/violation — Record proctoring violation
export const recordViolation = async (req, res) => {
  try {
    const { type, details } = req.body;

    const attempt = await Attempt.findById(req.params.id);
    if (!attempt || attempt.userId.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    if (attempt.submittedAt) {
      return res.status(403).json({ message: 'Attempt already submitted' });
    }

    const violationData = {
      type,
      details,
      timestamp: new Date(),
    };

    attempt.violations.push(violationData);
    await attempt.save();

    // Broadcast violation to the test room for live proctoring dashboard
    try {
      const io = getIO();
      io.to(`test:${attempt.testId}`).emit('new-violation', {
        testId: attempt.testId.toString(),
        attemptId: attempt._id.toString(),
        userId: req.user.id,
        violation: violationData
      });
    } catch (e) {
      console.warn('Socket not initialized for violation broadcast');
    }

    res.json({
      message: 'Violation recorded',
      count: attempt.violations.length,
    });
  } catch (error) {
    console.error('Record violation error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/attempts/:id/snapshot — Save a proctoring camera snapshot
export const saveSnapshot = async (req, res) => {
  try {
    const { imageData, faceStatus } = req.body;

    if (!imageData) {
      return res.status(400).json({ message: 'Image data is required' });
    }

    const attempt = await Attempt.findById(req.params.id);
    if (!attempt || attempt.userId.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    if (attempt.submittedAt) {
      return res.status(403).json({ message: 'Attempt already submitted' });
    }

    // Limit snapshots to prevent abuse (max 200 per attempt)
    if (attempt.snapshots.length >= 200) {
      return res.json({ message: 'Snapshot limit reached', count: attempt.snapshots.length });
    }

    attempt.snapshots.push({
      url: imageData, // base64 data URI
      timestamp: new Date(),
      faceStatus: faceStatus || 'unknown',
    });

    await attempt.save();
    res.json({ message: 'Snapshot saved', count: attempt.snapshots.length });
  } catch (error) {
    console.error('Save snapshot error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/attempts/:id/submit — Submit attempt and score
export const submitAttempt = async (req, res) => {
  try {
    const { autoSubmit = false } = req.body || {};

    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    if (attempt.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (attempt.submittedAt) {
      return res.status(403).json({ message: 'Already submitted' });
    }

    const test = await Test.findById(attempt.testId)
      .populate('sections.questions');

    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Server-side scoring
    let totalScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    const sectionScores = test.sections.map((section) => {
      let sectionScore = 0;
      let sectionCorrect = 0;
      let sectionWrong = 0;
      let sectionSkipped = 0;

      section.questions.forEach((question) => {
        const response = attempt.responses.find(
          (r) => r.questionId.toString() === question._id.toString()
        );

        if (!response || response.selected.length === 0) {
          unansweredCount++;
          sectionSkipped++;
          return;
        }

        const result = scoreAnswer(
          question,
          response.selected,
          section.marksPerQuestion || 1,
          section.negativeMarks || 0,
          section.partialMarking || false
        );

        // Store result back into response
        response.isCorrect = result.isCorrect;
        response.marksObtained = result.marks;

        sectionScore += result.marks;

        if (result.isCorrect) {
          correctCount++;
          sectionCorrect++;
        } else {
          wrongCount++;
          sectionWrong++;
        }
      });

      totalScore += sectionScore;

      return {
        sectionName: section.name,
        score: Math.round(sectionScore * 100) / 100,
        correct: sectionCorrect,
        wrong: sectionWrong,
        skipped: sectionSkipped,
        total: section.questions.length,
      };
    });

    // Calculate max score
    const maxScore = test.sections.reduce((sum, s) => {
      return sum + s.questions.length * (s.marksPerQuestion || 1);
    }, 0);

    attempt.submittedAt = new Date();
    attempt.isActive = false;
    attempt.autoSubmitted = autoSubmit;
    attempt.score = Math.round(totalScore * 100) / 100;
    attempt.maxScore = maxScore;
    attempt.sectionScores = sectionScores;

    await attempt.save();

    // Update test attempt count
    if (!attempt.isPractice) {
      await Test.findByIdAndUpdate(attempt.testId, { $inc: { totalAttempts: 1 } });
    }

    // Publish score to Redis for leaderboard
    const redis = getRedis();
    if (redis && !attempt.isPractice) {
      await redis.zadd(`leaderboard:${attempt.testId}`, totalScore, req.user.id);
      await redis.del(`attempt:${attempt._id}`);
    }

    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100 * 100) / 100 : 0;

    res.json({
      message: 'Test submitted successfully',
      result: {
        attemptId: attempt._id,
        score: attempt.score,
        maxScore,
        percentage,
        correct: correctCount,
        wrong: wrongCount,
        unanswered: unansweredCount,
        timeTaken: Math.floor((new Date() - new Date(attempt.startedAt)) / 1000),
        sectionResults: sectionScores,
      },
    });
  } catch (error) {
    console.error('Submit attempt error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// GET /api/attempts/:id/result — Get attempt result
export const getResult = async (req, res) => {
  try {
    const attempt = await Attempt.findById(req.params.id)
      .populate('userId', 'name email avatar')
      .populate('testId', 'title duration settings endTime');

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    // Authorization
    const isOwner = attempt.userId._id.toString() === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Get rank info from Redis or DB
    let rank = attempt.rank || 0;
    let totalParticipants = attempt.totalParticipants || 0;

    const redis = getRedis();
    if (redis) {
      const userRank = await redis.zrevrank(`leaderboard:${attempt.testId._id}`, req.user.id);
      const total = await redis.zcard(`leaderboard:${attempt.testId._id}`);
      if (userRank !== null) {
        rank = userRank + 1;
        totalParticipants = total;
      }
    }

    const percentile = totalParticipants > 0
      ? Math.round(((totalParticipants - rank) / totalParticipants) * 100 * 100) / 100
      : 0;

    res.json({
      attempt: {
        ...attempt.toJSON(),
        rank,
        totalParticipants,
        percentile,
      },
    });
  } catch (error) {
    console.error('Get result error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/attempts/:id/review — Get detailed answer review
export const getReview = async (req, res) => {
  try {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    if (attempt.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (!attempt.submittedAt) {
      return res.status(403).json({ message: 'Attempt not yet submitted' });
    }

    const test = await Test.findById(attempt.testId)
      .populate('sections.questions', 'text type options explanation difficulty marks negativeMarks codeSnippet language subject topic');

    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Check showResultAfter setting — restrict detailed review based on release mode
    const showResultAfter = test.showResultAfter || 'submit';
    const isTestEnded = test.status === 'ended';
    const isPracticeAttempt = attempt.isPractice;

    // Determine if detailed review should be restricted
    let restricted = false;
    let restrictionReason = '';

    if (!isPracticeAttempt && req.user.role !== 'admin') {
      if (showResultAfter === 'manual' && !test.resultsReleased) {
        restricted = true;
        restrictionReason = 'Results will be released by the test creator.';
      } else if (showResultAfter === 'end' && !isTestEnded) {
        restricted = true;
        restrictionReason = 'Detailed results will be available after the test window ends.';
      }
    }

    if (restricted) {
      // Return scores only, no correct answers — detailed review is restricted
      return res.json({
        test: { title: test.title, duration: test.duration },
        testId: attempt.testId,
        restricted: true,
        restrictionReason,
        result: {
          score: attempt.score,
          maxScore: attempt.maxScore,
          percentage: attempt.percentage,
          correct: attempt.sectionScores?.reduce((s, sc) => s + sc.correct, 0) || 0,
          wrong: attempt.sectionScores?.reduce((s, sc) => s + sc.wrong, 0) || 0,
          unanswered: attempt.sectionScores?.reduce((s, sc) => s + sc.skipped, 0) || 0,
          sectionResults: attempt.sectionScores,
        },
      });
    }

    // Get rank info
    let rank = attempt.rank || 0;
    let totalParticipants = attempt.totalParticipants || 0;

    const redis = getRedis();
    if (redis) {
      const userRank = await redis.zrevrank(`leaderboard:${attempt.testId}`, attempt.userId.toString());
      const total = await redis.zcard(`leaderboard:${attempt.testId}`);
      if (userRank !== null) {
        rank = userRank + 1;
        totalParticipants = total;
      }
    }

    // Build review data with correct answers
    const reviewSections = test.sections.map((section) => ({
      name: section.name,
      marksPerQuestion: section.marksPerQuestion,
      negativeMarks: section.negativeMarks,
      questions: section.questions.map((q) => {
        const response = attempt.responses.find(
          (r) => r.questionId.toString() === q._id.toString()
        );
        return {
          ...q.toObject(),
          userSelected: response?.selected || [],
          isCorrect: response?.selected?.length > 0
            ? scoreAnswer(q, response.selected, section.marksPerQuestion || 1, section.negativeMarks || 0, section.partialMarking || false).isCorrect
            : false,
          marksObtained: response?.selected?.length > 0
            ? scoreAnswer(q, response.selected, section.marksPerQuestion || 1, section.negativeMarks || 0, section.partialMarking || false).marks
            : 0,
          timeTaken: response?.timeTaken || 0,
          status: response?.status || 'not-visited',
        };
      }),
    }));

    const percentile = totalParticipants > 0
      ? Math.round(((totalParticipants - rank) / totalParticipants) * 100 * 100) / 100
      : 0;

    res.json({
      test: { title: test.title, duration: test.duration },
      testId: attempt.testId,
      sections: reviewSections,
      result: {
        score: attempt.score,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        correct: attempt.sectionScores?.reduce((s, sc) => s + sc.correct, 0) || 0,
        wrong: attempt.sectionScores?.reduce((s, sc) => s + sc.wrong, 0) || 0,
        unanswered: attempt.sectionScores?.reduce((s, sc) => s + sc.skipped, 0) || 0,
        timeTaken: attempt.submittedAt
          ? Math.floor((new Date(attempt.submittedAt) - new Date(attempt.startedAt)) / 1000)
          : 0,
        sectionResults: attempt.sectionScores,
        rank,
        totalParticipants,
        percentile,
      },
    });
  } catch (error) {
    console.error('Get review error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/attempts/test/:testId/proctoring — Get violations & snapshots for all participants (creator only)
export const getTestProctoring = async (req, res) => {
  try {
    const { testId } = req.params;

    // Verify test ownership
    const test = await Test.findById(testId).select('createdBy title');
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }
    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized — only the test creator can view proctoring data' });
    }

    // Get all attempts with violation and snapshot data
    const attempts = await Attempt.find({
      testId,
      isPractice: false,
    })
      .select('userId violations snapshots startedAt submittedAt isActive score')
      .populate('userId', 'name email avatar')
      .sort({ startedAt: -1 })
      .lean();

    const participants = attempts.map((a) => ({
      attemptId: a._id,
      user: {
        id: a.userId?._id,
        name: a.userId?.name || 'Unknown',
        email: a.userId?.email,
        avatar: a.userId?.avatar,
      },
      violations: a.violations || [],
      violationCount: (a.violations || []).length,
      snapshotCount: (a.snapshots || []).length,
      // Only send last 10 snapshots to keep response size manageable
      recentSnapshots: (a.snapshots || []).slice(-10),
      isActive: a.isActive,
      submittedAt: a.submittedAt,
      score: a.score,
    }));

    res.json({
      testTitle: test.title,
      participants,
      totalViolations: participants.reduce((sum, p) => sum + p.violationCount, 0),
      totalSnapshots: participants.reduce((sum, p) => sum + p.snapshotCount, 0),
    });
  } catch (error) {
    console.error('Get test proctoring error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/attempts/test/:testId/leaderboard — Get leaderboard for a test
export const getLeaderboard = async (req, res) => {
  try {
    const { testId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const redis = getRedis();
    let leaderboard = [];

    if (redis) {
      const ranked = await redis.zrevrange(`leaderboard:${testId}`, 0, limit - 1, 'WITHSCORES');

      const userIds = [];
      for (let i = 0; i < ranked.length; i += 2) {
        userIds.push(ranked[i]);
      }

      // Fetch user details
      const User = (await import('../models/User.js')).default;
      const users = await User.find({ _id: { $in: userIds } }, 'name avatar email');
      const userMap = {};
      users.forEach((u) => { userMap[u._id.toString()] = u; });

      // Fetch submittedAt for each user's best attempt
      const attempts = await Attempt.find({
        testId,
        userId: { $in: userIds },
        isPractice: false,
        submittedAt: { $ne: null },
      }).select('userId submittedAt score').sort({ score: -1 }).lean();

      const submittedMap = {};
      attempts.forEach((a) => {
        const uid = a.userId.toString();
        if (!submittedMap[uid]) submittedMap[uid] = a.submittedAt;
      });

      for (let i = 0; i < ranked.length; i += 2) {
        const userId = ranked[i];
        const user = userMap[userId];
        leaderboard.push({
          rank: Math.floor(i / 2) + 1,
          userId,
          name: user?.name || 'Unknown',
          avatar: user?.avatar || null,
          score: parseFloat(ranked[i + 1]),
          submittedAt: submittedMap[userId] || null,
        });
      }
    } else {
      // Fallback to MongoDB
      const attempts = await Attempt.find({
        testId,
        isPractice: false,
        submittedAt: { $ne: null },
      })
        .sort({ score: -1 })
        .limit(limit)
        .populate('userId', 'name avatar');

      leaderboard = attempts.map((a, i) => ({
        rank: i + 1,
        userId: a.userId._id,
        name: a.userId.name,
        avatar: a.userId.avatar,
        score: a.score,
        submittedAt: a.submittedAt,
      }));
    }

    // Current user's rank
    let myRank = null;
    if (redis) {
      const rank = await redis.zrevrank(`leaderboard:${testId}`, req.user.id);
      const score = await redis.zscore(`leaderboard:${testId}`, req.user.id);
      if (rank !== null) {
        myRank = { rank: rank + 1, score: parseFloat(score) };
      }
    }

    res.json({ leaderboard, myRank });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
