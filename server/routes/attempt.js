import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  startAttempt, saveAnswer, recordViolation, saveSnapshot,
  submitAttempt, getResult, getReview, getLeaderboard, getTestProctoring,
  getActiveAttempt,
} from '../controllers/attempt.js';

const router = Router();

router.use(verifyToken);

router.post('/start', startAttempt);
router.put('/:id/answer', saveAnswer);
router.put('/:id/violation', recordViolation);
router.put('/:id/snapshot', saveSnapshot);
router.put('/:id/submit', submitAttempt);
router.get('/:id/result', getResult);
router.get('/:id/review', getReview);
router.get('/test/:testId/leaderboard', getLeaderboard);
router.get('/test/:testId/proctoring', getTestProctoring);
router.get('/test/:testId/active', getActiveAttempt);

export default router;
