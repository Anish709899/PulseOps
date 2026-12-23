import { Request, Response } from 'express';
import * as publicStatusService from '../services/publicStatus.service';

export async function statusPage(req: Request, res: Response) {
  const data = await publicStatusService.getPublicStatus(req.params.slug);
  res.json({ success: true, data });
}
