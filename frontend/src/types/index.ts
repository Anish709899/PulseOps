export type MonitorStatus = 'UP' | 'DOWN' | 'PENDING' | 'PAUSED';
export type IncidentStatus = 'OPEN' | 'RESOLVED';

export interface User {
  id: string;
  name: string;
  email: string;
  statusSlug: string;
  createdAt: string;
}

export interface Monitor {
  id: string;
  name: string;
  url: string;
  method: string;
  intervalSec: number;
  timeoutMs: number;
  expectedStatusCode: number;
  status: MonitorStatus;
  isPaused: boolean;
  consecutiveFails: number;
  lastCheckedAt: string | null;
  lastStatusCode: number | null;
  lastResponseTimeMs: number | null;
  uptimePercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  monitorId: string;
  status: IncidentStatus;
  startedAt: string;
  resolvedAt: string | null;
  downtimeSeconds: number | null;
  failureCount: number;
  rootCause: string | null;
  monitor?: {
    id: string;
    name: string;
    url: string;
    status?: MonitorStatus;
  };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  emailSent: boolean;
  createdAt: string;
}

export interface OverviewStats {
  totalMonitors: number;
  operational: number;
  failed: number;
  paused: number;
  openIncidents: number;
  overallUptimePercent: number | null;
  averageResponseTimeMs: number | null;
  recentIncidents: Incident[];
}

export interface PublicStatus {
  organization: string;
  slug: string;
  overall: 'operational' | 'degraded' | 'major_outage';
  services: Array<{
    name: string;
    status: MonitorStatus;
    uptimePercent: number;
    lastCheckedAt: string | null;
    lastResponseTimeMs: number | null;
  }>;
  activeIncidents: Array<{
    service: string;
    startedAt: string;
    summary: string;
  }>;
  resolvedIncidents: Array<{
    service: string;
    startedAt: string;
    resolvedAt: string | null;
    downtimeSeconds: number | null;
  }>;
}

export interface SeriesPoint {
  timestamp: string;
  uptimePercent?: number;
  avgResponseTimeMs?: number;
  checks?: number;
  samples?: number;
}
