import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

import type { Role } from '../types/role';

// Permission matrix
const permissions: Record<Role, string[]> = {
  admin: ['*'], // All permissions
  manager: [
    'users:read',
    'users:update',
    'shifts:read',
    'shifts:create',
    'shifts:update',
    'tasks:read',
    'tasks:create',
    'tasks:update',
    'logs:read',
    'logs:create',
    'handover-logs:read',
    'handover-logs:create',
    'incidents:read',
    'incidents:create',
    'incidents:update',
    'reports:read',
    'reports:create',
    'reports:update',
    'reports:approve',
    'reports:reject',
    'dashboard:read',
  ],
  operator: [
    'shifts:read',
    'tasks:read',
    'tasks:create',
    'tasks:update',
    'logs:read',
    'logs:create',
    'handover-logs:read',
    'handover-logs:create',
    'incidents:read',
    'incidents:create',
    'reports:read',
    'reports:create',
    'reports:update',
    'reports:submit',
    'dashboard:read',
  ],
  viewer: [
    'shifts:read',
    'tasks:read',
    'logs:read',
    'handover-logs:read',
    'incidents:read',
    'reports:read',
    'dashboard:read',
  ],
};

export const requireRole = (...allowedRoles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
      });
      return;
    }

    next();
  };
};

export const requirePermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
      return;
    }

    const userRole = req.user.role;
    const userPermissions = permissions[userRole] || [];

    // Admin has all permissions
    if (userPermissions.includes('*') || userPermissions.includes(permission)) {
      next();
      return;
    }

    res.status(403).json({
      success: false,
      message: `Permission denied: ${permission}`,
    });
  };
};

// Helper to check if user can access resource
export const canAccessResource = (
  userRole: Role,
  resourceOwnerId: string,
  currentUserId: string
): boolean => {
  // Admin and manager can access all resources
  if (userRole === 'admin' || userRole === 'manager') {
    return true;
  }

  // Users can access their own resources
  return resourceOwnerId === currentUserId;
};
