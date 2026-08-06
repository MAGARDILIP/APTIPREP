import { Router } from 'express';
import {
  register, login, refreshToken, logout,
  forgotPassword, resetPassword, getMe,
  verifyEmail, resendEmailOtp,
  registerValidation, loginValidation,
} from '../controllers/auth.js';
import verifyToken from '../middleware/verifyToken.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', authLimiter, registerValidation, register);
router.post('/verify-email', authLimiter, verifyEmail);
router.post('/resend-email-otp', authLimiter, resendEmailOtp);
router.post('/login', authLimiter, loginValidation, login);
router.post('/refresh', refreshToken);
router.post('/logout', logout);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.get('/me', verifyToken, getMe);

export default router;

