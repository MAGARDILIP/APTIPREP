import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  generateInvite, sendEmailInvite,
  getTestInvites, revokeInvite,
} from '../controllers/invite.js';

const router = Router();

router.use(verifyToken);

router.post('/generate', generateInvite);
router.post('/send-email', sendEmailInvite);
router.get('/test/:testId', getTestInvites);
router.delete('/:id', revokeInvite);

export default router;
