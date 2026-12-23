import { Router } from 'express';
import * as monitorController from '../controllers/monitor.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createMonitorSchema,
  monitorIdSchema,
  updateMonitorSchema,
} from '../validators/monitor.validator';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);

router.post('/', validate(createMonitorSchema), asyncHandler(monitorController.create));
router.get('/', asyncHandler(monitorController.list));
router.get('/:id', validate(monitorIdSchema), asyncHandler(monitorController.getById));
router.put('/:id', validate(updateMonitorSchema), asyncHandler(monitorController.update));
router.delete('/:id', validate(monitorIdSchema), asyncHandler(monitorController.remove));
router.patch('/:id/pause', validate(monitorIdSchema), asyncHandler(monitorController.pause));
router.patch('/:id/resume', validate(monitorIdSchema), asyncHandler(monitorController.resume));
router.get(
  '/:id/checks',
  validate(monitorIdSchema),
  asyncHandler(monitorController.checkResults)
);

export default router;
