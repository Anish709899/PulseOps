import { MonitorStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  enqueueImmediateCheck,
  scheduleMonitorCheck,
  unscheduleMonitorCheck,
} from '../queues/monitor.queue';
import { AppError } from '../utils/AppError';
import { assertSafeMonitorUrl } from '../utils/ssrf';

export async function createMonitor(
  userId: string,
  input: {
    name: string;
    url: string;
    method?: string;
    intervalSec?: number;
    timeoutMs?: number;
    expectedStatusCode?: number;
  }
) {
  await assertSafeMonitorUrl(input.url);

  const monitor = await prisma.monitor.create({
    data: {
      userId,
      name: input.name,
      url: input.url,
      method: input.method ?? 'GET',
      intervalSec: input.intervalSec ?? 60,
      timeoutMs: input.timeoutMs ?? 10000,
      expectedStatusCode: input.expectedStatusCode ?? 200,
      status: MonitorStatus.PENDING,
    },
  });

  await scheduleMonitorCheck(monitor.id, monitor.intervalSec);
  await enqueueImmediateCheck(monitor.id);

  return monitor;
}

export async function listMonitors(
  userId: string,
  options: { page?: number; limit?: number; status?: MonitorStatus } = {}
) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const where: Prisma.MonitorWhereInput = {
    userId,
    ...(options.status ? { status: options.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.monitor.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { incidents: true, checkResults: true } },
      },
    }),
    prisma.monitor.count({ where }),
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

export async function getMonitorForUser(userId: string, monitorId: string) {
  const monitor = await prisma.monitor.findFirst({
    where: { id: monitorId, userId },
    include: {
      incidents: {
        orderBy: { startedAt: 'desc' },
        take: 5,
      },
    },
  });

  if (!monitor) {
    throw new AppError('Monitor not found', 404);
  }

  return monitor;
}

export async function updateMonitor(
  userId: string,
  monitorId: string,
  input: {
    name?: string;
    url?: string;
    method?: string;
    intervalSec?: number;
    timeoutMs?: number;
    expectedStatusCode?: number;
  }
) {
  const existing = await getMonitorForUser(userId, monitorId);

  if (input.url && input.url !== existing.url) {
    await assertSafeMonitorUrl(input.url);
  }

  const monitor = await prisma.monitor.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      url: input.url,
      method: input.method,
      intervalSec: input.intervalSec,
      timeoutMs: input.timeoutMs,
      expectedStatusCode: input.expectedStatusCode,
    },
  });

  if (!monitor.isPaused) {
    await scheduleMonitorCheck(monitor.id, monitor.intervalSec);
  }

  return monitor;
}

export async function deleteMonitor(userId: string, monitorId: string) {
  const existing = await getMonitorForUser(userId, monitorId);
  await unscheduleMonitorCheck(existing.id);
  await prisma.monitor.delete({ where: { id: existing.id } });
  return { deleted: true };
}

export async function pauseMonitor(userId: string, monitorId: string) {
  const existing = await getMonitorForUser(userId, monitorId);
  await unscheduleMonitorCheck(existing.id);

  return prisma.monitor.update({
    where: { id: existing.id },
    data: {
      isPaused: true,
      status: MonitorStatus.PAUSED,
    },
  });
}

export async function resumeMonitor(userId: string, monitorId: string) {
  const existing = await getMonitorForUser(userId, monitorId);

  const monitor = await prisma.monitor.update({
    where: { id: existing.id },
    data: {
      isPaused: false,
      status: MonitorStatus.PENDING,
      consecutiveFails: 0,
    },
  });

  await scheduleMonitorCheck(monitor.id, monitor.intervalSec);
  await enqueueImmediateCheck(monitor.id);

  return monitor;
}

export async function getMonitorCheckResults(
  userId: string,
  monitorId: string,
  options: { page?: number; limit?: number } = {}
) {
  await getMonitorForUser(userId, monitorId);

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));

  const [items, total] = await Promise.all([
    prisma.checkResult.findMany({
      where: { monitorId },
      orderBy: { checkedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.checkResult.count({ where: { monitorId } }),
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
