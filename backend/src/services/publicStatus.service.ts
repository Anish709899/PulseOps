import { IncidentStatus, MonitorStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';

export async function getPublicStatus(slug: string) {
  const user = await prisma.user.findUnique({
    where: { statusSlug: slug },
    select: {
      name: true,
      statusSlug: true,
      monitors: {
        where: { isPaused: false },
        select: {
          id: true,
          name: true,
          status: true,
          uptimePercent: true,
          lastCheckedAt: true,
          lastResponseTimeMs: true,
        },
        orderBy: { name: 'asc' },
      },
    },
  });

  if (!user) {
    throw new AppError('Status page not found', 404);
  }

  const monitorIds = user.monitors.map((m) => m.id);

  const [activeIncidents, resolvedIncidents] = await Promise.all([
    prisma.incident.findMany({
      where: {
        monitorId: { in: monitorIds },
        status: IncidentStatus.OPEN,
      },
      select: {
        id: true,
        startedAt: true,
        monitor: { select: { name: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: 20,
    }),
    prisma.incident.findMany({
      where: {
        monitorId: { in: monitorIds },
        status: IncidentStatus.RESOLVED,
      },
      select: {
        id: true,
        startedAt: true,
        resolvedAt: true,
        downtimeSeconds: true,
        monitor: { select: { name: true } },
      },
      orderBy: { resolvedAt: 'desc' },
      take: 20,
    }),
  ]);

  const overall =
    user.monitors.length === 0
      ? 'operational'
      : user.monitors.every((m) => m.status === MonitorStatus.UP)
        ? 'operational'
        : user.monitors.some((m) => m.status === MonitorStatus.DOWN)
          ? 'major_outage'
          : 'degraded';

  return {
    organization: user.name,
    slug: user.statusSlug,
    overall,
    services: user.monitors.map((m) => ({
      name: m.name,
      status: m.status,
      uptimePercent: Number(m.uptimePercent.toFixed(2)),
      lastCheckedAt: m.lastCheckedAt,
      lastResponseTimeMs: m.lastResponseTimeMs,
    })),
    activeIncidents: activeIncidents.map((i) => ({
      service: i.monitor.name,
      startedAt: i.startedAt,
      summary: 'Service unavailable',
    })),
    resolvedIncidents: resolvedIncidents.map((i) => ({
      service: i.monitor.name,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt,
      downtimeSeconds: i.downtimeSeconds,
    })),
  };
}
