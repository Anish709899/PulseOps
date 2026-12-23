import { IncidentStatus, MonitorStatus, NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { createAndSendNotification } from './notification.service';

export async function listIncidents(
  userId: string,
  options: { page?: number; limit?: number; status?: IncidentStatus } = {}
) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const where = {
    userId,
    ...(options.status ? { status: options.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.incident.findMany({
      where,
      orderBy: { startedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        monitor: {
          select: { id: true, name: true, url: true, status: true },
        },
      },
    }),
    prisma.incident.count({ where }),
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

export async function getIncidentForUser(userId: string, incidentId: string) {
  const incident = await prisma.incident.findFirst({
    where: { id: incidentId, userId },
    include: {
      monitor: true,
      notifications: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  return incident;
}

export async function openIncidentIfNeeded(input: {
  monitorId: string;
  userId: string;
  userEmail: string;
  monitorName: string;
  monitorUrl: string;
  rootCause: string | null;
  failureCount: number;
}) {
  const existingOpen = await prisma.incident.findFirst({
    where: {
      monitorId: input.monitorId,
      status: IncidentStatus.OPEN,
    },
  });

  if (existingOpen) {
    return { incident: existingOpen, created: false };
  }

  const incident = await prisma.incident.create({
    data: {
      monitorId: input.monitorId,
      userId: input.userId,
      status: IncidentStatus.OPEN,
      failureCount: input.failureCount,
      rootCause: input.rootCause,
    },
  });

  await prisma.monitor.update({
    where: { id: input.monitorId },
    data: { status: MonitorStatus.DOWN },
  });

  await createAndSendNotification({
    userId: input.userId,
    incidentId: incident.id,
    type: NotificationType.INCIDENT_CREATED,
    title: `Incident: ${input.monitorName} is DOWN`,
    message: `${input.monitorName} (${input.monitorUrl}) failed ${input.failureCount} consecutive checks. ${input.rootCause ?? ''}`.trim(),
    email: input.userEmail,
  });

  await createAndSendNotification({
    userId: input.userId,
    incidentId: incident.id,
    type: NotificationType.MONITOR_DOWN,
    title: `Monitor DOWN: ${input.monitorName}`,
    message: `${input.monitorName} is currently unreachable.`,
    email: input.userEmail,
  });

  return { incident, created: true };
}

export async function resolveOpenIncident(input: {
  monitorId: string;
  userId: string;
  userEmail: string;
  monitorName: string;
  monitorUrl: string;
}) {
  const openIncident = await prisma.incident.findFirst({
    where: {
      monitorId: input.monitorId,
      status: IncidentStatus.OPEN,
    },
  });

  if (!openIncident) {
    await prisma.monitor.update({
      where: { id: input.monitorId },
      data: { status: MonitorStatus.UP },
    });
    return { incident: null, resolved: false };
  }

  const resolvedAt = new Date();
  const downtimeSeconds = Math.max(
    0,
    Math.floor((resolvedAt.getTime() - openIncident.startedAt.getTime()) / 1000)
  );

  const incident = await prisma.incident.update({
    where: { id: openIncident.id },
    data: {
      status: IncidentStatus.RESOLVED,
      resolvedAt,
      downtimeSeconds,
    },
  });

  await prisma.monitor.update({
    where: { id: input.monitorId },
    data: { status: MonitorStatus.UP },
  });

  await createAndSendNotification({
    userId: input.userId,
    incidentId: incident.id,
    type: NotificationType.INCIDENT_RESOLVED,
    title: `Resolved: ${input.monitorName} is UP`,
    message: `${input.monitorName} (${input.monitorUrl}) recovered after ${downtimeSeconds}s of downtime.`,
    email: input.userEmail,
  });

  await createAndSendNotification({
    userId: input.userId,
    incidentId: incident.id,
    type: NotificationType.MONITOR_UP,
    title: `Monitor UP: ${input.monitorName}`,
    message: `${input.monitorName} is operational again.`,
    email: input.userEmail,
  });

  return { incident, resolved: true };
}
