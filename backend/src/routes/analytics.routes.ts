import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);
router.get('/overview', asyncHandler(analyticsController.overview));
router.get('/uptime', asyncHandler(analyticsController.uptime));
router.get('/response-time', asyncHandler(analyticsController.responseTime));

export default router;
