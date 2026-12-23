import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  LayoutDashboard,
  Moon,
  Settings,
  Sun,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/monitors', label: 'Monitors', icon: Radio },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <aside className="flex flex-col border-b md:h-full md:w-60 md:border-r md:border-b-0 border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight">PulseOps</div>
          <div className="text-xs text-slate-500">API Monitoring</div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-1 px-3 pb-3 md:flex-1 md:flex-col">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-3 py-2 md:block md:space-y-3 md:p-4 dark:border-slate-800">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center md:w-full gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        <div className="flex items-center gap-2 rounded-lg px-3 py-2 md:block md:bg-slate-50 md:py-3 md:dark:bg-slate-900">
          <div className="truncate text-sm font-medium">{user?.name}</div>
          <div className="hidden truncate text-xs text-slate-500 md:block">{user?.email}</div>
          <button
            type="button"
            onClick={logout}
            className="md:mt-2 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}
