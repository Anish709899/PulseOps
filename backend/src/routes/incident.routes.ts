import { Router } from 'express';
import * as incidentController from '../controllers/incident.controller';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);
router.get('/', asyncHandler(incidentController.list));
router.get('/:id', asyncHandler(incidentController.getById));

export default router;
