import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import {
  getProfile, updateProfile, getDashboard,
  getBookmarks, addBookmark, removeBookmark,
  changePassword,
} from '../controllers/user.js';

const router = Router();

router.use(verifyToken); // All user routes require auth

router.get('/me', getProfile);
router.put('/me', updateProfile);
router.get('/me/dashboard', getDashboard);
router.get('/me/bookmarks', getBookmarks);
router.post('/me/bookmarks/:questionId', addBookmark);
router.delete('/me/bookmarks/:questionId', removeBookmark);
router.put('/me/change-password', changePassword);

export default router;
