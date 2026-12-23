import { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/AppError';
import * as analyticsService from '../services/analytics.service';

const seriesQuery = z.object({
  hours: z.coerce.number().int().min(1).max(168).default(24),
  monitorId: z.string().min(1).optional(),
});

function parseSeriesQuery(query: Request['query']) {
  const result = seriesQuery.safeParse(query);
  if (!result.success) throw new AppError('Use an hours value from 1 to 168 and a single monitor ID', 400);
  return result.data;
}

export async function overview(req: Request, res: Response) {
  const data = await analyticsService.getOverview(req.user!.userId);
  res.json({ success: true, data });
}

export async function uptime(req: Request, res: Response) {
  const { hours } = parseSeriesQuery(req.query);
  const data = await analyticsService.getUptimeSeries(req.user!.userId, hours);
  res.json({ success: true, data });
}

export async function responseTime(req: Request, res: Response) {
  const { hours, monitorId } = parseSeriesQuery(req.query);
  const data = await analyticsService.getResponseTimeSeries(req.user!.userId, hours, monitorId);
  res.json({ success: true, data });
}
