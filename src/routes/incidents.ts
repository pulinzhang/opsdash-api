import express, { Response, NextFunction, type Router } from 'express';
import Incident from '../models/Incident';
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
  requirePermission('incidents:create'),
  auditMiddleware('create', 'Incident'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // 从请求体中排除 reportedBy，强制使用中间件中的用户ID
      const { reportedBy: _reportedBy, ...incidentData } = req.body;
      const incident = await Incident.create({
        ...incidentData,
        reportedBy: req.user!.userId, // 强制使用中间件中的用户ID
      });
      successResponse(res, incident, 'Incident created successfully', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('incidents:read'),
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
          : { reportedBy: userId };

      const [incidents, total] = await Promise.all([
        Incident.find(queryFilter)
          .populate('shift')
          .populate('reportedBy')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Incident.countDocuments(queryFilter),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        incidents,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Incidents retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('incidents:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const incident = await Incident.findById(req.params.id)
        .populate('shift')
        .populate('reportedBy');
      if (!incident) {
        return notFoundResponse(res, 'Incident not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          incident.reportedBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      return successResponse(res, incident, 'Incident retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('incidents:update'),
  auditMiddleware('update', 'Incident'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const incident = await Incident.findById(req.params.id);
      if (!incident) {
        return notFoundResponse(res, 'Incident not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          incident.reportedBy?.toString() || '',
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
      const updatedIncident = await Incident.findByIdAndUpdate(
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
        .populate('reportedBy')
        .populate('updatedBy');
      return successResponse(
        res,
        updatedIncident,
        'Incident updated successfully'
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
  requirePermission('incidents:delete'),
  auditMiddleware('delete', 'Incident'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const incident = await Incident.findById(req.params.id);
      if (!incident) {
        return notFoundResponse(res, 'Incident not found');
      }
      if (
        !canAccessResource(
          req.user!.role,
          incident.reportedBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }
      await Incident.findByIdAndDelete(req.params.id);
      return successResponse(res, null, 'Incident deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
