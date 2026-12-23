import { MonitorStatus } from '@prisma/client';

jest.mock('../src/config/prisma', () => ({
  prisma: {
    monitor: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    checkResult: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

jest.mock('../src/services/httpCheck.service', () => ({
  runHttpCheck: jest.fn(),
}));

jest.mock('../src/services/incident.service', () => ({
  openIncidentIfNeeded: jest.fn(),
  resolveOpenIncident: jest.fn(),
}));

import { prisma } from '../src/config/prisma';
import { runHttpCheck } from '../src/services/httpCheck.service';
import { openIncidentIfNeeded, resolveOpenIncident } from '../src/services/incident.service';
import { processMonitorCheck } from '../src/services/checkProcessor.service';

const mockedPrisma = prisma as unknown as {
  monitor: { findUnique: jest.Mock; update: jest.Mock };
  checkResult: { create: jest.Mock; findMany: jest.Mock };
};

describe('processMonitorCheck', () => {
  const baseMonitor = {
    id: 'mon_1',
    userId: 'user_1',
    name: 'API',
    url: 'https://example.com/health',
    method: 'GET',
    timeoutMs: 5000,
    expectedStatusCode: 200,
    isPaused: false,
    consecutiveFails: 0,
    status: MonitorStatus.UP,
    user: { id: 'user_1', email: 'dev@example.com' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedPrisma.checkResult.findMany.mockResolvedValue([{ isUp: true }]);
    mockedPrisma.monitor.update.mockResolvedValue({});
    mockedPrisma.checkResult.create.mockResolvedValue({});
  });

  it('skips paused monitors', async () => {
    mockedPrisma.monitor.findUnique.mockResolvedValue({ ...baseMonitor, isPaused: true });
    const result = await processMonitorCheck('mon_1');
    expect(result).toEqual({ skipped: true });
    expect(runHttpCheck).not.toHaveBeenCalled();
  });

  it('records successful health checks and resolves incidents', async () => {
    mockedPrisma.monitor.findUnique.mockResolvedValue(baseMonitor);
    (runHttpCheck as jest.Mock).mockResolvedValue({
      isUp: true,
      statusCode: 200,
      responseTimeMs: 42,
      errorMessage: null,
    });

    const result = await processMonitorCheck('mon_1');

    expect(result.isUp).toBe(true);
    expect(result.consecutiveFails).toBe(0);
    expect(resolveOpenIncident).toHaveBeenCalled();
    expect(openIncidentIfNeeded).not.toHaveBeenCalled();
  });

  it('opens an incident after three consecutive failures', async () => {
    mockedPrisma.monitor.findUnique.mockResolvedValue({
      ...baseMonitor,
      consecutiveFails: 2,
      status: MonitorStatus.PENDING,
    });
    (runHttpCheck as jest.Mock).mockResolvedValue({
      isUp: false,
      statusCode: 500,
      responseTimeMs: 120,
      errorMessage: 'Expected status 200, got 500',
    });

    const result = await processMonitorCheck('mon_1');

    expect(result.consecutiveFails).toBe(3);
    expect(openIncidentIfNeeded).toHaveBeenCalledWith(
      expect.objectContaining({
        monitorId: 'mon_1',
        failureCount: 3,
      })
    );
  });

  it('does not open an incident before the third failure', async () => {
    mockedPrisma.monitor.findUnique.mockResolvedValue({
      ...baseMonitor,
      consecutiveFails: 1,
    });
    (runHttpCheck as jest.Mock).mockResolvedValue({
      isUp: false,
      statusCode: null,
      responseTimeMs: 5000,
      errorMessage: 'timeout',
    });

    const result = await processMonitorCheck('mon_1');

    expect(result.consecutiveFails).toBe(2);
    expect(openIncidentIfNeeded).not.toHaveBeenCalled();
  });
});
