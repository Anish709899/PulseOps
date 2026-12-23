import { prisma } from './config/prisma';
import { closeRedisConnection } from './queues/connection';
import { scheduleMonitorCheck } from './queues/monitor.queue';
import { createMonitorWorker } from './workers/monitor.worker';

async function syncActiveMonitors() {
  const monitors = await prisma.monitor.findMany({
    where: { isPaused: false },
    select: { id: true, intervalSec: true },
  });

  for (const monitor of monitors) {
    await scheduleMonitorCheck(monitor.id, monitor.intervalSec);
  }

  console.log(`[worker] Synced ${monitors.length} active monitors into BullMQ`);
}

async function bootstrap() {
  await syncActiveMonitors();
  const worker = createMonitorWorker();
  console.log('PulseOps monitoring worker started');

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down worker...`);
    await worker.close();
    await prisma.$disconnect();
    await closeRedisConnection();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('Failed to start worker:', error);
  process.exit(1);
});
