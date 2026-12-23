import { MonitorStatus } from '@prisma/client';
import { Request, Response } from 'express';
import * as monitorService from '../services/monitor.service';

export async function create(req: Request, res: Response) {
  const monitor = await monitorService.createMonitor(req.user!.userId, req.body);
  res.status(201).json({ success: true, data: monitor });
}

export async function list(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const status = req.query.status as MonitorStatus | undefined;
  const result = await monitorService.listMonitors(req.user!.userId, { page, limit, status });
  res.json({ success: true, data: result });
}

export async function getById(req: Request, res: Response) {
  const monitor = await monitorService.getMonitorForUser(req.user!.userId, req.params.id);
  res.json({ success: true, data: monitor });
}

export async function update(req: Request, res: Response) {
  const monitor = await monitorService.updateMonitor(req.user!.userId, req.params.id, req.body);
  res.json({ success: true, data: monitor });
}

export async function remove(req: Request, res: Response) {
  const result = await monitorService.deleteMonitor(req.user!.userId, req.params.id);
  res.json({ success: true, data: result });
}

export async function pause(req: Request, res: Response) {
  const monitor = await monitorService.pauseMonitor(req.user!.userId, req.params.id);
  res.json({ success: true, data: monitor });
}

export async function resume(req: Request, res: Response) {
  const monitor = await monitorService.resumeMonitor(req.user!.userId, req.params.id);
  res.json({ success: true, data: monitor });
}

export async function checkResults(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 50;
  const result = await monitorService.getMonitorCheckResults(req.user!.userId, req.params.id, {
    page,
    limit,
  });
  res.json({ success: true, data: result });
}
