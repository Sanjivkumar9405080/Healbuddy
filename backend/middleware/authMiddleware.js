const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Authentication Middleware
 * Protects private routes by verifying JWT from Authorization header
 */
const protect = async (req, res, next) => {
  let token;

  // Check if token exists in Authorization header with Bearer scheme
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Extract token from header (format: "Bearer <token>")
      token = req.headers.authorization.split(' ')[1];

      // Verify token signature and expiration
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find user by id from decoded token payload, exclude password and reset tokens
      const user = await User.findById(decoded.id).select('-password -resetPasswordToken -resetPasswordExpires');

      if (!user) {
        return res.status(401).json({
          status: 'error',
          message: 'User belonging to this token no longer exists'
        });
      }

      // Reject tokens issued before the latest password reset / session invalidation
      const currentTokenVersion = user.tokenVersion ?? 0;
      const tokenVersionInJwt = decoded.tv ?? 0;
      if (tokenVersionInJwt !== currentTokenVersion) {
        return res.status(401).json({
          status: 'error',
          message: 'Session is no longer valid after password update. Please log in again.'
        });
      }

      // Attach user object to request
      req.user = user;
      return next();
    } catch (error) {
      return res.status(401).json({
        status: 'error',
        message: 'Not authorized, invalid or expired token'
      });
    }
  }

  // Handle case where token is missing
  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Not authorized, no token provided'
    });
  }
};

module.exports = { protect };
