import React from 'react';
import { Project, UserProfile } from '../../types';
import { 
  Building2, Layers, Rotate3d, Compass, FileText, 
  Bot, Settings, User, Sparkles
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'dashboard' | 'blueprint' | 'threed';
  onSelectTab: (tab: 'dashboard' | 'blueprint' | 'threed') => void;
  activeProject: Project;
  projects: Project[];
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
  onOpenCopilot: () => void;
  onOpenVastu: () => void;
  onOpenReport: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  user: UserProfile;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  activeProject,
  projects,
  onSelectProject,
  onOpenNewProject,
  onOpenCopilot,
  onOpenVastu,
  onOpenReport,
  onOpenSettings,
  onOpenAuth,
  user
}) => {
  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/95 backdrop-blur px-6 flex items-center justify-between gap-8 z-30 shrink-0">
      {/* Zone 1: Brand Wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2.5 text-left text-white group"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-600/30">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white group-hover:text-blue-400 transition-colors whitespace-nowrap">
              ArchPlan 3D
            </span>
          </div>
        </button>

        {/* Active Project Dropdown Switcher */}
        <div className="hidden lg:flex items-center ml-2 border-l border-slate-800 pl-3">
          <select
            value={activeProject.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className="bg-slate-800 border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500 max-w-[190px] truncate"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Zone 2: Navigation Links (Clean Single-Line Typography as per Design Constitution) */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
        <button
          onClick={() => onSelectTab('dashboard')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'dashboard' ? 'text-blue-400 font-semibold' : ''
          }`}
        >
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => onSelectTab('blueprint')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'blueprint' ? 'text-blue-400 font-semibold' : ''
          }`}
        >
          <span>2D CAD Blueprint</span>
        </button>

        <button
          onClick={() => onSelectTab('threed')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeTab === 'threed' ? 'text-blue-400 font-semibold' : ''
          }`}
        >
          <span>3D BIM Studio</span>
        </button>

        <button
          onClick={onOpenVastu}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <span>Vastu Audit</span>
        </button>

        <button
          onClick={onOpenReport}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <span>BIM Report</span>
        </button>
      </nav>

      {/* Zone 3: Actions & Profile */}
      <div className="flex items-center gap-3 shrink-0">
        {/* AI Copilot Button */}
        <button
          onClick={onOpenCopilot}
          className="px-3 py-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-400 border border-blue-500/30 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          title="Open AI House-Planning Copilot"
        >
          <Bot className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI Copilot</span>
        </button>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          title="System Preferences"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* User Account / Profile */}
        <button
          onClick={onOpenAuth}
          className="flex items-center gap-2 p-1 pr-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-slate-300 hover:text-white transition-colors"
        >
          <div className="w-6 h-6 rounded-md bg-blue-600/30 text-blue-400 flex items-center justify-center font-bold text-[11px]">
            {user.name.charAt(0)}
          </div>
          <span className="hidden xl:inline text-xs font-medium max-w-[100px] truncate">
            {user.name}
          </span>
        </button>
      </div>
    </header>
  );
};
