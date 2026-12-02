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

  async getPlanById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const planId = req.params.id as string;
      const plan = await membershipsService.getPlanById(gymId, planId);
      sendSuccess(res, 'Membership plan retrieved successfully', plan);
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

  async masterCreate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const ipAddress = req.ip;
      const result = await membershipsService.masterCreateMembership(
        gymId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendCreated(res, 'Membership created & processed successfully', result);
    } catch (error) {
      next(error);
    }
  }

  // Scheme Controllers
  async getSchemes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const schemes = await membershipsService.getSchemes(gymId, req.query as any);
      sendSuccess(res, 'Membership schemes retrieved successfully', schemes);
    } catch (error) {
      next(error);
    }
  }

  async getSchemeById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const schemeId = req.params.id as string;
      const scheme = await membershipsService.getSchemeById(gymId, schemeId);
      sendSuccess(res, 'Membership scheme retrieved successfully', scheme);
    } catch (error) {
      next(error);
    }
  }

  async createScheme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const ipAddress = req.ip;
      const scheme = await membershipsService.createScheme(gymId, actorUserId, req.body, ipAddress);
      sendCreated(res, 'Membership scheme created successfully', scheme);
    } catch (error) {
      next(error);
    }
  }

  async updateScheme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const schemeId = req.params.id as string;
      const ipAddress = req.ip;
      const updated = await membershipsService.updateScheme(gymId, schemeId, actorUserId, req.body, ipAddress);
      sendSuccess(res, 'Membership scheme updated successfully', updated);
    } catch (error) {
      next(error);
    }
  }

  async updateSchemeStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const schemeId = req.params.id as string;
      const { status } = req.body;
      const ipAddress = req.ip;
      const updated = await membershipsService.updateSchemeStatus(gymId, schemeId, status, actorUserId, ipAddress);
      sendSuccess(res, 'Membership scheme status updated successfully', updated);
    } catch (error) {
      next(error);
    }
  }

  async getApplicableSchemes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId } = await resolveContext(req);
      const { memberId, planId } = req.query as { memberId?: string; planId: string };
      const schemes = await membershipsService.getApplicableSchemes(gymId, { memberId, planId });
      sendSuccess(res, 'Applicable schemes retrieved successfully', schemes);
    } catch (error) {
      next(error);
    }
  }

  // Lifecycle Controllers
  async freezeMembership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const membershipId = req.params.id as string;
      const ipAddress = req.ip;
      const result = await membershipsService.freezeMembership(gymId, membershipId, actorUserId, req.body, ipAddress);
      sendSuccess(res, 'Membership frozen successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async unfreezeMembership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const membershipId = req.params.id as string;
      const ipAddress = req.ip;
      const result = await membershipsService.unfreezeMembership(gymId, membershipId, actorUserId, req.body, ipAddress);
      sendSuccess(res, 'Membership unfrozen successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async renewMembership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const membershipId = req.params.id as string;
      const ipAddress = req.ip;
      const result = await membershipsService.renewMembership(gymId, membershipId, actorUserId, req.body, ipAddress);
      sendCreated(res, 'Membership renewed successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async changePlan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { gymId, actorUserId } = await resolveContext(req);
      const membershipId = req.params.id as string;
      const ipAddress = req.ip;
      const result = await membershipsService.changePlan(gymId, membershipId, actorUserId, req.body, ipAddress);
      sendCreated(res, 'Membership plan changed successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

export const membershipsController = new MembershipsController();
