import { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';
import { AppError } from '../utils/AppError';

export async function list(req: Request, res: Response) {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const unreadOnly = req.query.unreadOnly === 'true';
  const result = await notificationService.listNotifications(req.user!.userId, {
    page,
    limit,
    unreadOnly,
  });
  res.json({ success: true, data: result });
}

export async function markRead(req: Request, res: Response) {
  const notification = await notificationService.markNotificationRead(
    req.user!.userId,
    req.params.id
  );
  if (!notification) {
    throw new AppError('Notification not found', 404);
  }
  res.json({ success: true, data: notification });
}
