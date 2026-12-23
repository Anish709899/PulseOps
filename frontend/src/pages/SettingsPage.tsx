import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, getErrorMessage } from '../lib/api';
import type { NotificationItem } from '../types';

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const statusUrl = `${window.location.origin}/status/${user?.statusSlug}`;

  useEffect(() => {
    async function load() {
      try {
        const { data } = await api.get('/api/notifications?limit=10');
        setNotifications(data.data.items);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500">Account, theme, and public status page</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h2 className="text-sm font-semibold">Account</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Public status slug</dt>
              <dd className="font-mono text-xs">{user?.statusSlug}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h2 className="text-sm font-semibold">Preferences</h2>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Theme</div>
              <div className="text-xs text-slate-500">Current: {theme}</div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white"
            >
              Toggle theme
            </button>
          </div>
          <div className="mt-6">
            <div className="text-sm font-medium">Public status page</div>
            <p className="mt-1 text-xs text-slate-500">
              Anyone with this link can see service names, health, and incident history.
            </p>
            <Link
              to={`/status/${user?.statusSlug}`}
              className="mt-2 inline-block break-all text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
            >
              {statusUrl}
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-sm font-semibold">Recent notifications</h2>
        <div className="mt-4 space-y-3">
          {loading ? (
            <p role="status" className="text-sm text-slate-500">Loading notifications...</p>
          ) : error ? (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          ) : notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-lg border border-slate-100 px-3 py-3 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium">{n.title}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
                <p className="mt-1 text-sm text-slate-500">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
