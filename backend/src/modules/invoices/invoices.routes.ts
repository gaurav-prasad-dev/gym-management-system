import { Router } from 'express';
import { invoicesController } from './invoices.controller';
import { authenticateBilling } from '../../middleware/billingAuth';
import { requirePermission } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validate';
import {
  invoiceIdParamSchema,
  createInvoiceSchema,
  cancelInvoiceSchema,
  invoiceListQuerySchema,
} from './invoices.validation';

const router = Router();

router.get(
  '/',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ query: invoiceListQuerySchema }),
  (req, res, next) => invoicesController.listInvoices(req, res, next)
);

router.get(
  '/:id',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: invoiceIdParamSchema }),
  (req, res, next) => invoicesController.getInvoiceById(req, res, next)
);

router.post(
  '/',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ body: createInvoiceSchema }),
  (req, res, next) => invoicesController.createInvoice(req, res, next)
);

router.patch(
  '/:id/cancel',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ params: invoiceIdParamSchema, body: cancelInvoiceSchema }),
  (req, res, next) => invoicesController.cancelInvoice(req, res, next)
);

export const invoicesRoutes = router;
