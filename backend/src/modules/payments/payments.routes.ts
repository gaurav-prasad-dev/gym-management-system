import { Router } from 'express';
import { paymentsController } from './payments.controller';
import { authenticateBilling } from '../../middleware/billingAuth';
import { requirePermission } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validate';
import {
  paymentIdParamSchema,
  refundIdParamSchema,
  memberIdParamSchema,
  invoiceIdParamSchema,
  collectPaymentSchema,
  verifyOnlinePaymentSchema,
  createRefundSchema,
  updateRefundStatusSchema,
  paymentListQuerySchema,
  pendingPaymentsQuerySchema,
  refundListQuerySchema,
} from './payments.validation';

const router = Router();

// Dashboard Analytics
router.get(
  '/dashboard',
  authenticateBilling,
  requirePermission('payments.view'),
  (req, res, next) => paymentsController.getDashboard(req, res, next)
);

// Pending & Overdue Dues
router.get(
  '/pending',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ query: pendingPaymentsQuerySchema }),
  (req, res, next) => paymentsController.getPendingPayments(req, res, next)
);

// Refunds Listing & Status Updates (placed before /:id to avoid param collision)
router.get(
  '/refunds',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ query: refundListQuerySchema }),
  (req, res, next) => paymentsController.listRefunds(req, res, next)
);

router.patch(
  '/refunds/:refundId/status',
  authenticateBilling,
  requirePermission('payments.refund'),
  validateRequest({ params: refundIdParamSchema, body: updateRefundStatusSchema }),
  (req, res, next) => paymentsController.updateRefundStatus(req, res, next)
);

// Billing Notifications
router.get(
  '/notifications',
  authenticateBilling,
  requirePermission('payments.view'),
  (req, res, next) => paymentsController.getNotifications(req, res, next)
);

router.post(
  '/reminders/:invoiceId',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ params: invoiceIdParamSchema }),
  (req, res, next) => paymentsController.sendPaymentReminder(req, res, next)
);

// Member Billing History
router.get(
  '/member/:memberId',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => paymentsController.getMemberBillingHistory(req, res, next)
);

// Collect Payment (single or split)
router.post(
  '/collect',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ body: collectPaymentSchema }),
  (req, res, next) => paymentsController.collectPayment(req, res, next)
);

// Backward-compatible alias for POST /api/v1/payments
router.post(
  '/',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ body: collectPaymentSchema }),
  (req, res, next) => paymentsController.collectPayment(req, res, next)
);

// List Payment Transactions
router.get(
  '/',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ query: paymentListQuerySchema }),
  (req, res, next) => paymentsController.listPayments(req, res, next)
);

// Transaction Details
router.get(
  '/:id',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: paymentIdParamSchema }),
  (req, res, next) => paymentsController.getPaymentById(req, res, next)
);

// Receipt Data
router.get(
  '/:id/receipt',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: paymentIdParamSchema }),
  (req, res, next) => paymentsController.getPaymentReceipt(req, res, next)
);

// Verify Online Gateway Payment (server-side confirmation)
router.post(
  '/:id/verify',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ params: paymentIdParamSchema, body: verifyOnlinePaymentSchema }),
  (req, res, next) => paymentsController.verifyOnlinePayment(req, res, next)
);

// Payment-level Refunds
router.get(
  '/:id/refunds',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: paymentIdParamSchema }),
  (req, res, next) => paymentsController.getPaymentRefunds(req, res, next)
);

router.post(
  '/:id/refunds',
  authenticateBilling,
  requirePermission('payments.refund'),
  validateRequest({ params: paymentIdParamSchema, body: createRefundSchema }),
  (req, res, next) => paymentsController.createRefund(req, res, next)
);

export const paymentsRoutes = router;
