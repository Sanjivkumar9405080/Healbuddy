const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const emailService = require('../services/emailService');

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account with that email exists, a password reset link has been sent.';

/**
 * Helper function to generate signed JWT token
 */
const generateToken = (id, tokenVersion = 0) => {
  return jwt.sign({ id, tv: tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
};

const isValidTimeZone = (tz) => {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
};

/**
 * Validate reset password strength (at least 8 characters with letters and numbers).
 */
const isStrongResetPassword = (password) => {
  if (typeof password !== 'string') return false;
  return password.length >= 8 && /(?=.*[A-Za-z])(?=.*\d)/.test(password);
};

/**
 * Helper function to validate email format
 */
const isValidEmail = (email) => {
  const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
  return emailRegex.test(email);
};

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = async (req, res, next) => {
  try {
    const { fullName, email, password, phone, preferredLanguage } = req.body;

    // Validate required fields
    if (!fullName || !email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide full name, email, and password'
      });
    }

    // Validate email format
    if (!isValidEmail(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid email address'
      });
    }

    // Validate password length
    if (password.length < 6) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 6 characters long'
      });
    }

    // Check if email already exists
    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'User already exists with this email address'
      });
    }

    // Create user (password hashing is handled by User model pre-save hook)
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      phone: phone ? phone.trim() : '',
      preferredLanguage: preferredLanguage || 'English'
    });

    // Generate JWT token
    const token = generateToken(user._id, user.tokenVersion ?? 0);

    return res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      token,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        preferredLanguage: user.preferredLanguage,
        timezone: user.timezone || 'UTC',
        emailNotificationConsent: Boolean(user.emailNotificationConsent),
        recoveryCheckInsEnabled: user.recoveryCheckInsEnabled !== false,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password'
      });
    }

    // Find user by email
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    // Compare entered password with hashed password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    // Generate JWT token
    const token = generateToken(user._id, user.tokenVersion ?? 0);

    return res.status(200).json({
      status: 'success',
      message: 'Login successful',
      token,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        preferredLanguage: user.preferredLanguage,
        timezone: user.timezone || 'UTC',
        emailNotificationConsent: Boolean(user.emailNotificationConsent),
        recoveryCheckInsEnabled: user.recoveryCheckInsEnabled !== false,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get current logged in user profile
 * @route   GET /api/auth/me
 * @access  Private (Protected by authMiddleware)
 */
const getMe = async (req, res, next) => {
  try {
    // req.user is attached by the protect middleware and excludes the password
    return res.status(200).json({
      status: 'success',
      user: req.user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Request password reset link
 * @route   POST /api/auth/forgot-password
 * @access  Public (Rate-limited)
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string' || !isValidEmail(email.trim())) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid email address'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(200).json({
        status: 'success',
        message: GENERIC_FORGOT_PASSWORD_MESSAGE
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    try {
      const resetUrl = emailService.buildPasswordResetUrl(rawToken);
      if (!emailService.isEmailConfigured()) {
        // Never leave unsendable reset tokens active or reveal email existence
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;
        await user.save();
        console.warn('Password reset email skipped: SMTP configuration is missing.');
      } else {
        await emailService.sendPasswordResetEmail({
          to: user.email,
          fullName: user.fullName,
          resetUrl
        });
      }
    } catch (emailErr) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save().catch(() => {});
      console.error('Password reset email delivery failed:', emailErr.message);
    }

    return res.status(200).json({
      status: 'success',
      message: GENERIC_FORGOT_PASSWORD_MESSAGE
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reset password using single-use token
 * @route   POST /api/auth/reset-password
 * @access  Public (Rate-limited)
 */
const resetPassword = async (req, res, next) => {
  try {
    const { token, password, newPassword } = req.body;
    const candidatePassword = typeof newPassword === 'string' ? newPassword : password;

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid password reset token. Please request a new reset link.'
      });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token.trim())
      .digest('hex');

    const user = await User.findOne({ resetPasswordToken: hashedToken }).select(
      '+resetPasswordToken +resetPasswordExpires'
    );

    if (!user) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid password reset token. It may have already been used or replaced.'
      });
    }

    if (!user.resetPasswordExpires || user.resetPasswordExpires.getTime() <= Date.now()) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();

      return res.status(400).json({
        status: 'error',
        code: 'EXPIRED_RESET_TOKEN',
        message: 'This password reset link has expired. Please request a new one.'
      });
    }

    if (!isStrongResetPassword(candidatePassword)) {
      return res.status(400).json({
        status: 'error',
        code: 'WEAK_PASSWORD',
        message:
          'Password must be at least 8 characters long and include both letters and numbers.'
      });
    }

    // Atomically consume the reset token to prevent concurrent single-use replay
    const claimed = await User.findOneAndUpdate(
      {
        _id: user._id,
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() }
      },
      {
        $set: {
          resetPasswordToken: null,
          resetPasswordExpires: null
        }
      }
    );

    if (!claimed) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_RESET_TOKEN',
        message: 'This password reset token has already been used or expired.'
      });
    }

    // Hash via existing User pre-save bcrypt hook and invalidate prior JWT sessions
    user.password = candidatePassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Your password has been reset successfully. Please sign in with your new password.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update authenticated user timezone & email notification consent preferences
 * @route   PATCH /api/auth/preferences
 * @access  Private
 */
const updatePreferences = async (req, res, next) => {
  try {
    const { timezone, emailNotificationConsent, recoveryCheckInsEnabled } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    if (timezone !== undefined) {
      if (!isValidTimeZone(timezone)) {
        return res.status(400).json({
          status: 'error',
          message: 'Please provide a valid IANA timezone (e.g., Asia/Kolkata, America/New_York, UTC).'
        });
      }
      user.timezone = timezone.trim();
    }

    if (typeof emailNotificationConsent === 'boolean') {
      user.emailNotificationConsent = emailNotificationConsent;
      user.emailNotificationConsentAt = emailNotificationConsent ? new Date() : null;
    }

    if (typeof recoveryCheckInsEnabled === 'boolean') {
      user.recoveryCheckInsEnabled = recoveryCheckInsEnabled;
    }

    await user.save();

    return res.status(200).json({
      status: 'success',
      user
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  updatePreferences,
  forgotPassword,
  resetPassword
};
