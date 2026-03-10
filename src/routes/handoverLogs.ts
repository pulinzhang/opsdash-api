import express, { Response, NextFunction, type Router } from 'express';
import HandoverLog from '../models/HandoverLog';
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
  requirePermission('handover-logs:create'),
  auditMiddleware('create', 'HandoverLog'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // 从请求体中排除 fromUser，强制使用中间件中的用户ID
      const { fromUser: _fromUser, ...handoverData } = req.body;
      const handoverLog = await HandoverLog.create({
        ...handoverData,
        fromUser: req.user!.userId, // 强制使用中间件中的用户ID
      });
      successResponse(
        res,
        handoverLog,
        'Handover log created successfully',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('handover-logs:read'),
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
          : { $or: [{ fromUser: userId }, { toUser: userId }] };

      const [logs, total] = await Promise.all([
        HandoverLog.find(queryFilter)
          .populate('shift')
          .populate('fromUser')
          .populate('toUser')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        HandoverLog.countDocuments(queryFilter),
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
        'Handover logs retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('handover-logs:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await HandoverLog.findById(req.params.id)
        .populate('shift')
        .populate('fromUser')
        .populate('toUser');
      if (!log) {
        return notFoundResponse(res, 'Handover log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.fromUser?.toString() || '',
          req.user!.userId
        ) &&
        log.toUser?.toString() !== req.user!.userId
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      return successResponse(res, log, 'Handover log retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('handover-logs:update'),
  auditMiddleware('update', 'HandoverLog'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await HandoverLog.findById(req.params.id);
      if (!log) {
        return notFoundResponse(res, 'Handover log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.fromUser?.toString() || '',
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
      const updatedLog = await HandoverLog.findByIdAndUpdate(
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
        .populate('fromUser')
        .populate('toUser')
        .populate('updatedBy');
      return successResponse(
        res,
        updatedLog,
        'Handover log updated successfully'
      );
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('handover-logs:delete'),
  auditMiddleware('delete', 'HandoverLog'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const log = await HandoverLog.findById(req.params.id);
      if (!log) {
        return notFoundResponse(res, 'Handover log not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          log.fromUser?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      await HandoverLog.findByIdAndDelete(req.params.id);
      return successResponse(res, null, 'Handover log deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
