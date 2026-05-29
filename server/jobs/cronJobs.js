/**
 * Cron Jobs — Automated test lifecycle management.
 * Runs every 30 seconds to handle:
 * 1. Auto-publish scheduled tests
 * 2. Auto-submit expired attempts
 * 3. Mark ended tests
 * 4. Calculate final ranks
 */
import cron from 'node-cron';
import Test from '../models/Test.js';
import Attempt from '../models/Attempt.js';
import { getRedis, isRedisAvailable } from '../config/redis.js';
import { scoreQuestion } from '../utils/scoreEngine.js';

let io = null;

/**
 * Set Socket.io instance for emitting events
 */
export const setCronIO = (ioInstance) => {
  io = ioInstance;
};

/**
 * Auto-publish tests that have reached their scheduled start time
 */
const autoPublishTests = async () => {
  try {
    const now = new Date();
    const tests = await Test.find({
      status: 'scheduled',
      startTime: { $lte: now },
    });

    for (const test of tests) {
      test.status = 'live';
      await test.save();
      console.log(`📢 Auto-published test: ${test.title} (${test._id})`);

      // Notify via socket
      if (io) {
        io.emit('test-status-changed', {
          testId: test._id,
          status: 'live',
          title: test.title,
        });
      }
    }

    if (tests.length > 0) {
      console.log(`✅ Auto-published ${tests.length} test(s)`);
    }
  } catch (error) {
    console.error('❌ Auto-publish error:', error.message);
  }
};

/**
 * Auto-end tests that have passed their end time
 */
const autoEndTests = async () => {
  try {
    const now = new Date();
    const tests = await Test.find({
      status: 'live',
      endTime: { $lte: now },
    });

    for (const test of tests) {
      test.status = 'ended';
      await test.save();
      console.log(`🏁 Auto-ended test: ${test.title} (${test._id})`);

      // Auto-submit all active attempts
      const activeAttempts = await Attempt.find({
        testId: test._id,
        isActive: true,
        submittedAt: null,
        isPractice: false,
      }).populate('testId');

      const fullTest = await Test.findById(test._id).populate('sections.questions');

      for (const attempt of activeAttempts) {
        await autoSubmitAttempt(attempt, fullTest);
      }

      if (activeAttempts.length > 0) {
        console.log(`  ↳ Auto-submitted ${activeAttempts.length} active attempt(s)`);
      }

      // Calculate final ranks
      await calculateFinalRanks(test._id);

      // Emit result-unlocked event
      if (io) {
        io.to(`test:${test._id}`).emit('result-unlocked', {
          testId: test._id,
          title: test.title,
        });

        io.emit('test-status-changed', {
          testId: test._id,
          status: 'ended',
          title: test.title,
        });
      }
    }

    if (tests.length > 0) {
      console.log(`✅ Auto-ended ${tests.length} test(s)`);
    }
  } catch (error) {
    console.error('❌ Auto-end error:', error.message);
  }
};

/**
 * Auto-submit a single attempt with server-side scoring
 */
const autoSubmitAttempt = async (attempt, test) => {
  try {
    if (!test) return;

    let totalScore = 0;
    const sectionScores = [];

    test.sections.forEach((section) => {
      let sectionScore = 0;
      let correct = 0;
      let wrong = 0;
      let skipped = 0;

      section.questions.forEach((question) => {
        const response = attempt.responses.find(
          (r) => r.questionId.toString() === question._id.toString()
        );

        if (!response || response.selected.length === 0) {
          skipped++;
          return;
        }

        const questionWithMarks = {
          ...(question.toObject ? question.toObject() : question),
          marks: section.marksPerQuestion || 1,
          negativeMarks: section.negativeMarks || 0,
        };

        const points = scoreQuestion(questionWithMarks, { selected: response.selected }, section.partialMarking || false);

        sectionScore += points;
        if (points > 0) correct++;
        else if (points < 0) wrong++;
        else skipped++;
      });

      totalScore += sectionScore;
      sectionScores.push({
        sectionName: section.name,
        score: Math.round(sectionScore * 100) / 100,
        correct,
        wrong,
        skipped,
        total: section.questions.length,
      });
    });

    const maxScore = test.sections.reduce((sum, s) => {
      return sum + s.questions.length * (s.marksPerQuestion || 1);
    }, 0);

    attempt.submittedAt = new Date();
    attempt.isActive = false;
    attempt.autoSubmitted = true;
    attempt.score = Math.round(totalScore * 100) / 100;
    attempt.maxScore = maxScore;
    attempt.sectionScores = sectionScores;

    await attempt.save();

    // Update leaderboard
    const redis = getRedis();
    if (redis) {
      await redis.zadd(`leaderboard:${attempt.testId}`, totalScore, attempt.userId.toString());
      await redis.del(`attempt:${attempt._id}`);
    }

    // Notify user via socket
    if (io) {
      const socketId = redis ? await redis.get(`socket:${attempt.userId}`) : null;
      if (socketId) {
        io.to(socketId).emit('attempt-auto-submitted', {
          attemptId: attempt._id,
          testId: attempt.testId,
          score: attempt.score,
          maxScore,
        });
      }
    }
  } catch (error) {
    console.error(`  ↳ Auto-submit failed for attempt ${attempt._id}:`, error.message);
  }
};

/**
 * Calculate final ranks for all submitted attempts of a test
 */
const calculateFinalRanks = async (testId) => {
  try {
    const attempts = await Attempt.find({
      testId,
      isPractice: false,
      submittedAt: { $ne: null },
    }).sort({ score: -1, submittedAt: 1 }); // Higher score first, earlier submit as tiebreaker

    const totalParticipants = attempts.length;

    for (let i = 0; i < attempts.length; i++) {
      attempts[i].rank = i + 1;
      attempts[i].totalParticipants = totalParticipants;
      attempts[i].percentile = totalParticipants > 0
        ? Math.round(((totalParticipants - (i + 1)) / totalParticipants) * 100 * 100) / 100
        : 0;
      await attempts[i].save();
    }

    console.log(`  ↳ Calculated ranks for ${totalParticipants} participant(s)`);
  } catch (error) {
    console.error(`  ↳ Rank calculation failed for test ${testId}:`, error.message);
  }
};

/**
 * Auto-submit attempts that have exceeded the test duration
 * (for tests without a fixed end time, or individual duration limits)
 */
const autoSubmitExpiredAttempts = async () => {
  try {
    const now = new Date();

    // Find active attempts where startedAt + duration has passed
    const activeAttempts = await Attempt.find({
      isActive: true,
      submittedAt: null,
      isPractice: false,
    }).populate({
      path: 'testId',
      select: 'duration sections',
      populate: { path: 'sections.questions' },
    });

    let submitted = 0;
    for (const attempt of activeAttempts) {
      if (!attempt.testId) continue;

      const durationMs = (attempt.testId.duration || 60) * 60 * 1000;
      const deadline = new Date(attempt.startedAt.getTime() + durationMs + 60000); // +1min grace

      if (now > deadline) {
        await autoSubmitAttempt(attempt, attempt.testId);
        submitted++;
      }
    }

    if (submitted > 0) {
      console.log(`✅ Auto-submitted ${submitted} expired attempt(s)`);
    }
  } catch (error) {
    console.error('❌ Auto-submit expired error:', error.message);
  }
};

/**
 * Initialize all cron jobs
 */
export const initCronJobs = (ioInstance) => {
  setCronIO(ioInstance);

  // Run every 30 seconds
  cron.schedule('*/30 * * * * *', async () => {
    await autoPublishTests();
    await autoEndTests();
    await autoSubmitExpiredAttempts();
  });

  console.log('⏰ Cron jobs initialized (running every 30s)');
};

export default { initCronJobs, setCronIO };
