import { Request, Response, NextFunction } from 'express';
import { paymentsService } from './payments.service';
import { sendSuccess, sendCreated, sendPaginated } from '../../utils/response';
import { AppError } from '../../utils/AppError';

export class PaymentsController {
  async getDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const stats = await paymentsService.getDashboardStats(gymId);
      sendSuccess(res, 'Payment dashboard analytics retrieved successfully', stats);
    } catch (error) {
      next(error);
    }
  }

  async listPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await paymentsService.listPayments(gymId, req.query as any);
      sendPaginated(res, 'Payment transactions retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getPaymentById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const payment = await paymentsService.getPaymentById(gymId, req.params.id as string);
      sendSuccess(res, 'Payment transaction retrieved successfully', payment);
    } catch (error) {
      next(error);
    }
  }

  async getPaymentReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const receipt = await paymentsService.getPaymentReceipt(gymId, req.params.id as string);
      sendSuccess(res, 'Payment receipt retrieved successfully', receipt);
    } catch (error) {
      next(error);
    }
  }

  async collectPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await paymentsService.collectPayment(gymId, actorUserId, req.body, req.ip);
      if (result.isDuplicate) {
        sendSuccess(res, 'Duplicate payment submission prevented (idempotent replay)', result);
        return;
      }
      sendCreated(res, 'Payment collected successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async verifyOnlinePayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const updated = await paymentsService.verifyOnlinePayment(
        gymId,
        req.params.id as string,
        actorUserId,
        req.body,
        req.ip
      );
      sendSuccess(res, 'Online payment verification processed', updated);
    } catch (error) {
      next(error);
    }
  }

  async getPendingPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await paymentsService.getPendingPayments(gymId, req.query as any);
      sendPaginated(res, 'Pending payments retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getMemberBillingHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const history = await paymentsService.getMemberBillingHistory(
        gymId,
        req.params.memberId as string
      );
      sendSuccess(res, 'Member billing history retrieved successfully', history);
    } catch (error) {
      next(error);
    }
  }

  async listRefunds(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await paymentsService.listRefunds(gymId, req.query as any);
      sendPaginated(res, 'Refund history retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getPaymentRefunds(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const refunds = await paymentsService.getPaymentRefunds(gymId, req.params.id as string);
      sendSuccess(res, 'Payment refunds retrieved successfully', refunds);
    } catch (error) {
      next(error);
    }
  }

  async createRefund(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const refund = await paymentsService.createRefund(
        gymId,
        req.params.id as string,
        actorUserId,
        req.body,
        req.ip
      );
      sendCreated(res, 'Refund processed successfully', refund);
    } catch (error) {
      next(error);
    }
  }

  async updateRefundStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const updated = await paymentsService.updateRefundStatus(
        gymId,
        req.params.refundId as string,
        actorUserId,
        req.body,
        req.ip
      );
      sendSuccess(res, 'Refund status updated successfully', updated);
    } catch (error) {
      next(error);
    }
  }

  async sendPaymentReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const notification = await paymentsService.sendPaymentReminder(
        gymId,
        req.params.invoiceId as string,
        actorUserId,
        req.ip
      );
      sendCreated(res, 'Payment reminder queued successfully', notification);
    } catch (error) {
      next(error);
    }
  }

  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const notifications = await paymentsService.getNotifications(gymId);
      sendSuccess(res, 'Billing notifications retrieved successfully', notifications);
    } catch (error) {
      next(error);
    }
  }
}

export const paymentsController = new PaymentsController();
