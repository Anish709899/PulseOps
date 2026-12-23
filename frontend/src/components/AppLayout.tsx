import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-slate-50 text-slate-900 dark:bg-surface-950 dark:text-slate-100">
      <div className="md:sticky md:top-0 md:h-screen">
        <Sidebar />
      </div>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
