import type { MonitorStatus } from '../types';

const styles: Record<MonitorStatus, string> = {
  UP: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30',
  DOWN: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 ring-rose-500/30',
  PENDING: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 ring-amber-500/30',
  PAUSED: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 ring-slate-500/30',
};

export function StatusBadge({ status }: { status: MonitorStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'UP'
            ? 'bg-emerald-500'
            : status === 'DOWN'
              ? 'bg-rose-500'
              : status === 'PENDING'
                ? 'bg-amber-500'
                : 'bg-slate-400'
        }`}
      />
      {status}
    </span>
  );
}
