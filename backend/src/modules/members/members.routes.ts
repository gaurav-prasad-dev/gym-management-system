import { Router } from 'express';
import { membersController } from './members.controller';
import { authenticateBilling } from '../../middleware/billingAuth';
import { requirePermission } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validate';
import {
  createMemberSchema,
  updateMemberSchema,
  memberIdParamSchema,
  memberListQuerySchema,
  createMembershipSchema,
  createPaymentSchema,
  createAttendanceSchema,
} from './members.validation';

const router = Router();

// Stats
router.get(
  '/stats',
  authenticateBilling,
  requirePermission('members.view'),
  (req, res, next) => membersController.getStats(req, res, next)
);

// Get available membership plans
router.get(
  '/plans',
  authenticateBilling,
  requirePermission(['members.view', 'memberships.view']),
  (req, res, next) => membersController.getPlans(req, res, next)
);

// List members
router.get(
  '/',
  authenticateBilling,
  requirePermission('members.view'),
  validateRequest({ query: memberListQuerySchema }),
  (req, res, next) => membersController.getMembers(req, res, next)
);

// Member details
router.get(
  '/:id',
  authenticateBilling,
  requirePermission('members.view'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.getMemberById(req, res, next)
);

// Register member
router.post(
  '/',
  authenticateBilling,
  requirePermission('members.create'),
  validateRequest({ body: createMemberSchema }),
  (req, res, next) => membersController.createMember(req, res, next)
);

// Assign / Renew Membership
router.post(
  '/:id/memberships',
  authenticateBilling,
  requirePermission(['memberships.assign', 'memberships.create']),
  validateRequest({ params: memberIdParamSchema, body: createMembershipSchema }),
  (req, res, next) => membersController.createMembership(req, res, next)
);

// Member Payments & Invoices History
router.get(
  '/:id/payments',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.getBillingHistory(req, res, next)
);

router.get(
  '/:id/invoices',
  authenticateBilling,
  requirePermission('payments.view'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.getBillingHistory(req, res, next)
);

// Record Payment
router.post(
  '/:id/payments',
  authenticateBilling,
  requirePermission('payments.create'),
  validateRequest({ params: memberIdParamSchema, body: createPaymentSchema }),
  (req, res, next) => membersController.createPayment(req, res, next)
);

// Mark Attendance
router.post(
  '/:id/attendance',
  authenticateBilling,
  requirePermission('attendance.mark'),
  validateRequest({ params: memberIdParamSchema, body: createAttendanceSchema }),
  (req, res, next) => membersController.markAttendance(req, res, next)
);

// Update member
router.patch(
  '/:id',
  authenticateBilling,
  requirePermission('members.update'),
  validateRequest({ params: memberIdParamSchema, body: updateMemberSchema }),
  (req, res, next) => membersController.updateMember(req, res, next)
);

// Activate member
router.patch(
  '/:id/activate',
  authenticateBilling,
  requirePermission(['members.update', 'members.delete']),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.activateMember(req, res, next)
);

// Deactivate member
router.patch(
  '/:id/deactivate',
  authenticateBilling,
  requirePermission(['members.update', 'members.delete']),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.deactivateMember(req, res, next)
);

// Archive member
router.patch(
  '/:id/archive',
  authenticateBilling,
  requirePermission('members.delete'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.archiveMember(req, res, next)
);

// Restore archived member
router.patch(
  '/:id/restore',
  authenticateBilling,
  requirePermission(['members.update', 'members.delete']),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.restoreMember(req, res, next)
);

// Permanently delete member (only allowed if no memberships/payments/invoices exist)
router.delete(
  '/:id',
  authenticateBilling,
  requirePermission('members.delete'),
  validateRequest({ params: memberIdParamSchema }),
  (req, res, next) => membersController.deleteMember(req, res, next)
);

export const membersRoutes = router;
