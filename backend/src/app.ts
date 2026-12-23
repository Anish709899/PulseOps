import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import analyticsRoutes from './routes/analytics.routes';
import authRoutes from './routes/auth.routes';
import incidentRoutes from './routes/incident.routes';
import monitorRoutes from './routes/monitor.routes';
import notificationRoutes from './routes/notification.routes';
import publicRoutes from './routes/public.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.NODE_ENV === 'production' ? env.APP_URL : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(morgan(env.NODE_ENV === 'test' ? 'tiny' : 'dev'));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many auth attempts, try again later' },
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/health', (_req, res) => {
    res.json({ success: true, service: 'pulseops-api', status: 'ok' });
  });

  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(undefined, { swaggerOptions: { url: '/api/docs.json' } }));

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/monitors', apiLimiter, monitorRoutes);
  app.use('/api/incidents', apiLimiter, incidentRoutes);
  app.use('/api/analytics', apiLimiter, analyticsRoutes);
  app.use('/api/notifications', apiLimiter, notificationRoutes);
  app.use('/api/public', apiLimiter, publicRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
