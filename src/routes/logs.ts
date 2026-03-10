import express, { Response, NextFunction, type Router } from 'express';
import Log from '../models/Log';
import {
  successResponse,
  paginatedResponse,
  notFoundResponse,
  errorResponse,
} from '../utils/response';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  requirePermission,
  canAccessResource,
} from '../middleware/permissions';
import { auditMiddleware } from '../middleware/audit';

const router: Router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Create
router.post(
  '/',
  requirePermission('logs:create'),
  auditMiddleware('create', 'Log'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // 从请求体中排除 createdBy，强制使用中间件中的用户ID
      const { createdBy: _createdBy, ...logData } = req.body;
      const log = await Log.create({
        ...logData,
        createdBy: req.user!.userId, // 强制使用中间件中的用户ID
      });
      successResponse(res, log, 'Log created successfully', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('logs:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const skip = (page - 1) * limit;

      const userRole = req.user?.role;
      const userId = req.user?.userId;
      const queryFilter =
        userRole === 'admin' || userRole === 'manager'
          ? {}
          : { createdBy: userId };

      const [logs, total] = await Promise.all([
        Log.find(queryFilter)
          .populate('shift')
          .populate('createdBy')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Log.countDocuments(queryFilter),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        logs,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Logs retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('logs:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await Log.findById(req.params.id)
        .populate('shift')
        .populate('createdBy');
      if (!log) {
        return notFoundResponse(res, 'Log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      return successResponse(res, log, 'Log retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('logs:update'),
  auditMiddleware('update', 'Log'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await Log.findById(req.params.id);
      if (!log) {
        return notFoundResponse(res, 'Log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      // 从请求体中排除 updatedBy 和 updatedAt，强制使用中间件中的用户ID
      const {
        updatedBy: _updatedBy,
        updatedAt: _updatedAt,
        ...updateData
      } = req.body;
      const updatedLog = await Log.findByIdAndUpdate(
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
        .populate('shift')
        .populate('createdBy')
        .populate('updatedBy');
      return successResponse(res, updatedLog, 'Log updated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('logs:delete'),
  auditMiddleware('delete', 'Log'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await Log.findById(req.params.id);
      if (!log) {
        return notFoundResponse(res, 'Log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      await Log.findByIdAndDelete(req.params.id);
      return successResponse(res, null, 'Log deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
