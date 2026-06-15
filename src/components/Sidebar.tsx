import { NavLink, useLocation } from 'react-router-dom';
import {
  Wheat,
  FlaskConical,
  LayoutGrid,
  Wine,
  BookOpen,
  AlertTriangle,
} from 'lucide-react';
import { useBrewStore } from '@/store';

const navItems = [
  { path: '/input', label: '投料录入', icon: Wheat },
  { path: '/fermentation', label: '发酵调控', icon: FlaskConical },
  { path: '/dashboard', label: '醪温看板', icon: LayoutGrid },
  { path: '/aging', label: '勾调陈酿', icon: Wine },
  { path: '/recipes', label: '配方库', icon: BookOpen },
];

export default function Sidebar() {
  const location = useLocation();
  const activeAlerts = useBrewStore((s) => s.activeAlerts);

  return (
    <aside className="w-60 h-screen fixed left-0 top-0 flex flex-col bg-brew-surface border-r border-brew-border z-50">
      <div className="px-5 py-6 border-b border-brew-border">
        <h1 className="font-serif text-xl font-bold text-brew-heading leading-tight">
          黄酒酿造
        </h1>
        <p className="text-xs text-brew-muted mt-1">发酵调控与勾调陈酿系统</p>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {navItems.map(({ path, label, icon: Icon }) => {
          const isActive = location.pathname === path;
          const alertCount = path === '/dashboard' ? activeAlerts.length : 0;

          return (
            <NavLink
              key={path}
              to={path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-amber-900/40 text-brew-heading font-medium shadow-inner'
                  : 'text-brew-text hover:bg-brew-card hover:text-brew-heading'
              }`}
            >
              <Icon size={18} className={isActive ? 'text-brew-accent' : 'text-brew-muted'} />
              <span>{label}</span>
              {alertCount > 0 && (
                <span className="ml-auto flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-medium animate-pulse-alert">
                  <AlertTriangle size={10} />
                  {alertCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-brew-border">
        <div className="flex items-center gap-2 text-xs text-brew-muted">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          系统运行中
        </div>
        <p className="text-xs text-brew-muted/50 mt-1">v1.0 · 传统酿造工艺</p>
      </div>
    </aside>
  );
}
