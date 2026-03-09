import express, { Request, Response, type Router } from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import User from '../models/User';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';
import { successResponse, errorResponse } from '../utils/response';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import AuditLog from '../models/AuditLog';

const router: Router = express.Router();

// Register
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('role')
      .optional()
      .isIn(['admin', 'manager', 'operator', 'viewer'])
      .withMessage('Invalid role'),
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        errorResponse(res, 'Validation failed', 400, errors.array());
        return;
      }

      const { name, email, password, role } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        errorResponse(res, 'User already exists', 400);
        return;
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const user = await User.create({
        name,
        email,
        password: hashedPassword,
        role: role || 'operator',
      });

      // Generate tokens
      const tokenPayload = {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      };

      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Save refresh token
      user.refreshToken = refreshToken;
      await user.save();

      // Audit log
      await AuditLog.create({
        action: 'create',
        resource: 'User',
        resourceId: user._id,
        userId: user._id,
        ipAddress:
          req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      });

      successResponse(
        res,
        {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
          accessToken,
          refreshToken,
        },
        'User registered successfully'
      );
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Registration failed', 500);
    }
  }
);

// Login
router.post(
  '/login',
  [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        errorResponse(res, 'Validation failed', 400, errors.array());
        return;
      }

      const { email, password } = req.body;

      // Find user
      const user = await User.findOne({ email });
      if (!user) {
        errorResponse(res, 'Invalid credentials', 401);
        return;
      }

      // Check if user is active
      if (!user.isActive) {
        errorResponse(res, 'Account is inactive', 403);
        return;
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        errorResponse(res, 'Invalid credentials', 401);
        return;
      }

      // Update last login
      user.lastLogin = new Date();
      await user.save();

      // Generate tokens
      const tokenPayload = {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      };

      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Save refresh token
      user.refreshToken = refreshToken;
      await user.save();

      // Audit log
      await AuditLog.create({
        action: 'login',
        resource: 'User',
        resourceId: user._id,
        userId: user._id,
        ipAddress:
          req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      });

      successResponse(
        res,
        {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
          accessToken,
          refreshToken,
        },
        'Login successful'
      );
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Login failed', 500);
    }
  }
);

// Refresh token
router.post(
  '/refresh',
  [body('refreshToken').notEmpty().withMessage('Refresh token is required')],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        errorResponse(res, 'Validation failed', 400, errors.array());
        return;
      }

      const { refreshToken } = req.body;

      // Verify refresh token
      const decoded = verifyRefreshToken(refreshToken);

      // Find user and verify refresh token matches
      const user = await User.findById(decoded.userId);
      if (!user || user.refreshToken !== refreshToken || !user.isActive) {
        errorResponse(res, 'Invalid refresh token', 401);
        return;
      }

      // Generate new tokens
      const tokenPayload = {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      };

      const newAccessToken = generateAccessToken(tokenPayload);
      const newRefreshToken = generateRefreshToken(tokenPayload);

      // Update refresh token
      user.refreshToken = newRefreshToken;
      await user.save();

      successResponse(
        res,
        {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
        'Token refreshed successfully'
      );
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Token refresh failed', 401);
    }
  }
);

// Logout
router.post(
  '/logout',
  authMiddleware,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (req.user) {
        const user = await User.findById(req.user.userId);
        if (user) {
          user.refreshToken = undefined;
          await user.save();

          // Audit log
          await AuditLog.create({
            action: 'logout',
            resource: 'User',
            resourceId: user._id,
            userId: user._id,
            ipAddress: (() => {
              const forwardedFor = req.headers['x-forwarded-for'];
              const forwardedForIp = Array.isArray(forwardedFor)
                ? forwardedFor[0]
                : forwardedFor;
              return (
                forwardedForIp || req.ip || req.socket?.remoteAddress || ''
              );
            })(),
            userAgent: req.headers['user-agent'] || '',
          });
        }
      }

      successResponse(res, null, 'Logout successful');
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Logout failed', 500);
    }
  }
);

// Get current user
router.get(
  '/me',
  authMiddleware,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.user?.userId).select(
        '-password -refreshToken'
      );
      if (!user) {
        errorResponse(res, 'User not found', 404);
        return;
      }

      successResponse(res, { user }, 'User retrieved successfully');
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Failed to retrieve user', 500);
    }
  }
);

export default router;
