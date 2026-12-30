import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { User } from '../models/User.js';

// Disabled accounts, and tokens issued before a password reset, are rejected.
export const isSessionRevoked = (user, decoded) =>
  user.isActive === false ||
  Boolean(user.passwordChangedAt && decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000));

export const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies.accessToken;

  if (!token) {
    throw new ApiError(401, 'Not authorized, no token');
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    req.user = await User.findById(decoded.userId).select('-passwordHash');
    if (!req.user) {
      throw new ApiError(401, 'Not authorized, user not found');
    }
    if (isSessionRevoked(req.user, decoded)) {
      throw new ApiError(401, 'Not authorized, session is no longer valid');
    }
    next();
  } catch (error) {
    throw new ApiError(401, 'Not authorized, token failed');
  }
});

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'User role is not authorized to access this route'));
    }
    next();
  };
};
