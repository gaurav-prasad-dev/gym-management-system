import { Request, Response, NextFunction } from 'express';
import { invoicesService } from './invoices.service';
import { sendSuccess, sendCreated, sendPaginated } from '../../utils/response';
import { AppError } from '../../utils/AppError';

export class InvoicesController {
  async listInvoices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await invoicesService.listInvoices(gymId, req.query as any);
      sendPaginated(res, 'Invoices retrieved successfully', result.items, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getInvoiceById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const invoice = await invoicesService.getInvoiceById(gymId, req.params.id as string);
      sendSuccess(res, 'Invoice retrieved successfully', invoice);
    } catch (error) {
      next(error);
    }
  }

  async createInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const result = await invoicesService.createInvoice(gymId, actorUserId, req.body, req.ip);
      if (result.isDuplicate) {
        sendSuccess(res, 'Invoice retrieved (idempotent replay)', result.invoice);
        return;
      }
      sendCreated(res, 'Invoice created successfully', result.invoice);
    } catch (error) {
      next(error);
    }
  }

  async cancelInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gymId = req.user?.gymId;
      const actorUserId = req.user?.userId || '';
      if (!gymId) throw new AppError('Gym context missing', 401, 'UNAUTHORIZED');

      const updated = await invoicesService.cancelInvoice(
        gymId,
        req.params.id as string,
        actorUserId,
        req.body?.reason,
        req.ip
      );
      sendSuccess(res, 'Invoice cancelled successfully', updated);
    } catch (error) {
      next(error);
    }
  }
}

export const invoicesController = new InvoicesController();
