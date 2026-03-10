import express, { Response, NextFunction, type Router } from 'express';
import Task from '../models/Task';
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
  requirePermission('tasks:create'),
  auditMiddleware('create', 'Task'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // 从请求体中排除 createdBy，强制使用中间件中的用户ID
      const { createdBy: _createdBy, ...taskData } = req.body;
      const task = await Task.create({
        ...taskData,
        createdBy: req.user!.userId, // 强制使用中间件中的用户ID
      });
      successResponse(res, task, 'Task created successfully', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('tasks:read'),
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

      const [tasks, total] = await Promise.all([
        Task.find(queryFilter)
          .populate('assignee')
          .populate('shift')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Task.countDocuments(queryFilter),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        tasks,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Tasks retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('tasks:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const task = await Task.findById(req.params.id)
        .populate('assignee')
        .populate('shift');
      if (!task) {
        return notFoundResponse(res, 'Task not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          task.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      return successResponse(res, task, 'Task retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('tasks:update'),
  auditMiddleware('update', 'Task'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) {
        return notFoundResponse(res, 'Task not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          task.createdBy?.toString() || '',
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
      const updatedTask = await Task.findByIdAndUpdate(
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
        .populate('assignee')
        .populate('shift')
        .populate('updatedBy');
      return successResponse(res, updatedTask, 'Task updated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('tasks:delete'),
  auditMiddleware('delete', 'Task'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) {
        return notFoundResponse(res, 'Task not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          task.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      await Task.findByIdAndDelete(req.params.id);
      return successResponse(res, null, 'Task deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
