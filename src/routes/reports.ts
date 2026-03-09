import express, { Response, NextFunction, type Router } from 'express';
import { body, validationResult } from 'express-validator';
import mongoose from 'mongoose';
import Report, { type IReport, type ReportStatus } from '../models/Report';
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
import { generateReportPDF } from '../services/pdfService';
import { sendReportEmail } from '../services/emailService';
import fs from 'fs/promises';

const router: Router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Helper function to add workflow history
const addWorkflowHistory = (
  report: IReport,
  status: ReportStatus,
  userId: string,
  comment?: string
) => {
  if (!report.workflowHistory) {
    report.workflowHistory = [];
  }
  report.workflowHistory.push({
    status,
    changedBy: new mongoose.Types.ObjectId(userId),
    changedAt: new Date(),
    comment,
  });
};

// Create
router.post(
  '/',
  requirePermission('reports:create'),
  auditMiddleware('create', 'Report'),
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('type').trim().notEmpty().withMessage('Type is required'),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      // 从请求体中排除 createdBy 和 status，强制使用中间件中的用户ID和默认状态
      const {
        createdBy: _createdBy,
        status: _status,
        ...reportData
      } = req.body;
      const report = await Report.create({
        ...reportData,
        createdBy: new mongoose.Types.ObjectId(req.user!.userId), // 强制使用中间件中的用户ID
        status: 'draft', // 强制使用默认状态
      });

      addWorkflowHistory(report, 'draft', req.user!.userId, 'Report created');

      await report.save();
      await report.populate('createdBy', 'name email');

      return successResponse(res, report, 'Report created successfully', 201);
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Read all with pagination
router.get(
  '/',
  requirePermission('reports:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const skip = (page - 1) * limit;
      const status = req.query.status as string;
      const userRole = req.user?.role;
      const userId = req.user?.userId;

      // Build query filter
      const query: Record<string, unknown> = {};
      if (status) {
        query.status = status;
      }

      // Filter by role - operators and viewers can only see their own reports
      if (userRole !== 'admin' && userRole !== 'manager') {
        query.createdBy = userId;
      }

      const [reports, total] = await Promise.all([
        Report.find(query)
          .populate('createdBy', 'name email')
          .populate('approvedBy', 'name email')
          .populate('rejectedBy', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Report.countDocuments(query),
      ]);

      const totalPages = Math.ceil(total / limit);

      paginatedResponse(
        res,
        reports,
        {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        'Reports retrieved successfully'
      );
    } catch (err) {
      next(err);
    }
  }
);

// Read one
router.get(
  '/:id',
  requirePermission('reports:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id)
        .populate('createdBy', 'name email')
        .populate('approvedBy', 'name email')
        .populate('rejectedBy', 'name email')
        .populate('workflowHistory.changedBy', 'name email');

      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      return successResponse(res, report, 'Report retrieved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Update
router.put(
  '/:id',
  requirePermission('reports:update'),
  auditMiddleware('update', 'Report'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      // Only allow updating draft reports
      if (report.status !== 'draft' && req.user?.role !== 'admin') {
        return errorResponse(res, 'Can only update draft reports', 400);
      }

      // 从请求体中排除 updatedBy 和 updatedAt，强制使用中间件中的用户ID
      const {
        updatedBy: _updatedBy,
        updatedAt: _updatedAt,
        ...updateData
      } = req.body;
      Object.assign(report, {
        ...updateData,
        updatedBy: new mongoose.Types.ObjectId(req.user!.userId), // 强制使用中间件中的用户ID
      });
      await report.save();
      await report.populate('createdBy', 'name email');
      await report.populate('updatedBy', 'name email');

      return successResponse(res, report, 'Report updated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Submit report (draft -> submitted)
router.post(
  '/:id/submit',
  requirePermission('reports:submit'),
  auditMiddleware('submit', 'Report'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      if (report.status !== 'draft') {
        return errorResponse(res, 'Only draft reports can be submitted', 400);
      }

      report.status = 'submitted';
      addWorkflowHistory(
        report,
        'submitted',
        req.user!.userId,
        typeof req.body.comment === 'string' ? req.body.comment : undefined
      );

      await report.save();
      await report.populate('createdBy', 'name email');

      return successResponse(res, report, 'Report submitted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Approve report (submitted/under_review -> approved)
router.post(
  '/:id/approve',
  requirePermission('reports:approve'),
  auditMiddleware('approve', 'Report'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      if (!['submitted', 'under_review'].includes(report.status)) {
        return errorResponse(
          res,
          'Report must be submitted or under review to approve',
          400
        );
      }

      report.status = 'approved';
      report.approvedBy = new mongoose.Types.ObjectId(req.user!.userId);
      report.approvedAt = new Date();
      addWorkflowHistory(
        report,
        'approved',
        req.user!.userId,
        typeof req.body.comment === 'string' ? req.body.comment : undefined
      );

      await report.save();
      await report.populate('createdBy', 'name email');
      await report.populate('approvedBy', 'name email');

      return successResponse(res, report, 'Report approved successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Reject report
router.post(
  '/:id/reject',
  requirePermission('reports:reject'),
  auditMiddleware('reject', 'Report'),
  [
    body('reason')
      .trim()
      .notEmpty()
      .withMessage('Rejection reason is required'),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      if (!['submitted', 'under_review'].includes(report.status)) {
        return errorResponse(
          res,
          'Report must be submitted or under review to reject',
          400
        );
      }

      report.status = 'rejected';
      report.rejectedBy = new mongoose.Types.ObjectId(req.user!.userId);
      report.rejectedAt = new Date();
      report.rejectionReason = req.body.reason;
      addWorkflowHistory(report, 'rejected', req.user!.userId, req.body.reason);

      await report.save();
      await report.populate('createdBy', 'name email');
      await report.populate('rejectedBy', 'name email');

      return successResponse(res, report, 'Report rejected successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Generate PDF
router.post(
  '/:id/generate-pdf',
  requirePermission('reports:read'),
  auditMiddleware('pdf_generated', 'Report'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const reportId = req.params.id;
      if (!reportId) {
        return errorResponse(res, 'Report ID is required', 400);
      }

      const report = await Report.findById(reportId);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      const pdfPath = await generateReportPDF(reportId);

      return successResponse(res, { pdfPath }, 'PDF generated successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Download PDF
router.get(
  '/:id/pdf',
  requirePermission('reports:read'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      if (!report.pdfPath) {
        return errorResponse(res, 'PDF not generated yet', 404);
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      // Check if file exists
      try {
        await fs.access(report.pdfPath);
        return res.download(report.pdfPath, `report-${req.params.id}.pdf`);
      } catch (error) {
        return errorResponse(res, 'PDF file not found', 404);
      }
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Send email
router.post(
  '/:id/send-email',
  requirePermission('reports:read'),
  auditMiddleware('email_sent', 'Report'),
  [
    body('recipients')
      .isArray({ min: 1 })
      .withMessage('At least one recipient is required'),
    body('recipients.*').isEmail().withMessage('Invalid email address'),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const reportId = req.params.id;
      if (!reportId) {
        return errorResponse(res, 'Report ID is required', 400);
      }

      const report = await Report.findById(reportId);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      const { recipients, includePDF } = req.body;

      await sendReportEmail(reportId, recipients, includePDF !== false);

      return successResponse(res, null, 'Email sent successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

// Delete
router.delete(
  '/:id',
  requirePermission('reports:delete'),
  auditMiddleware('delete', 'Report'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const report = await Report.findById(req.params.id);
      if (!report) {
        return notFoundResponse(res, 'Report not found');
      }

      // Check access permission
      if (
        !canAccessResource(
          req.user!.role,
          report.createdBy?.toString() || '',
          req.user!.userId
        )
      ) {
        return errorResponse(res, 'Access denied', 403);
      }

      // Delete PDF if exists
      if (report.pdfPath) {
        try {
          await fs.unlink(report.pdfPath);
        } catch (error) {
          // Ignore error if file doesn't exist
        }
      }

      await Report.findByIdAndDelete(req.params.id);

      return successResponse(res, null, 'Report deleted successfully');
    } catch (err) {
      next(err);
      return;
    }
  }
);

export default router;
