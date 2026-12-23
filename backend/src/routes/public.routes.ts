import { Router } from 'express';
import * as publicController from '../controllers/public.controller';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/status/:slug', asyncHandler(publicController.statusPage));

export default router;
