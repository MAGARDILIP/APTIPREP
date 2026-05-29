import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  getNotifications, getUnreadNotifications,
  markNotificationsRead, markAllNotificationsRead,
  deleteNotification,
} from '../controllers/notification.js';

const router = Router();

router.use(verifyToken);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadNotifications);
router.put('/read', markNotificationsRead);
router.put('/read-all', markAllNotificationsRead);
router.delete('/:id', deleteNotification);

export default router;
