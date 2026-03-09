import express, { Response, type Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { successResponse, errorResponse } from '../utils/response';
import Shift from '../models/Shift';
import Task from '../models/Task';
import Log from '../models/Log';
import Incident from '../models/Incident';
import Report from '../models/Report';
import HandoverLog from '../models/HandoverLog';

const router: Router = express.Router();

// All dashboard routes require authentication and dashboard:read permission
router.use(authMiddleware);
router.use(requirePermission('dashboard:read'));

// Get dashboard statistics
router.get('/stats', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    // Get user role for filtering
    const userRole = req.user?.role;
    const userId = req.user?.userId;

    // Build query filters based on role
    const getQueryFilter = () => {
      if (userRole === 'admin' || userRole === 'manager') {
        return {};
      }
      // Operators and viewers can only see their own data
      return { createdBy: userId };
    };

    const queryFilter = getQueryFilter();

    // Active shifts (shifts that are currently active)
    const activeShifts = await Shift.countDocuments({
      startTime: { $lte: now },
      endTime: { $gte: now },
      ...queryFilter,
    });

    // Pending tasks (not completed)
    const pendingTasks = await Task.countDocuments({
      status: { $ne: 'completed' },
      ...queryFilter,
    });

    // Open incidents (not resolved)
    const openIncidents = await Incident.countDocuments({
      status: { $ne: 'resolved' },
      ...queryFilter,
    });

    // Reports pending approval
    let reportsPendingApproval = 0;
    if (userRole === 'admin' || userRole === 'manager') {
      reportsPendingApproval = await Report.countDocuments({
        status: { $in: ['submitted', 'under_review'] },
      });
    }

    // Recent logs (last 24 hours)
    const recentLogs = await Log.countDocuments({
      createdAt: { $gte: startOfDay },
      ...queryFilter,
    });

    // Critical logs (last 7 days)
    const criticalLogs = await Log.countDocuments({
      level: 'critical',
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      ...queryFilter,
    });

    // Recent handover logs (last 7 days)
    const recentHandovers = await HandoverLog.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      ...queryFilter,
    });

    // Task status breakdown
    const taskStatusBreakdown = await Task.aggregate([
      { $match: queryFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    // Incident severity breakdown
    const incidentSeverity = await Incident.aggregate([
      { $match: { ...queryFilter, status: { $ne: 'resolved' } } },
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 },
        },
      },
    ]);

    // Log level breakdown (last 7 days)
    const logLevelBreakdown = await Log.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          ...queryFilter,
        },
      },
      {
        $group: {
          _id: '$level',
          count: { $sum: 1 },
        },
      },
    ]);

    // Recent activities (last 10 activities)
    const recentActivities = await Log.find({
      ...queryFilter,
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('createdBy', 'name email')
      .select('message level createdAt createdBy')
      .lean();

    successResponse(
      res,
      {
        activeShifts,
        pendingTasks,
        openIncidents,
        reportsPendingApproval,
        recentLogs,
        criticalLogs,
        recentHandovers,
        taskStatusBreakdown: taskStatusBreakdown.reduce(
          (acc, item) => {
            acc[item._id] = item.count;
            return acc;
          },
          {} as Record<string, number>
        ),
        incidentSeverity: incidentSeverity.reduce(
          (acc, item) => {
            acc[item._id] = item.count;
            return acc;
          },
          {} as Record<string, number>
        ),
        logLevelBreakdown: logLevelBreakdown.reduce(
          (acc, item) => {
            acc[item._id] = item.count;
            return acc;
          },
          {} as Record<string, number>
        ),
        recentActivities,
      },
      'Dashboard statistics retrieved successfully'
    );
  } catch (error) {
    const err = error as Error;
    errorResponse(
      res,
      err.message || 'Failed to retrieve dashboard statistics',
      500
    );
  }
});

// Get shift status overview
router.get(
  '/shifts/status',
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const now = new Date();
      const userRole = req.user?.role;
      const userId = req.user?.userId;

      const queryFilter =
        userRole === 'admin' || userRole === 'manager'
          ? {}
          : { createdBy: userId };

      const shiftStatus = await Shift.aggregate([
        { $match: queryFilter },
        {
          $project: {
            status: {
              $cond: [
                {
                  $and: [
                    { $lte: ['$startTime', now] },
                    { $gte: ['$endTime', now] },
                  ],
                },
                'active',
                {
                  $cond: [{ $lt: ['$endTime', now] }, 'completed', 'upcoming'],
                },
              ],
            },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]);

      successResponse(
        res,
        {
          shiftStatus: shiftStatus.reduce(
            (acc, item) => {
              acc[item._id] = item.count;
              return acc;
            },
            {} as Record<string, number>
          ),
        },
        'Shift status retrieved successfully'
      );
    } catch (error) {
      const err = error as Error;
      errorResponse(res, err.message || 'Failed to retrieve shift status', 500);
    }
  }
);

export default router;
