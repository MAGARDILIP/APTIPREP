import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import { enforceEditConstraints, enforceDeleteConstraints } from '../middleware/testConstraints.js';
import {
  getTests, getTest, createTest, updateTest,
  publishTest, deleteTest, duplicateTest, joinByCode,
  rescheduleTest, runAgainTest, emergencyEndTest, registerForTest,
  releaseResults,
} from '../controllers/test.js';

const router = Router();

router.use(verifyToken);

// CRUD (with constraint middleware on edit/delete)
router.get('/', getTests);
router.get('/:id', getTest);
router.post('/', createTest);
router.put('/:id', enforceEditConstraints, updateTest);
router.delete('/:id', enforceDeleteConstraints, deleteTest);

// Actions
router.put('/:id/publish', publishTest);
router.post('/:id/duplicate', duplicateTest);
router.put('/:id/reschedule', rescheduleTest);
router.post('/:id/run-again', runAgainTest);
router.put('/:id/emergency-end', emergencyEndTest);
router.post('/:id/register', registerForTest);
router.put('/:id/release-results', releaseResults);

// Join by code
router.get('/join/:code', joinByCode);

export default router;
