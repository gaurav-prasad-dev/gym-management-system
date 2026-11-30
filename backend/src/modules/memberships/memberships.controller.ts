import { Request, Response, NextFunction } from 'express';
import { membershipsService } from './memberships.service';
import { sendSuccess, sendCreated, sendPaginated } from '../../utils/response';
import { prisma } from '../../config/database';

async function resolveContext(req: Request) {
  if (req.user?.gymId) {
    return { gymId: req.user.gymId, actorUserId: req.user.userId };
  }
  const gym = await prisma.gym.findFirst({
    where: { status: 'active' },
    select: { id: true },
  });
  const user = await prisma.user.findFirst({
    where: { gymId: gym?.id, status: 'active' },
    select: { id: true },
  });
  return {
    gymId: gym?.id || '',
    actorUserId: user?.id || '',
  };
}

export class MembershipsController {
  async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const stats = await membershipsService.getStats(gymId);
      sendSuccess(res, 'Membership metrics retrieved successfully', stats);
    } catch (error) {
      next(error);
    }
  }

  async getPlans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const plans = await membershipsService.getPlans(gymId);
      sendSuccess(res, 'Membership plans retrieved successfully', plans);
    } catch (error) {
      next(error);
    }
  }

  async createPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const ipAddress = req.ip;
      const plan = await membershipsService.createPlan(gymId, actorUserId, req.body, ipAddress);
      sendCreated(res, 'Membership plan created successfully', plan);
    } catch (error) {
      next(error);
    }
  }

  async updatePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const planId = req.params.id as string;
      const ipAddress = req.ip;
      const updated = await membershipsService.updatePlan(
        gymId,
        planId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Membership plan updated successfully', updated);
    } catch (error) {
      next(error);
    }
  }

  async deletePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const planId = req.params.id as string;
      const ipAddress = req.ip;
      const result = await membershipsService.deletePlan(gymId, planId, actorUserId, ipAddress);
      sendSuccess(res, 'Membership plan deactivated successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getSubscriptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const result = await membershipsService.getSubscriptions(gymId, req.query);
      sendPaginated(res, 'Member subscriptions retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async assignMembership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const ipAddress = req.ip;
      const result = await membershipsService.assignMembership(
        gymId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendCreated(res, 'Membership assigned to member successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

export const membershipsController = new MembershipsController();
