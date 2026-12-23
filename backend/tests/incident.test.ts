import { IncidentStatus, NotificationType } from '@prisma/client';

jest.mock('../src/config/prisma', () => ({
  prisma: {
    incident: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    monitor: { update: jest.fn() },
    notification: { create: jest.fn(), update: jest.fn() },
  },
}));
jest.mock('../src/services/email.service', () => ({ sendEmail: jest.fn() }));

import { prisma } from '../src/config/prisma';
import { sendEmail } from '../src/services/email.service';
import { openIncidentIfNeeded, resolveOpenIncident } from '../src/services/incident.service';

const target = {
  monitorId: 'monitor-1',
  monitorName: 'Store API',
  monitorUrl: 'https://example.com/health',
  userId: 'user-1',
  userEmail: 'dev@example.com',
};
const failure = { ...target, rootCause: 'Unexpected status', failureCount: 3 };
const incident = { id: 'incident-1', startedAt: new Date(Date.now() - 60000), status: IncidentStatus.OPEN };

beforeEach(() => {
  jest.mocked(sendEmail).mockResolvedValue(true);
  jest.mocked(prisma.notification.create).mockResolvedValue({ id: 'notice-1' } as Awaited<ReturnType<typeof prisma.notification.create>>);
});

it('creates an incident, sends email, and saves the delivery result', async () => {
  jest.mocked(prisma.incident.findFirst).mockResolvedValue(null);
  jest.mocked(prisma.incident.create).mockResolvedValue(incident as Awaited<ReturnType<typeof prisma.incident.create>>);

  await expect(openIncidentIfNeeded(failure)).resolves.toMatchObject({ created: true });
  expect(prisma.notification.create).toHaveBeenCalledWith({ data: expect.objectContaining({
    incidentId: incident.id,
    type: NotificationType.INCIDENT_CREATED,
  }) });
  expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: target.userEmail }));
  expect(prisma.notification.update).toHaveBeenCalledWith({
    where: { id: 'notice-1' },
    data: { emailSent: true },
  });
});

it('reuses an existing open incident without sending another alert', async () => {
  jest.mocked(prisma.incident.findFirst).mockResolvedValue(incident as Awaited<ReturnType<typeof prisma.incident.findFirst>>);
  await expect(openIncidentIfNeeded(failure)).resolves.toMatchObject({ created: false });
  expect(prisma.incident.create).not.toHaveBeenCalled();
  expect(sendEmail).not.toHaveBeenCalled();
});

it('records recovery time and downtime and triggers the recovery email', async () => {
  jest.mocked(prisma.incident.findFirst).mockResolvedValue(incident as Awaited<ReturnType<typeof prisma.incident.findFirst>>);
  jest.mocked(prisma.incident.update).mockResolvedValue({
    ...incident, status: IncidentStatus.RESOLVED,
  } as Awaited<ReturnType<typeof prisma.incident.update>>);

  await expect(resolveOpenIncident(target)).resolves.toMatchObject({ resolved: true });
  expect(prisma.incident.update).toHaveBeenCalledWith({
    where: { id: incident.id },
    data: { status: IncidentStatus.RESOLVED, resolvedAt: expect.any(Date), downtimeSeconds: expect.any(Number) },
  });
  expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({
    to: target.userEmail,
    subject: expect.stringContaining('Resolved'),
  }));
});
