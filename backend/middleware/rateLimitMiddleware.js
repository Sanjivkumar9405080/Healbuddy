const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

/**
 * Build an authenticated user-aware rate limiter.
 * Falls back safely to normalized IP when req.user is unavailable.
 */
const createUserAwareLimiter = ({
  windowMs,
  limit,
  message
}) => {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => {
      if (req.user && req.user._id) {
        return `user:${String(req.user._id)}`;
      }
      return ipKeyGenerator(req.ip || '127.0.0.1');
    },
    handler: (req, res) => {
      return res.status(429).json({
        status: 'error',
        code: 'RATE_LIMITED',
        message
      });
    }
  });
};

// AI Health Assistant chat endpoint limiter (20 messages / 15 mins per user)
const assistantChatLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message:
    'Too many AI Health Assistant requests. Please wait a few minutes before sending more questions.'
});

// Drug interaction check endpoint limiter (20 checks / 15 mins per user)
const drugCheckLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message:
    'Too many drug interaction check requests. Please wait a few minutes before trying again.'
});

// Drug autocomplete search limiter (60 searches / 5 mins per user)
const drugSearchLimiter = createUserAwareLimiter({
  windowMs: 5 * 60 * 1000,
  limit: 60,
  message:
    'Too many medicine search requests. Please wait briefly before searching again.'
});

// Password recovery request limiter (5 requests / 15 mins per IP)
const forgotPasswordLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message:
    'Too many password reset requests. Please wait 15 minutes before trying again.'
});

// Password reset submission limiter (10 requests / 15 mins per IP)
const resetPasswordLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message:
    'Too many password reset attempts. Please wait 15 minutes before trying again.'
});

// Historical Health Intelligence analysis limiter (30 requests / 15 mins per user)
const historicalAnalysisLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message:
    'Too many historical analysis requests. Please wait a few minutes before running another check.'
});

// Doctor PDF export limiter (20 exports / 15 mins per user)
const doctorPdfLimiter = createUserAwareLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message:
    'Too many PDF export requests. Please wait briefly before generating another report.'
});

module.exports = {
  createUserAwareLimiter,
  assistantChatLimiter,
  drugCheckLimiter,
  drugSearchLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  historicalAnalysisLimiter,
  doctorPdfLimiter
};
