import { Job, Worker } from 'bullmq';
import { getRedisConnection } from '../queues/connection';
import { MONITOR_QUEUE_NAME, MonitorJobData } from '../queues/monitor.queue';
import { processMonitorCheck } from '../services/checkProcessor.service';

export function createMonitorWorker() {
  const worker = new Worker<MonitorJobData>(
    MONITOR_QUEUE_NAME,
    async (job: Job<MonitorJobData>) => {
      return processMonitorCheck(job.data.monitorId);
    },
    {
      connection: getRedisConnection(),
      concurrency: 10,
    }
  );

  worker.on('completed', (job) => {
    console.log(`[worker] Check completed for monitor ${job.data.monitorId}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[worker] Check failed for monitor ${job?.data.monitorId}:`, err.message);
  });

  return worker;
}
