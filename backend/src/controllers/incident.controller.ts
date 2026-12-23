import { IncidentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import * as incidentService from '../services/incident.service';

export async function list(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const status = req.query.status as IncidentStatus | undefined;
  const result = await incidentService.listIncidents(req.user!.userId, { page, limit, status });
  res.json({ success: true, data: result });
}

export async function getById(req: Request, res: Response) {
  const incident = await incidentService.getIncidentForUser(req.user!.userId, req.params.id);
  res.json({ success: true, data: incident });
}
