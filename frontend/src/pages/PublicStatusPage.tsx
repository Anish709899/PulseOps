import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { PublicStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export function PublicStatusPage() {
  const { slug } = useParams();
  const [data, setData] = useState<PublicStatus | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/api/public/status/${slug}`);
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
    void load();
  }, [slug]);

  const overallLabel =
    data?.services.length === 0
      ? 'No services are being monitored'
      : data?.services.every((service) => service.status === 'PENDING')
        ? 'Waiting for health checks'
        : data?.overall === 'operational'
          ? 'All systems operational'
      : data?.overall === 'degraded'
        ? 'Partial degradation'
        : 'Major outage';

  const overallColor =
    data?.overall === 'operational'
      ? 'text-emerald-600'
      : data?.overall === 'degraded'
        ? 'text-amber-600'
        : 'text-rose-600';

  return (
    <div className="min-h-screen bg-grid">
      <div className="absolute inset-0 bg-gradient-to-b from-brand-50/80 to-slate-50 dark:from-brand-950/30 dark:to-surface-950" />
      <div className="relative mx-auto max-w-3xl px-4 py-12">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm text-slate-500">PulseOps Status</div>
            <h1 className="text-2xl font-bold">{data?.organization ?? 'Status page'}</h1>
          </div>
        </div>

        {!data && !error && <p role="status" className="text-sm text-slate-500">Loading service status...</p>}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}

        {data && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
              <div className={`text-lg font-semibold ${overallColor}`}>{overallLabel}</div>
            </div>

            {data.services.length > 0 && <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-sm dark:border-slate-800 dark:bg-slate-950/90">
              {data.services.map((service) => (
                <div
                  key={service.name}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0 dark:border-slate-800"
                >
                  <div>
                    <div className="font-medium">{service.name}</div>
                    <div className="text-xs text-slate-500">
                      {service.lastCheckedAt ? service.uptimePercent.toFixed(2) + '% uptime' : 'Awaiting first check'}
                      {service.lastResponseTimeMs != null
                        ? ` · ${service.lastResponseTimeMs} ms`
                        : ''}
                    </div>
                  </div>
                  <StatusBadge status={service.status} />
                </div>
              ))}
            </div>}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800 dark:bg-slate-950/90">
                <h2 className="text-sm font-semibold">Active incidents</h2>
                <div className="mt-3 space-y-3">
                  {data.activeIncidents.length === 0 ? (
                    <p className="text-sm text-slate-500">None</p>
                  ) : (
                    data.activeIncidents.map((incident, idx) => (
                      <div key={`${incident.service}-${idx}`} className="text-sm">
                        <div className="font-medium">{incident.service}</div>
                        <div className="text-xs text-slate-500">{incident.summary}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800 dark:bg-slate-950/90">
                <h2 className="text-sm font-semibold">Recently resolved</h2>
                <div className="mt-3 space-y-3">
                  {data.resolvedIncidents.length === 0 ? (
                    <p className="text-sm text-slate-500">None</p>
                  ) : (
                    data.resolvedIncidents.map((incident, idx) => (
                      <div key={`${incident.service}-${idx}`} className="text-sm">
                        <div className="font-medium">{incident.service}</div>
                        <div className="text-xs text-slate-500">
                          Downtime {incident.downtimeSeconds ?? 0}s
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
