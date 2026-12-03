import { Request, Response, NextFunction } from 'express';
import { authenticate } from './authenticate';
import { prisma } from '../config/database';
import { env } from '../config/env';

/**
 * Enforces strict JWT authentication when credentials are supplied or outside development.
 * In development, if no token is provided (e.g. unauthenticated Vite UI sessions),
 * resolves the active gym's primary active user so RBAC permission checks still run consistently.
 */
export const authenticateBilling = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const hasCookie = Boolean(req.cookies?.accessToken);
  const forceStrict = req.headers['x-enforce-auth'] === 'true' || env.NODE_ENV !== 'development';

  if (hasBearer || hasCookie || forceStrict) {
    await authenticate(req, res, next);
    return;
  }

  try {
    const gym = await prisma.gym.findFirst({
      where: { status: 'active' },
      select: { id: true },
    });

    if (!gym) {
      await authenticate(req, res, next);
      return;
    }

    const ownerUserRole = await prisma.userRole.findFirst({
      where: {
        role: { gymId: gym.id, slug: 'owner', status: 'active' },
        user: { gymId: gym.id, status: 'active' },
      },
      include: {
        user: { select: { id: true, gymId: true, email: true } },
      },
    });

    const fallbackUser =
      ownerUserRole?.user ||
      (await prisma.user.findFirst({
        where: { gymId: gym.id, status: 'active' },
        select: { id: true, gymId: true, email: true },
      }));

    if (!fallbackUser) {
      await authenticate(req, res, next);
      return;
    }

    req.user = {
      userId: fallbackUser.id,
      gymId: fallbackUser.gymId,
      email: fallbackUser.email,
    };

    next();
  } catch (error) {
    next(error);
  }
};
