import { type FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { Monitor } from '../types';
import { StatusBadge } from '../components/StatusBadge';

const intervals = [30, 60, 120, 300, 600, 900, 1800, 3600];

const emptyForm = {
  name: '',
  url: '',
  method: 'GET',
  intervalSec: 60,
  timeoutMs: 10000,
  expectedStatusCode: 200,
};

export function MonitorsPage() {
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const open = searchParams.get('new') === '1' || editingId !== null;
  const [saving, setSaving] = useState(false);

  function closeForm() {
    setEditingId(null);
    setForm(emptyForm);
    setSearchParams({}, { replace: true });
  }
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/api/monitors');
      setMonitors(data.data.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function startEdit(monitor: Monitor) {
    setEditingId(monitor.id);
    setForm({
      name: monitor.name,
      url: monitor.url,
      method: monitor.method,
      intervalSec: monitor.intervalSec,
      timeoutMs: monitor.timeoutMs,
      expectedStatusCode: monitor.expectedStatusCode,
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await api.put(`/api/monitors/${editingId}`, form);
      } else {
        await api.post('/api/monitors', form);
      }
      closeForm();
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this monitor?')) return;
    await changeMonitor(() => api.delete(`/api/monitors/${id}`));
  }

  async function togglePause(monitor: Monitor) {
    const action = monitor.isPaused ? 'resume' : 'pause';
    await changeMonitor(() => api.patch(`/api/monitors/${monitor.id}/${action}`));
  }

  async function changeMonitor(request: () => Promise<unknown>) {
    setError('');
    setSaving(true);
    try {
      await request();
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monitors</h1>
          <p className="text-sm text-slate-500">Add endpoints and control check intervals</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setSearchParams({ new: '1' });
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add monitor
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}

      {open && (
        <form
          onSubmit={onSubmit}
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950 md:grid-cols-2"
        >
          <div>
            <label htmlFor="monitor-name" className="mb-1 block text-sm font-medium">Name</label>
            <input
              required
              id="monitor-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="monitor-url" className="mb-1 block text-sm font-medium">URL</label>
            <input
              required
              type="url"
              id="monitor-url"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://example.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="monitor-method" className="mb-1 block text-sm font-medium">Method</label>
            <select
              id="monitor-method"
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="GET">GET</option>
              <option value="HEAD">HEAD</option>
            </select>
          </div>
          <div>
            <label htmlFor="monitor-intervalSec" className="mb-1 block text-sm font-medium">Interval (seconds)</label>
            <select
              id="monitor-intervalSec"
              value={form.intervalSec}
              onChange={(e) => setForm({ ...form, intervalSec: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {intervals.map((v) => (
                <option key={v} value={v}>
                  {v}s
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="monitor-timeoutMs" className="mb-1 block text-sm font-medium">Timeout (ms)</label>
            <input
              type="number"
              min={1000}
              max={30000}
              id="monitor-timeoutMs"
              value={form.timeoutMs}
              onChange={(e) => setForm({ ...form, timeoutMs: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="monitor-expectedStatusCode" className="mb-1 block text-sm font-medium">Expected status</label>
            <input
              type="number"
              min={100}
              max={599}
              id="monitor-expectedStatusCode"
              value={form.expectedStatusCode}
              onChange={(e) => setForm({ ...form, expectedStatusCode: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="flex gap-2 md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {editingId ? 'Save changes' : 'Create monitor'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading monitors…</p>
        ) : monitors.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No monitors yet. Add your first endpoint.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Latency</th>
                  <th className="px-4 py-3">Uptime</th>
                  <th className="px-4 py-3">Last check</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {monitors.map((monitor) => (
                  <tr key={monitor.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-3 font-medium">{monitor.name}</td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-500">
                      {monitor.url}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={monitor.status} />
                    </td>
                    <td className="px-4 py-3">
                      {monitor.lastResponseTimeMs != null ? `${monitor.lastResponseTimeMs} ms` : '—'}
                    </td>
                    <td className="px-4 py-3">{monitor.lastCheckedAt ? monitor.uptimePercent.toFixed(2) + '%' : 'Pending'}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {monitor.lastCheckedAt
                        ? new Date(monitor.lastCheckedAt).toLocaleString()
                        : 'Never'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void togglePause(monitor)}
                          className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
                          aria-label={`${monitor.isPaused ? 'Resume' : 'Pause'} ${monitor.name}`}
                        >
                          {monitor.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${monitor.name}`}
                          onClick={() => startEdit(monitor)}
                          className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          aria-label={`Delete ${monitor.name}`}
                          onClick={() => void remove(monitor.id)}
                          className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
