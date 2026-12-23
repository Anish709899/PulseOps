import { Queue } from 'bullmq';
import { getRedisConnection } from './connection';

export const MONITOR_QUEUE_NAME = 'monitor-checks';

export interface MonitorJobData {
  monitorId: string;
}

let monitorQueue: Queue<MonitorJobData> | null = null;

export function getMonitorQueue(): Queue<MonitorJobData> {
  if (!monitorQueue) {
    monitorQueue = new Queue<MonitorJobData>(MONITOR_QUEUE_NAME, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 200,
        attempts: 1,
      },
    });
  }
  return monitorQueue;
}

export async function scheduleMonitorCheck(monitorId: string, intervalSec: number): Promise<void> {
  const queue = getMonitorQueue();
  const jobId = `monitor-${monitorId}`;

  // Remove existing repeatable/delayed jobs with same id to prevent duplicates
  const existing = await queue.getJob(jobId);
  if (existing) {
    await existing.remove();
  }

  await queue.add(
    'check',
    { monitorId },
    {
      jobId,
      repeat: {
        every: intervalSec * 1000,
        key: jobId,
      },
    }
  );
}

export async function unscheduleMonitorCheck(monitorId: string): Promise<void> {
  const queue = getMonitorQueue();
  const jobId = `monitor-${monitorId}`;

  const repeatable = await queue.getRepeatableJobs();
  for (const job of repeatable) {
    if (job.id === jobId || job.key.includes(jobId)) {
      await queue.removeRepeatableByKey(job.key);
    }
  }

  const existing = await queue.getJob(jobId);
  if (existing) {
    await existing.remove();
  }
}

export async function enqueueImmediateCheck(monitorId: string): Promise<void> {
  const queue = getMonitorQueue();
  await queue.add(
    'check',
    { monitorId },
    {
      jobId: `immediate-${monitorId}-${Date.now()}`,
    }
  );
}
