import { IncidentStatus, MonitorStatus } from '@prisma/client';
import { prisma } from '../config/prisma';

export async function getOverview(userId: string) {
  const [totalMonitors, upCount, downCount, pausedCount, openIncidents, avgResponse, recentIncidents] =
    await Promise.all([
      prisma.monitor.count({ where: { userId } }),
      prisma.monitor.count({ where: { userId, status: MonitorStatus.UP } }),
      prisma.monitor.count({ where: { userId, status: MonitorStatus.DOWN } }),
      prisma.monitor.count({ where: { userId, status: MonitorStatus.PAUSED } }),
      prisma.incident.count({ where: { userId, status: IncidentStatus.OPEN } }),
      prisma.monitor.aggregate({
        where: { userId, lastCheckedAt: { not: null } },
        _avg: { lastResponseTimeMs: true, uptimePercent: true },
      }),
      prisma.incident.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 8,
        include: {
          monitor: { select: { id: true, name: true, url: true } },
        },
      }),
    ]);

  return {
    totalMonitors,
    operational: upCount,
    failed: downCount,
    paused: pausedCount,
    openIncidents,
    overallUptimePercent: avgResponse._avg.uptimePercent == null ? null : Number(avgResponse._avg.uptimePercent.toFixed(2)),
    averageResponseTimeMs: avgResponse._avg.lastResponseTimeMs == null ? null : Math.round(avgResponse._avg.lastResponseTimeMs),
    recentIncidents,
  };
}

export async function getUptimeSeries(userId: string, hours = 24) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  const monitors = await prisma.monitor.findMany({
    where: { userId },
    select: { id: true },
  });
  const monitorIds = monitors.map((m) => m.id);

  if (monitorIds.length === 0) {
    return { points: [] };
  }

  const results = await prisma.checkResult.findMany({
    where: {
      monitorId: { in: monitorIds },
      checkedAt: { gte: since },
    },
    select: {
      checkedAt: true,
      isUp: true,
    },
    orderBy: { checkedAt: 'asc' },
  });

  const buckets = new Map<string, { up: number; total: number }>();
  for (const result of results) {
    const key = new Date(result.checkedAt);
    key.setUTCMinutes(0, 0, 0);
    const iso = key.toISOString();
    const bucket = buckets.get(iso) ?? { up: 0, total: 0 };
    bucket.total += 1;
    if (result.isUp) bucket.up += 1;
    buckets.set(iso, bucket);
  }

  const points = Array.from(buckets.entries()).map(([timestamp, data]) => ({
    timestamp,
    uptimePercent: data.total === 0 ? 100 : Number(((data.up / data.total) * 100).toFixed(2)),
    checks: data.total,
  }));

  return { points };
}

export async function getResponseTimeSeries(userId: string, hours = 24, monitorId?: string) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const where = {
    monitorId,
    monitor: { userId },
    checkedAt: { gte: since },
    responseTimeMs: { not: null },
  };

  const results = await prisma.checkResult.findMany({
    where,
    select: {
      checkedAt: true,
      responseTimeMs: true,
      monitorId: true,
    },
    orderBy: { checkedAt: 'asc' },
  });

  const buckets = new Map<string, { sum: number; count: number }>();
  for (const result of results) {
    const key = new Date(result.checkedAt);
    key.setUTCMinutes(Math.floor(key.getUTCMinutes() / 15) * 15, 0, 0);
    const iso = key.toISOString();
    const bucket = buckets.get(iso) ?? { sum: 0, count: 0 };
    bucket.sum += result.responseTimeMs ?? 0;
    bucket.count += 1;
    buckets.set(iso, bucket);
  }

  const points = Array.from(buckets.entries()).map(([timestamp, data]) => ({
    timestamp,
    avgResponseTimeMs: data.count === 0 ? 0 : Math.round(data.sum / data.count),
    samples: data.count,
  }));

  return { points };
}
