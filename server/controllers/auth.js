import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import { redis, isRedisAvailable } from '../config/redis.js';
import { sendPasswordResetEmail, sendEmailVerificationOtp } from '../services/emailService.js';

// In-memory OTP fallback when Redis is unavailable (never skip OTP verification)
const otpMemoryStore = new Map();

const setOtp = async (key, otp, ttlSeconds = 600) => {
  if (isRedisAvailable()) {
    await redis.set(key, otp, 'EX', ttlSeconds);
    return;
  }
  otpMemoryStore.set(key, {
    otp,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
};

const verifyAndConsumeOtp = async (key, otp) => {
  const normalizedOtp = String(otp || '').trim();
  if (!normalizedOtp) return false;

  if (isRedisAvailable()) {
    const storedOtp = await redis.get(key);
    if (!storedOtp || storedOtp !== normalizedOtp) {
      return false;
    }
    await redis.del(key);
    return true;
  }

  const record = otpMemoryStore.get(key);
  if (!record || Date.now() > record.expiresAt) {
    otpMemoryStore.delete(key);
    return false;
  }
  if (record.otp !== normalizedOtp) {
    return false;
  }
  otpMemoryStore.delete(key);
  return true;
};

// Generate tokens
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
};

// Validation rules
export const registerValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and a number'),
  body('college').optional().trim().isLength({ max: 200 }),
];

export const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password is required'),
];

// Register — creates user + sends OTP (does NOT issue tokens)
export const register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, college } = req.body;

    // Check existing user
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      // If they registered but never verified, let them resend OTP
      if (!existingUser.isEmailVerified) {
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await setOtp(`emailotp:${email}`, otp, 600);
        const emailResult = await sendEmailVerificationOtp(email, existingUser.name, otp);
        console.log(`📧 Email verification OTP for ${email}: ${otp}`);
        return res.json({
          message: emailResult
            ? 'OTP sent to your email. Please verify to continue.'
            : 'Failed to deliver OTP email. Please check SMTP configuration or try resending.',
          email,
          emailSent: Boolean(emailResult),
        });
      }
      return res.status(409).json({ message: 'Email already registered' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user (isEmailVerified defaults to false)
    const user = await User.create({
      name,
      email,
      passwordHash,
      college: college || '',
    });

    // Generate 6-digit OTP and store in Redis or in-memory fallback (10 min TTL)
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await setOtp(`emailotp:${email}`, otp, 600);

    // Send OTP via email and report accurate delivery status
    const emailResult = await sendEmailVerificationOtp(email, name, otp);
    console.log(`📧 Email verification OTP for ${email}: ${otp}`);

    res.json({
      message: emailResult
        ? 'OTP sent to your email. Please verify to continue.'
        : 'Account created, but OTP email failed to send. Check SMTP configuration.',
      email,
      emailSent: Boolean(emailResult),
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// Verify email OTP — completes registration by issuing tokens
export const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Always verify OTP (Redis or in-memory fallback)
    const isOtpValid = await verifyAndConsumeOtp(`emailotp:${normalizedEmail}`, otp);
    if (!isOtpValid) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    // Find user and mark as verified
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ message: 'Invalid request' });
    }

    user.isEmailVerified = true;

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save refresh token
    user.refreshToken = refreshToken;
    await user.save();

    // Cache session in Redis
    if (isRedisAvailable()) {
      await redis.set(`session:${user._id}`, 'active', 'EX', 7 * 24 * 60 * 60);
    }

    // Set refresh token as httpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      message: 'Email verified successfully',
      accessToken,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ message: 'Server error during verification' });
  }
};

// Resend email verification OTP
export const resendEmailOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified' });
    }

    // Generate new OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await setOtp(`emailotp:${normalizedEmail}`, otp, 600);

    const emailResult = await sendEmailVerificationOtp(normalizedEmail, user.name, otp);
    console.log(`📧 Email verification OTP resent for ${normalizedEmail}: ${otp}`);

    if (!emailResult) {
      return res.status(502).json({ message: 'Failed to send OTP email. Check SMTP configuration.' });
    }

    res.json({ message: 'OTP resent to your email' });
  } catch (error) {
    console.error('Resend email OTP error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Login
export const login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user (include passwordHash for comparison)
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated. Contact admin.' });
    }

    // Block login for unverified emails — send a fresh OTP so they can verify
    if (!user.isEmailVerified) {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      await setOtp(`emailotp:${email}`, otp, 600);
      await sendEmailVerificationOtp(email, user.name, otp);
      console.log(`📧 Email verification OTP (login attempt) for ${email}: ${otp}`);
      return res.status(403).json({
        message: 'Please verify your email first. A new OTP has been sent.',
        needsVerification: true,
        email,
      });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save refresh token
    user.refreshToken = refreshToken;

    // Update streak
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastActive = user.stats.lastActiveDate ? new Date(user.stats.lastActiveDate) : null;
    if (lastActive) {
      lastActive.setHours(0, 0, 0, 0);
      const diffDays = Math.floor((today - lastActive) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        user.stats.streak += 1;
        user.stats.longestStreak = Math.max(user.stats.longestStreak, user.stats.streak);
      } else if (diffDays > 1) {
        user.stats.streak = 1;
      }
    } else {
      user.stats.streak = 1;
    }
    user.stats.lastActiveDate = new Date();

    await user.save();

    // Cache session
    if (isRedisAvailable()) {
      await redis.set(`session:${user._id}`, 'active', 'EX', 7 * 24 * 60 * 60);
      await redis.hmset(`user:${user._id}:streak`, {
        currentStreak: user.stats.streak.toString(),
        lastActiveDate: user.stats.lastActiveDate.toISOString(),
        longestStreak: user.stats.longestStreak.toString()
      });
    }

    // Set cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      message: 'Login successful',
      accessToken,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// Refresh Token
export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) {
      return res.status(401).json({ message: 'No refresh token' });
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    // Find user with matching refresh token
    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== token) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    // Generate new access token (short-lived, always fresh)
    const accessToken = generateAccessToken(user);

    // Only rotate refresh token if it's more than 1 day old
    // This prevents the race condition where rapid refreshes (fast F5)
    // send the old cookie before the new one is set → mismatch → logout
    const tokenAge = Date.now() - (decoded.iat * 1000);
    const ONE_DAY = 24 * 60 * 60 * 1000;

    if (tokenAge > ONE_DAY) {
      // Token is old enough — rotate it for security
      const newRefreshToken = generateRefreshToken(user);
      user.refreshToken = newRefreshToken;
      await user.save();

      res.cookie('refreshToken', newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }
    // If token is fresh (<1 day), keep the same refresh token — no rotation, no race condition

    res.json({ accessToken, user: user.toJSON() });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Logout
export const logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;

    if (token) {
      // Find user and clear refresh token
      const decoded = jwt.decode(token);
      if (decoded?.id) {
        await User.findByIdAndUpdate(decoded.id, { refreshToken: null });
        if (isRedisAvailable()) {
          await redis.del(`session:${decoded.id}`);
        }
      }
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Forgot Password
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Tell the user if the email is not registered
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email address' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact admin.' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in Redis or in-memory fallback (10 min TTL)
    await setOtp(`otp:${normalizedEmail}`, otp, 600);

    // Send OTP via email
    const emailResult = await sendPasswordResetEmail(user.email, user.name, otp);
    console.log(`🔑 Password reset OTP for ${normalizedEmail}: ${otp}`);

    if (!emailResult) {
      return res.status(502).json({ message: 'Failed to send reset OTP email. Check SMTP configuration.' });
    }

    res.json({ message: 'A 6-digit OTP has been sent to your email' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reset Password
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, OTP, and new password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Always verify OTP (Redis or in-memory fallback)
    const isOtpValid = await verifyAndConsumeOtp(`otp:${normalizedEmail}`, otp);
    if (!isOtpValid) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    // Update password
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ message: 'Invalid request' });
    }

    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.refreshToken = null; // Invalidate all sessions
    await user.save();

    if (isRedisAvailable()) {
      await redis.del(`session:${user._id}`);
    }

    res.json({ message: 'Password reset successfully. Please login again.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get current user profile
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ user: user.toJSON() });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
