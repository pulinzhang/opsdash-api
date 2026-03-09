import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import AuditLog from '../models/AuditLog';

export const auditMiddleware = (action: string, resource: string) => {
  return async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    // Store original json method
    const originalJson = res.json.bind(res);

    // Override json method to capture response
    res.json = function (body: unknown) {
      // Log the action
      if (req.user) {
        const auditData = {
          action,
          resource,
          resourceId: (req.params.id as string) || undefined,
          userId: req.user.userId,
          changes: {
            before: req.body._before || undefined,
            after:
              action === 'create' || action === 'update' ? req.body : undefined,
          },
          ipAddress:
            req.ip ||
            req.headers['x-forwarded-for'] ||
            req.socket.remoteAddress,
          userAgent: req.headers['user-agent'],
          metadata: {
            method: req.method,
            path: req.path,
            query: req.query,
          },
        };

        // Don't await to avoid blocking the response
        AuditLog.create(auditData).catch((err) => {
          console.error('Failed to create audit log:', err);
        });
      }

      return originalJson(body);
    };

    next();
  };
};

// Middleware to capture before state for updates
export const captureBeforeState = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  if (req.method === 'PUT' || req.method === 'PATCH') {
    try {
      // This would need to be implemented per resource type
      // For now, we'll skip it and let the audit middleware handle it
    } catch (error) {
      // Continue even if we can't capture before state
    }
  }
  next();
};
