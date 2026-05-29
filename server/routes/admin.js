import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import verifyAdmin from '../middleware/verifyAdmin.js';
import {
  getPlatformStats, getUsers, updateUser,
  getAllTests, getCategoriesWithStats, broadcastNotification,
} from '../controllers/admin.js';

const router = Router();

router.use(verifyToken);
router.use(verifyAdmin);

router.get('/stats', getPlatformStats);
router.get('/users', getUsers);
router.put('/users/:id', updateUser);
router.get('/tests', getAllTests);
router.get('/categories', getCategoriesWithStats);
router.post('/broadcast', broadcastNotification);

export default router;
