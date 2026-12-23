import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Clock, Plus, Radio, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, getErrorMessage } from '../lib/api';
import type { OverviewStats, SeriesPoint } from '../types';

const panel = 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950';

function HistoryChart({ title, points, metric, unit, color }: {
  title: string;
  points: SeriesPoint[];
  metric: 'uptimePercent' | 'avgResponseTimeMs';
  unit: '%' | ' ms';
  color: string;
}) {
  const timeLabel = (timestamp: string) =>
    new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <section className={panel + ' min-w-0 p-5'}>
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-slate-500">Last 24 hours</p>
      <div className="mt-5 h-56">
        {points.length === 0 ? (
          <div className="grid h-full place-items-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800">
            No readings in this period.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points}>
              <CartesianGrid vertical={false} stroke="#94a3b833" />
              <XAxis dataKey="timestamp" tickFormatter={timeLabel} minTickGap={24} stroke="#64748b" fontSize={11} />
              <YAxis width={52} domain={unit === '%' ? [0, 100] : [0, 'auto']} tickFormatter={(value) => value + unit} stroke="#64748b" fontSize={11} />
              <Tooltip
                labelFormatter={(value) => new Date(String(value)).toLocaleString()}
                formatter={(value) => [String(value) + unit, title]}
                contentStyle={{ backgroundColor: 'var(--chart-tooltip)', borderRadius: 8 }}
              />
              <Area type="linear" dataKey={metric} stroke={color} fill={color} fillOpacity={0.12} strokeWidth={2} dot={points.length === 1} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

type DashboardData = {
  overview: OverviewStats;
  uptime: SeriesPoint[];
  latency: SeriesPoint[];
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };

    async function load() {
      try {
        const [overview, uptime, latency] = await Promise.all([
          api.get('/api/analytics/overview', options),
          api.get('/api/analytics/uptime?hours=24', options),
          api.get('/api/analytics/response-time?hours=24', options),
        ]);
        setData({
          overview: overview.data.data,
          uptime: uptime.data.data.points,
          latency: latency.data.data.points,
        });
      } catch (err) {
        if (!controller.signal.aborted) setError(getErrorMessage(err));
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt]);

  const overview = data?.overview;
  const cards = overview ? [
    { label: 'Monitors', value: overview.totalMonitors, detail: overview.operational + ' operational / ' + overview.paused + ' paused', icon: Radio },
    { label: 'Endpoints down', value: overview.failed, detail: overview.openIncidents + ' open incidents', icon: TriangleAlert },
    { label: 'Rolling uptime', value: overview.overallUptimePercent == null ? '—' : overview.overallUptimePercent.toFixed(2) + '%', detail: 'Average across checked monitors', icon: Activity },
    { label: 'Latest latency', value: overview.averageResponseTimeMs == null ? '—' : overview.averageResponseTimeMs + ' ms', detail: 'Average of latest timings', icon: Clock },
  ] : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monitoring overview</h1>
          <p className="mt-1 text-sm text-slate-500">Endpoint health, response times, and recent incidents.</p>
        </div>
        <Link to="/monitors?new=1" className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
          <Plus className="size-4" /> Add monitor
        </Link>
      </header>

      {error ? (
        <div className={panel + ' flex flex-wrap items-center justify-between gap-3 p-5'} role="alert">
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          <button className="text-sm font-semibold underline" onClick={() => { setError(''); setAttempt((value) => value + 1); }}>Try again</button>
        </div>
      ) : !data ? (
        <p role="status" className="py-6 text-sm text-slate-500">Loading monitoring data…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, value, detail, icon: Icon }) => (
              <section key={label} className={panel + ' p-5'}>
                <h2 className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                  <Icon className="size-4 text-brand-700 dark:text-brand-300" /> {label}
                </h2>
                <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{detail}</p>
              </section>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 text-sm">
            <h2 className="font-semibold">Check history</h2>
            <p className="tabular-nums text-slate-500">{data.uptime.reduce((total, point) => total + (point.checks ?? 0), 0).toLocaleString()} checks in the last 24 hours</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <HistoryChart title="Response time" points={data.latency} metric="avgResponseTimeMs" unit=" ms" color="#0284c7" />
            <HistoryChart title="Uptime" points={data.uptime} metric="uptimePercent" unit="%" color="#0d9488" />
          </div>

          <section className={panel + ' overflow-hidden'}>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <h2 className="font-semibold">Recent incidents</h2>
              <Link to="/incidents" className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
                View incidents <ArrowUpRight className="size-4" />
              </Link>
            </div>
            {data.overview.recentIncidents.length ? (
              <ul className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {data.overview.recentIncidents.map((incident) => (
                  <li key={incident.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <p className="font-medium">{incident.monitor?.name ?? 'Unknown service'}</p>
                      <time dateTime={incident.startedAt} className="text-xs text-slate-500">{new Date(incident.startedAt).toLocaleString()}</time>
                    </div>
                    <span className={incident.status === 'OPEN' ? 'text-rose-600 dark:text-rose-400' : 'text-brand-700 dark:text-brand-300'}>
                      {incident.status === 'OPEN' ? 'Ongoing' : 'Resolved'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-slate-200 p-5 text-sm text-slate-500 dark:border-slate-800">No incidents recorded.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
