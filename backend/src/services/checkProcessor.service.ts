import { MonitorStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { runHttpCheck } from './httpCheck.service';
import { openIncidentIfNeeded, resolveOpenIncident } from './incident.service';

const FAILURE_THRESHOLD = 3;

export async function processMonitorCheck(monitorId: string) {
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    include: {
      user: {
        select: { id: true, email: true },
      },
    },
  });

  if (!monitor || monitor.isPaused) {
    return { skipped: true };
  }

  const outcome = await runHttpCheck({
    url: monitor.url,
    method: monitor.method,
    timeoutMs: monitor.timeoutMs,
    expectedStatusCode: monitor.expectedStatusCode,
  });

  await prisma.checkResult.create({
    data: {
      monitorId: monitor.id,
      statusCode: outcome.statusCode,
      responseTimeMs: outcome.responseTimeMs,
      isUp: outcome.isUp,
      errorMessage: outcome.errorMessage,
    },
  });

  const consecutiveFails = outcome.isUp ? 0 : monitor.consecutiveFails + 1;

  // Recalculate rolling uptime from recent checks (last 1000)
  const recent = await prisma.checkResult.findMany({
    where: { monitorId: monitor.id },
    orderBy: { checkedAt: 'desc' },
    take: 1000,
    select: { isUp: true },
  });
  const upCount = recent.filter((r) => r.isUp).length;
  const uptimePercent = recent.length === 0 ? 100 : (upCount / recent.length) * 100;

  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      consecutiveFails,
      lastCheckedAt: new Date(),
      lastStatusCode: outcome.statusCode,
      lastResponseTimeMs: outcome.responseTimeMs,
      uptimePercent,
      status: outcome.isUp
        ? MonitorStatus.UP
        : consecutiveFails >= FAILURE_THRESHOLD
          ? MonitorStatus.DOWN
          : monitor.status === MonitorStatus.DOWN
            ? MonitorStatus.DOWN
            : MonitorStatus.PENDING,
    },
  });

  if (!outcome.isUp && consecutiveFails >= FAILURE_THRESHOLD) {
    await openIncidentIfNeeded({
      monitorId: monitor.id,
      userId: monitor.userId,
      userEmail: monitor.user.email,
      monitorName: monitor.name,
      monitorUrl: monitor.url,
      rootCause: outcome.errorMessage,
      failureCount: consecutiveFails,
    });
  }

  if (outcome.isUp) {
    await resolveOpenIncident({
      monitorId: monitor.id,
      userId: monitor.userId,
      userEmail: monitor.user.email,
      monitorName: monitor.name,
      monitorUrl: monitor.url,
    });
  }

  return {
    skipped: false,
    isUp: outcome.isUp,
    consecutiveFails,
    statusCode: outcome.statusCode,
    responseTimeMs: outcome.responseTimeMs,
  };
}
