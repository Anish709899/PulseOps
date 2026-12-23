import { NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { sendEmail } from './email.service';

export async function createAndSendNotification(input: {
  userId: string;
  incidentId?: string;
  type: NotificationType;
  title: string;
  message: string;
  email?: string;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      incidentId: input.incidentId,
      type: input.type,
      title: input.title,
      message: input.message,
    },
  });

  let emailSent = false;
  if (input.email) {
    emailSent = await sendEmail({
      to: input.email,
      subject: `[PulseOps] ${input.title}`,
      text: input.message,
    });

    if (emailSent) {
      await prisma.notification.update({
        where: { id: notification.id },
        data: { emailSent: true },
      });
    }
  }

  return { ...notification, emailSent };
}

export async function listNotifications(
  userId: string,
  options: { page?: number; limit?: number; unreadOnly?: boolean } = {}
) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const where = {
    userId,
    ...(options.unreadOnly ? { isRead: false } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!existing) return null;

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}
