import { Request, Response, NextFunction } from 'express';
import { staffService } from './staff.service';
import { sendSuccess, sendCreated, sendPaginated } from '../../utils/response';

export class StaffController {
  async getStaffStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const stats = await staffService.getStaffStats(gymId);
      sendSuccess(res, 'Staff statistics retrieved successfully', stats);
    } catch (error) {
      next(error);
    }
  }

  async getStaffList(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const result = await staffService.getStaffList(gymId, req.query as any);
      sendPaginated(res, 'Staff list retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getStaffById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user?.userId;
      const staffId = req.params.id as string;
      const staff = await staffService.getStaffById(gymId, staffId, actorUserId);
      sendSuccess(res, 'Staff details retrieved successfully', staff);
    } catch (error) {
      next(error);
    }
  }

  async createStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const ipAddress = req.ip;

      const staff = await staffService.createStaff(gymId, actorUserId, req.body, ipAddress);
      sendCreated(res, 'Staff created successfully', staff);
    } catch (error) {
      next(error);
    }
  }

  async updateStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const updated = await staffService.updateStaff(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Staff updated successfully', updated);
    } catch (error) {
      next(error);
    }
  }

  async updateStaffStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const result = await staffService.updateStaffStatus(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Staff status updated successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getStaffRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const staffId = req.params.id as string;
      const roles = await staffService.getStaffRoles(gymId, staffId);
      sendSuccess(res, 'Staff roles retrieved successfully', roles);
    } catch (error) {
      next(error);
    }
  }

  async assignStaffRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const result = await staffService.assignStaffRoles(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Staff roles assigned successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async toggleLoginAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const result = await staffService.toggleLoginAccess(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Staff login access updated successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getStaffSalaryHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const staffId = req.params.id as string;
      const history = await staffService.getStaffSalaryHistory(gymId, staffId);
      sendSuccess(res, 'Staff salary history retrieved successfully', history);
    } catch (error) {
      next(error);
    }
  }

  async upsertStaffSalary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const salary = await staffService.upsertStaffSalary(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendCreated(res, 'Staff salary updated successfully', salary);
    } catch (error) {
      next(error);
    }
  }

  async getStaffSalaryPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const staffId = req.params.id as string;
      const result = await staffService.getStaffSalaryPayments(gymId, staffId, req.query as any);
      res.status(200).json({
        success: true,
        message: 'Staff salary payments retrieved successfully',
        data: result.items,
        summary: result.summary,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  async createStaffSalaryPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const ipAddress = req.ip;

      const payment = await staffService.createStaffSalaryPayment(
        gymId,
        staffId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendCreated(res, 'Staff salary payment recorded successfully', payment);
    } catch (error) {
      next(error);
    }
  }

  async voidStaffSalaryPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user!.gymId;
      const actorUserId = req.user!.userId;
      const staffId = req.params.id as string;
      const paymentId = req.params.paymentId as string;
      const ipAddress = req.ip;

      const payment = await staffService.voidStaffSalaryPayment(
        gymId,
        staffId,
        paymentId,
        actorUserId,
        req.body,
        ipAddress
      );
      sendSuccess(res, 'Staff salary payment voided successfully', payment);
    } catch (error) {
      next(error);
    }
  }
}

export const staffController = new StaffController();
