import React from 'react';
import { AppScreen } from '../../types';
import {
  Building2,
  LayoutDashboard,
  PlusCircle,
  FolderKanban,
  Layers,
  Rotate3d,
  Compass,
  FileText,
  Settings,
  LogOut
} from 'lucide-react';

interface AppSidebarProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onLogout: () => void;
  userName: string;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentScreen,
  onNavigate,
  onLogout
}) => {
  const navItems = [
    { id: 'dashboard' as AppScreen, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'setup_plot' as AppScreen, label: 'New Project', icon: PlusCircle },
    { id: 'saved_projects' as AppScreen, label: 'My Projects', icon: FolderKanban },
    { id: 'blueprint_2d' as AppScreen, label: '2D Floor Plan', icon: Layers },
    { id: 'threed' as AppScreen, label: '3D Visualization', icon: Rotate3d },
    { id: 'vastu_analysis' as AppScreen, label: 'Vastu Guide', icon: Compass },
    { id: 'reports' as AppScreen, label: 'Reports', icon: FileText },
    { id: 'settings' as AppScreen, label: 'Settings', icon: Settings }
  ];

  return (
    <aside className="w-56 bg-slate-900 border-r border-slate-800/90 flex flex-col h-full shrink-0 select-none z-20">
      {/* Brand Header matching Archimate AI reference screenshot */}
      <div className="px-4 py-4 border-b border-slate-800/80 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/30">
          <Building2 className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="font-bold text-white text-sm tracking-tight block leading-tight">
            Vastu Planner
          </span>
          <span className="text-[10px] text-emerald-400 font-mono block truncate font-medium">
            AI Architectural BIM
          </span>
        </div>
      </div>

      {/* Nav Menu Items */}
      <nav className="flex-1 p-2.5 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            currentScreen === item.id ||
            (item.id === 'setup_plot' &&
              ['setup_plot', 'setup_requirements', 'setup_advanced'].includes(currentScreen)) ||
            (item.id === 'vastu_analysis' && currentScreen === 'room_analysis');

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all text-left ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User Profile Card & Hotkeys Bar at bottom matching reference screenshot */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/70">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              S
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                Sahana C J
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate">
                Final-Year BCA
              </div>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-md transition-colors shrink-0"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Hotkey hint bar matching screenshot bottom */}
        <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
            Keys: 1-7 · C · ?
          </span>
        </div>
      </div>
    </aside>
  );
};
