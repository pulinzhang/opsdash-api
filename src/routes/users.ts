import express, { Response, NextFunction, type Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import {
  successResponse,
  paginatedResponse,
  notFoundResponse,
} from '../utils/response';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { auditMiddleware } from '../middleware/audit';

const router: Router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Create
router.post(
  '/',
  requirePermission('users:create'),
  auditMiddleware('create', 'User'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // Hash password if provided
      if (req.body.password) {
        req.body.password = await bcrypt.hash(req.body.password, 10);
      }
      const user = await User.create(req.body);
      const userObj = user.toObject();
      const {
        password: _password,
        refreshToken: _refreshToken,
        ...safeUserObj
      } = userObj;
      return successResponse(
        res,
        safeUserObj,
        'User created successfully',
        201
      );
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('users:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const skip = (page - 1) * limit;

      const [users, total] = await Promise.all([
        User.find()
          .select('-password -refreshToken')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        User.countDocuments(),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        users,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Users retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('users:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await User.findById(req.params.id).select(
        '-password -refreshToken'
      );
      if (!user) {
        return notFoundResponse(res, 'User not found');
      }
      return successResponse(res, user, 'User retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('users:update'),
  auditMiddleware('update', 'User'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // Hash password if provided
      if (req.body.password) {
        req.body.password = await bcrypt.hash(req.body.password, 10);
      }
      // 从请求体中排除 updatedBy 和 updatedAt，强制使用中间件中的用户ID
      const {
        updatedBy: _updatedBy,
        updatedAt: _updatedAt,
        ...updateData
      } = req.body;
      const user = await User.findByIdAndUpdate(
        req.params.id,
        {
          ...updateData,
          updatedBy: req.user!.userId, // 强制使用中间件中的用户ID
        },
        {
          new: true,
          runValidators: true,
        }
      )
        .select('-password -refreshToken')
        .populate('updatedBy', 'name email');
      if (!user) {
        return notFoundResponse(res, 'User not found');
      }
      return successResponse(res, user, 'User updated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('users:delete'),
  auditMiddleware('delete', 'User'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await User.findByIdAndDelete(req.params.id);
      if (!user) {
        return notFoundResponse(res, 'User not found');
      }
      return successResponse(res, null, 'User deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
