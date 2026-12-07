import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';

export const requirePermission = (permissionKey: string | string[]) => {
  const requiredKeys = Array.isArray(permissionKey) ? permissionKey : [permissionKey];

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
      }

      const userRoles = await prisma.userRole.findMany({
        where: { userId: req.user.userId },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      });

      const effectivePermissions = new Set<string>();

      for (const ur of userRoles) {
        if (ur.role.status === 'active') {
          for (const rp of ur.role.permissions) {
            effectivePermissions.add(rp.permission.permissionKey);
          }
        }
      }

      const hasAny = requiredKeys.some((key) => effectivePermissions.has(key));
      if (!hasAny) {
        throw new AppError(
          `Permission denied: requires '${requiredKeys.join("' or '")}'`,
          403,
          'FORBIDDEN'
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
