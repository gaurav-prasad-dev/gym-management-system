import { Router } from 'express';
import { membershipsController } from './memberships.controller';
import { validateRequest } from '../../middleware/validate';
import {
  createPlanSchema,
  updatePlanSchema,
  planIdParamSchema,
  assignMembershipSchema,
  subscriptionsQuerySchema,
} from './memberships.validation';

const router = Router();

// Metrics
router.get('/stats', (req, res, next) =>
  membershipsController.getStats(req, res, next)
);

// Plans CRUD
router.get('/plans', (req, res, next) =>
  membershipsController.getPlans(req, res, next)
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

export const membershipsRoutes = router;
