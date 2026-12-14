import { Router } from 'express';
import { staffController } from './staff.controller';
import { authenticateBilling } from '../../middleware/billingAuth';
import { requirePermission } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validate';
import {
  createStaffSchema,
  updateStaffSchema,
  updateStaffStatusSchema,
  assignStaffRolesSchema,
  toggleLoginAccessSchema,
  upsertSalarySchema,
  createSalaryPaymentSchema,
  voidSalaryPaymentSchema,
  salaryPaymentIdParamSchema,
  salaryPaymentsQuerySchema,
  staffIdParamSchema,
  staffListQuerySchema,
} from './staff.validation';

const router = Router();

router.get(
  '/stats',
  authenticateBilling,
  requirePermission('staff.view'),
  (req, res, next) => staffController.getStaffStats(req, res, next)
);

router.get(
  '/',
  authenticateBilling,
  requirePermission('staff.view'),
  validateRequest({ query: staffListQuerySchema }),
  (req, res, next) => staffController.getStaffList(req, res, next)
);

router.get(
  '/:id',
  authenticateBilling,
  requirePermission('staff.view'),
  validateRequest({ params: staffIdParamSchema }),
  (req, res, next) => staffController.getStaffById(req, res, next)
);

router.post(
  '/',
  authenticateBilling,
  requirePermission(['staff.create', 'staff.manage']),
  validateRequest({ body: createStaffSchema }),
  (req, res, next) => staffController.createStaff(req, res, next)
);

router.patch(
  '/:id',
  authenticateBilling,
  requirePermission(['staff.update', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: updateStaffSchema }),
  (req, res, next) => staffController.updateStaff(req, res, next)
);

router.patch(
  '/:id/status',
  authenticateBilling,
  requirePermission(['staff.deactivate', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: updateStaffStatusSchema }),
  (req, res, next) => staffController.updateStaffStatus(req, res, next)
);

router.get(
  '/:id/roles',
  authenticateBilling,
  requirePermission('staff.view'),
  validateRequest({ params: staffIdParamSchema }),
  (req, res, next) => staffController.getStaffRoles(req, res, next)
);

router.put(
  '/:id/roles',
  authenticateBilling,
  requirePermission(['staff.manage_roles', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: assignStaffRolesSchema }),
  (req, res, next) => staffController.assignStaffRoles(req, res, next)
);

router.patch(
  '/:id/roles',
  authenticateBilling,
  requirePermission(['staff.manage_roles', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: assignStaffRolesSchema }),
  (req, res, next) => staffController.assignStaffRoles(req, res, next)
);

router.patch(
  '/:id/login-access',
  authenticateBilling,
  requirePermission(['staff.manage_roles', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: toggleLoginAccessSchema }),
  (req, res, next) => staffController.toggleLoginAccess(req, res, next)
);

router.get(
  '/:id/salary',
  authenticateBilling,
  requirePermission(['staff.salary.view', 'staff.salary.manage', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema }),
  (req, res, next) => staffController.getStaffSalaryHistory(req, res, next)
);

router.post(
  '/:id/salary',
  authenticateBilling,
  requirePermission(['staff.salary.manage', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: upsertSalarySchema }),
  (req, res, next) => staffController.upsertStaffSalary(req, res, next)
);

router.get(
  '/:id/salary-payments',
  authenticateBilling,
  requirePermission(['staff.salary.view', 'staff.salary.manage', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, query: salaryPaymentsQuerySchema }),
  (req, res, next) => staffController.getStaffSalaryPayments(req, res, next)
);

router.post(
  '/:id/salary-payments',
  authenticateBilling,
  requirePermission(['staff.salary.manage', 'staff.manage']),
  validateRequest({ params: staffIdParamSchema, body: createSalaryPaymentSchema }),
  (req, res, next) => staffController.createStaffSalaryPayment(req, res, next)
);

router.patch(
  '/:id/salary-payments/:paymentId/void',
  authenticateBilling,
  requirePermission(['staff.salary.manage', 'staff.manage']),
  validateRequest({ params: salaryPaymentIdParamSchema, body: voidSalaryPaymentSchema }),
  (req, res, next) => staffController.voidStaffSalaryPayment(req, res, next)
);

export const staffRoutes = router;
