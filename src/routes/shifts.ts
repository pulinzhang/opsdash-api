import express, { Response, NextFunction, type Router } from 'express';
import Shift from '../models/Shift';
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
  requirePermission('shifts:create'),
  auditMiddleware('create', 'Shift'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // 从请求体中排除 createdBy，强制使用中间件中的用户ID
      const { createdBy: _createdBy, ...shiftData } = req.body;
      const shift = await Shift.create({
        ...shiftData,
        createdBy: req.user!.userId, // 强制使用中间件中的用户ID
      });
      successResponse(res, shift, 'Shift created successfully', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('shifts:read'),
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

      const [shifts, total] = await Promise.all([
        Shift.find(queryFilter)
          .populate('owner')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Shift.countDocuments(queryFilter),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        shifts,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Shifts retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('shifts:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const shift = await Shift.findById(req.params.id).populate('owner');
      if (!shift) {
        return notFoundResponse(res, 'Shift not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          shift.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      return successResponse(res, shift, 'Shift retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('shifts:update'),
  auditMiddleware('update', 'Shift'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const shift = await Shift.findById(req.params.id);
      if (!shift) {
        return notFoundResponse(res, 'Shift not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          shift.createdBy?.toString() || '',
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
      const updatedShift = await Shift.findByIdAndUpdate(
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
        .populate('owner')
        .populate('updatedBy');
      return successResponse(res, updatedShift, 'Shift updated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('shifts:delete'),
  auditMiddleware('delete', 'Shift'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const shift = await Shift.findById(req.params.id);
      if (!shift) {
        return notFoundResponse(res, 'Shift not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          shift.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      await Shift.findByIdAndDelete(req.params.id);
      return successResponse(res, null, 'Shift deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
