import { Router } from 'express';
import { membershipsController } from './memberships.controller';
import { validateRequest } from '../../middleware/validate';
import {
  createPlanSchema,
  updatePlanSchema,
  planIdParamSchema,
  assignMembershipSchema,
  masterCreateMembershipSchema,
  subscriptionsQuerySchema,
  createSchemeSchema,
  updateSchemeSchema,
  schemeIdParamSchema,
  applicableSchemesQuerySchema,
  membershipIdParamSchema,
  freezeMembershipSchema,
  unfreezeMembershipSchema,
  renewMembershipSchema,
  changePlanSchema,
} from './memberships.validation';

const router = Router();

// Metrics
router.get('/stats', (req, res, next) =>
  membershipsController.getStats(req, res, next)
);

// Schemes (Placed before /:id routes to avoid collision)
router.get('/schemes/applicable', validateRequest({ query: applicableSchemesQuerySchema }), (req, res, next) =>
  membershipsController.getApplicableSchemes(req, res, next)
);

router.get('/schemes', (req, res, next) =>
  membershipsController.getSchemes(req, res, next)
);

router.get(
  '/schemes/:id',
  validateRequest({ params: schemeIdParamSchema }),
  (req, res, next) => membershipsController.getSchemeById(req, res, next)
);

router.post(
  '/schemes',
  validateRequest({ body: createSchemeSchema }),
  (req, res, next) => membershipsController.createScheme(req, res, next)
);

router.patch(
  '/schemes/:id',
  validateRequest({ params: schemeIdParamSchema, body: updateSchemeSchema }),
  (req, res, next) => membershipsController.updateScheme(req, res, next)
);

router.patch(
  '/schemes/:id/status',
  validateRequest({ params: schemeIdParamSchema }),
  (req, res, next) => membershipsController.updateSchemeStatus(req, res, next)
);

// Plans CRUD
router.get('/plans', (req, res, next) =>
  membershipsController.getPlans(req, res, next)
);

router.get(
  '/plans/:id',
  validateRequest({ params: planIdParamSchema }),
  (req, res, next) => membershipsController.getPlanById(req, res, next)
);

router.post(
  '/plans',
  validateRequest({ body: createPlanSchema }),
  (req, res, next) => membershipsController.createPlan(req, res, next)
);

router.patch(
  '/plans/:id',
  validateRequest({ params: planIdParamSchema, body: updatePlanSchema }),
  (req, res, next) => membershipsController.updatePlan(req, res, next)
);

router.delete(
  '/plans/:id',
  validateRequest({ params: planIdParamSchema }),
  (req, res, next) => membershipsController.deletePlan(req, res, next)
);

// Subscriptions List
router.get(
  '/subscriptions',
  validateRequest({ query: subscriptionsQuerySchema }),
  (req, res, next) => membershipsController.getSubscriptions(req, res, next)
);

// Assign Plan to Member
router.post(
  '/assign',
  validateRequest({ body: assignMembershipSchema }),
  (req, res, next) => membershipsController.assignMembership(req, res, next)
);

// Unified Master Membership Creation (Create Plan + Assign + Scheme/Discount + Payment in 1 step)
router.post(
  '/master-create',
  validateRequest({ body: masterCreateMembershipSchema }),
  (req, res, next) => membershipsController.masterCreate(req, res, next)
);

// Membership Lifecycle Actions
router.post(
  '/:id/freeze',
  validateRequest({ params: membershipIdParamSchema, body: freezeMembershipSchema }),
  (req, res, next) => membershipsController.freezeMembership(req, res, next)
);

router.post(
  '/:id/unfreeze',
  validateRequest({ params: membershipIdParamSchema, body: unfreezeMembershipSchema }),
  (req, res, next) => membershipsController.unfreezeMembership(req, res, next)
);

router.post(
  '/:id/renew',
  validateRequest({ params: membershipIdParamSchema, body: renewMembershipSchema }),
  (req, res, next) => membershipsController.renewMembership(req, res, next)
);

router.post(
  '/:id/change-plan',
  validateRequest({ params: membershipIdParamSchema, body: changePlanSchema }),
  (req, res, next) => membershipsController.changePlan(req, res, next)
);

export const membershipsRoutes = router;
