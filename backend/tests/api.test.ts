import request from 'supertest';

jest.mock('../src/config/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn(), create: jest.fn() },
    monitor: { create: jest.fn(), findFirst: jest.fn() },
    checkResult: { findMany: jest.fn() },
  },
}));

jest.mock('../src/queues/monitor.queue', () => ({
  scheduleMonitorCheck: jest.fn(),
  enqueueImmediateCheck: jest.fn(),
}));

jest.mock('../src/utils/ssrf', () => ({
  assertSafeMonitorUrl: jest.fn(),
}));

import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { signToken } from '../src/middleware/auth';
import { enqueueImmediateCheck, scheduleMonitorCheck } from '../src/queues/monitor.queue';

const app = createApp();
const user = {
  id: 'user-1',
  name: 'Dev Example',
  email: 'dev@example.com',
  statusSlug: 'dev-example',
  createdAt: new Date(),
};
const authorization = 'Bearer ' + signToken({ userId: user.id, email: user.email });

it('registers and logs in with a hashed password', async () => {
  const password = 'a-long-test-password-42';
  const findUser = jest.mocked(prisma.user.findUnique);
  findUser.mockResolvedValueOnce(null);
  jest.mocked(prisma.user.create).mockResolvedValueOnce(user as Awaited<ReturnType<typeof prisma.user.create>>);

  const registered = await request(app).post('/api/auth/register').send({
    name: user.name,
    email: user.email,
    password,
  });

  expect(registered.status).toBe(201);
  expect(registered.body.data.user).not.toHaveProperty('passwordHash');
  const passwordHash = jest.mocked(prisma.user.create).mock.calls[0][0].data.passwordHash;
  expect(passwordHash).not.toBe(password);
  findUser.mockResolvedValue({ ...user, passwordHash, updatedAt: new Date() });

  const loggedIn = await request(app).post('/api/auth/login').send({ email: user.email, password });
  expect(loggedIn.status).toBe(200);
  expect(loggedIn.body.data.token).toEqual(expect.any(String));
  expect((await request(app).post('/api/auth/login').send({
    email: user.email,
    password: 'incorrect-password',
  })).status).toBe(401);
});

it('serves OpenAPI documentation for monitor and public status endpoints', async () => {
  const response = await request(app).get('/api/docs.json');
  expect(response.status).toBe(200);
  expect(response.body.paths['/api/monitors'].post.requestBody.required).toBe(true);
  expect(response.body.paths['/api/public/status/{slug}'].get.security).toEqual([]);
});

it('requires authentication for monitor access', async () => {
  expect((await request(app).get('/api/monitors')).status).toBe(401);
});

it('creates a monitor for the signed-in user and schedules both checks', async () => {
  const monitor = { id: 'monitor-1', intervalSec: 60 };
  jest.mocked(prisma.monitor.create).mockResolvedValue(monitor as Awaited<ReturnType<typeof prisma.monitor.create>>);

  const response = await request(app).post('/api/monitors').set('Authorization', authorization)
    .send({ name: 'Example API', url: 'https://example.com/health' });

  expect(response.status).toBe(201);
  expect(prisma.monitor.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ userId: user.id }),
  }));
  expect(scheduleMonitorCheck).toHaveBeenCalledWith(monitor.id, 60);
  expect(enqueueImmediateCheck).toHaveBeenCalledWith(monitor.id);
});

it('scopes monitor details and filtered response times to the signed-in user', async () => {
  jest.mocked(prisma.monitor.findFirst).mockResolvedValue(null);
  jest.mocked(prisma.checkResult.findMany).mockResolvedValue([]);

  const monitorId = 'a94db605-a596-4f86-86f8-9fdbf9fc6c0b';
  const monitor = await request(app).get('/api/monitors/' + monitorId).set('Authorization', authorization);
  expect(monitor.status).toBe(404);
  expect(prisma.monitor.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: monitorId, userId: user.id },
  }));

  const analytics = await request(app).get('/api/analytics/response-time').query({ monitorId })
    .set('Authorization', authorization);
  expect(analytics.status).toBe(200);
  expect(analytics.body.data.points).toEqual([]);
  expect(prisma.checkResult.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ monitorId, monitor: { userId: user.id } }),
  }));
});

it('rejects an invalid analytics window before querying the database', async () => {
  const response = await request(app).get('/api/analytics/response-time?hours=169')
    .set('Authorization', authorization);
  expect(response.status).toBe(400);
  expect(prisma.checkResult.findMany).not.toHaveBeenCalled();
});
