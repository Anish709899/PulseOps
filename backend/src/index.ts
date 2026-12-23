import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { closeRedisConnection } from './queues/connection';

async function bootstrap() {
  const app = createApp();

  const server = app.listen(env.API_PORT, () => {
    console.log(`PulseOps API listening on port ${env.API_PORT}`);
    console.log(`Swagger docs: ${env.API_URL}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down...`);
    server.close();
    await prisma.$disconnect();
    await closeRedisConnection();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('Failed to start API:', error);
  process.exit(1);
});
