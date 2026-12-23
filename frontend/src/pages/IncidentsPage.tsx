import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../lib/api';
import type { Incident } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const query = filter === 'ALL' ? '' : `?status=${filter}`;
        const { data } = await api.get(`/api/incidents${query}`);
        setIncidents(data.data.items);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
    void load();
  }, [filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Incidents</h1>
          <p className="text-sm text-slate-500">Automatic detection after three consecutive failures</p>
        </div>
        <div className="flex gap-2">
          {(['ALL', 'OPEN', 'RESOLVED'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                filter === value
                  ? 'bg-brand-600 text-white'
                  : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
        {incidents.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No incidents match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Resolved</th>
                  <th className="px-4 py-3">Downtime</th>
                  <th className="px-4 py-3">Cause</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-3 font-medium">{incident.monitor?.name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={incident.status === 'OPEN' ? 'DOWN' : 'UP'} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(incident.startedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {incident.downtimeSeconds != null ? `${incident.downtimeSeconds}s` : 'Ongoing'}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                      {incident.rootCause ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
