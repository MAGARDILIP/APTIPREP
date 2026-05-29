import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  getQuestions, getQuestion, createQuestion, updateQuestion, deleteQuestion,
  importQuestions, getCSVTemplate, flagQuestion,
  uploadFile, questionValidation, getGroups,
} from '../controllers/question.js';

const router = Router();

router.use(verifyToken); // All question routes require auth

// CSV template (no auth needed but keeping it authenticated)
router.get('/template/csv', getCSVTemplate);

// CRUD
router.get('/', getQuestions);
router.get('/groups', getGroups);
router.get('/:id', getQuestion);
router.post('/', questionValidation, createQuestion);
router.put('/:id', updateQuestion);
router.delete('/:id', deleteQuestion);

// Bulk import
router.post('/import', uploadFile, importQuestions);

// Flag
router.post('/:id/flag', flagQuestion);

export default router;
