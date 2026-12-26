import React, { useState, useEffect } from 'react';
import { Project, UserProfile, AppScreen } from './types';
import {
  loadAllProjects,
  saveCurrentProject,
  deleteProject,
  getActiveProjectId,
  setActiveProjectId,
  getUserProfile,
  saveUserProfile
} from './services/storage';
import { AppSidebar } from './components/layout/AppSidebar';
import { LoginSignUpScreen } from './components/auth/LoginSignUpScreen';
import { DashboardScreen } from './components/dashboard/DashboardScreen';
import { ProjectSetupStepper } from './components/wizard/ProjectSetupStepper';
import { FloorPlan2DScreen } from './components/blueprint/FloorPlan2DScreen';
import { House3DScreen } from './components/threed/House3DScreen';
import { VastuAnalysisScreen } from './components/vastu/VastuAnalysisScreen';
import { ReportGenerationScreen } from './components/report/ReportGenerationScreen';
import { SavedProjectsScreen } from './components/projects/SavedProjectsScreen';
import { SettingsModal } from './components/modals/SettingsModal';
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { AICopilotDrawer } from './components/ai/AICopilotDrawer';
import { PWAInstallButton } from './components/layout/PWAInstallButton';
import { Bot, Keyboard, LogOut } from 'lucide-react';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveId] = useState<string>('');
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('dashboard');
  const [user, setUser] = useState<UserProfile>(getUserProfile());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(true);

  // Auxiliary overlays
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);

  // Global Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);

      if (e.key === 'Escape') {
        setIsCopilotOpen(false);
        setIsSettingsOpen(false);
        setIsShortcutsOpen(false);
        return;
      }

      if (isInput) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        setIsShortcutsOpen((prev) => !prev);
      } else if (e.key === '1') {
        setCurrentScreen('dashboard');
      } else if (e.key === '2') {
        setCurrentScreen('blueprint_2d');
      } else if (e.key === '3') {
        setCurrentScreen('threed');
      } else if (e.key === '4') {
        setCurrentScreen('vastu_analysis');
      } else if (e.key === '5') {
        setCurrentScreen('setup_plot');
      } else if (e.key === '6') {
        setCurrentScreen('saved_projects');
      } else if (e.key === '7') {
        setCurrentScreen('reports');
      } else if (e.key.toLowerCase() === 'c') {
        setIsCopilotOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === 's') {
        setIsSettingsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initialize projects
  useEffect(() => {
    const loadedProjects = loadAllProjects();
    setProjects(loadedProjects);

    const initialActiveId = getActiveProjectId();
    const found = loadedProjects.find((p) => p.id === initialActiveId);
    if (found) {
      setActiveId(found.id);
    } else if (loadedProjects.length > 0) {
      setActiveId(loadedProjects[0].id);
      setActiveProjectId(loadedProjects[0].id);
    }
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];

  const handleSelectProject = (id: string) => {
    setActiveId(id);
    setActiveProjectId(id);
  };

  const handleUpdateActiveProject = (updated: Project) => {
    saveCurrentProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handlePlanGenerated = (newProj: Project) => {
    saveCurrentProject(newProj);
    setProjects((prev) => [newProj, ...prev]);
    setActiveId(newProj.id);
    setActiveProjectId(newProj.id);
    setCurrentScreen('blueprint_2d');
  };

  const handleDeleteProject = (id: string) => {
    const remaining = deleteProject(id);
    setProjects(remaining);
    if (activeProjectId === id && remaining.length > 0) {
      setActiveId(remaining[0].id);
      setActiveProjectId(remaining[0].id);
    }
  };

  const handleDuplicateProject = (id: string) => {
    const orig = projects.find((p) => p.id === id);
    if (!orig) return;
    const cloned: Project = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `proj-${Date.now()}`,
      title: `${orig.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    saveCurrentProject(cloned);
    setProjects((prev) => [cloned, ...prev]);
    setActiveId(cloned.id);
    setActiveProjectId(cloned.id);
  };

  const handleLoginSuccess = (updatedUser: UserProfile) => {
    setUser(updatedUser);
    saveUserProfile(updatedUser);
    setIsLoggedIn(true);
    setCurrentScreen('dashboard');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentScreen('login');
  };

  // Login / Sign Up Page (Screen 1)
  if (!isLoggedIn || currentScreen === 'login') {
    return (
      <LoginSignUpScreen
        onLoginSuccess={handleLoginSuccess}
        currentUser={user}
      />
    );
  }

  if (!activeProject) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex items-center justify-center text-white text-sm font-sans">
        Initializing NIVASA Vastu Home Planner Engine...
      </div>
    );
  }

  const resolvedUserName =
    !user.name || user.name.toLowerCase().includes('sindhu') ? 'Sahana.C.J' : user.name;

  return (
    <div className="h-screen w-screen flex bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Left Navigation Sidebar */}
      <AppSidebar
        currentScreen={currentScreen}
        onNavigate={(scr) => {
          if (scr === 'settings') {
            setIsSettingsOpen(true);
          } else {
            setCurrentScreen(scr);
          }
        }}
        onLogout={handleLogout}
        userName={resolvedUserName}
      />

      {/* Main Screen Viewport — min-w-0 prevents flex overflow on laptop screens */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
        {/* Top Header Bar */}
        <header className="h-12 bg-slate-900 border-b border-slate-800 px-4 lg:px-5 flex items-center justify-between gap-3 text-xs text-slate-300 shrink-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-white text-sm tracking-tight truncate">
              {currentScreen === 'dashboard' && 'Executive Architectural Dashboard'}
              {currentScreen === 'setup_plot' && 'Project Setup · Plot Orientation, Setbacks & Vastu Mode'}
              {currentScreen === 'setup_requirements' && 'Project Setup · Rooms & Functional Requirements'}
              {currentScreen === 'setup_advanced' && 'Project Setup · Vastu Strategy & Plan Generation'}
              {currentScreen === 'blueprint_2d' && '2D Architectural Blueprint & Vastu CAD'}
              {currentScreen === 'threed' && 'Interactive 3D BIM House & Vastu Compass View'}
              {currentScreen === 'vastu_analysis' && 'Vastu Guide · Vedic Direction & Zoning Architecture'}
              {currentScreen === 'room_analysis' && 'Room-wise Vastu Alignment'}
              {currentScreen === 'reports' && 'Official Architectural & Vastu Report Generation'}
              {currentScreen === 'saved_projects' && 'My Residential Projects'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Active Project Selector */}
            <div className="hidden md:flex items-center gap-1.5 bg-slate-800 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs">
              <span className="text-slate-400">Project:</span>
              <select
                value={activeProject.id}
                onChange={(e) => handleSelectProject(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none max-w-[165px] truncate"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Install App to Device Button */}
            <PWAInstallButton />

            {/* AI Copilot Button matching Archimate AI screenshot */}
            <button
              onClick={() => setIsCopilotOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              title="Open AI House-Planning Copilot"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Copilot</span>
            </button>

            {/* User Avatar Circle matching blue S from screenshot */}
            <div className="flex items-center gap-1.5 pl-1 border-l border-slate-800">
              <div
                className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-sm ring-1 ring-blue-400/30"
                title={resolvedUserName}
              >
                {resolvedUserName.charAt(0).toUpperCase()}
              </div>
              <button
                onClick={handleLogout}
                className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors flex items-center gap-1"
                title="Sign Out / Open Login Page"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden xl:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Dynamic Screen Routing — min-w-0 min-h-0 keeps 2D/3D canvases strictly inside laptop screen */}
        <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden relative">
          {currentScreen === 'dashboard' && (
            <DashboardScreen
              userName={user.name}
              projects={projects}
              onSelectProject={handleSelectProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onNavigate={setCurrentScreen}
            />
          )}

          {(currentScreen === 'setup_plot' ||
            currentScreen === 'setup_requirements' ||
            currentScreen === 'setup_advanced') && (
            <ProjectSetupStepper
              onPlanGenerated={handlePlanGenerated}
              onCancel={() => setCurrentScreen('dashboard')}
            />
          )}

          {currentScreen === 'blueprint_2d' && (
            <FloorPlan2DScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onNavigateTo3D={() => setCurrentScreen('threed')}
              onNavigateToVastu={() => setCurrentScreen('vastu_analysis')}
            />
          )}

          {currentScreen === 'threed' && (
            <House3DScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onNavigateTo2D={() => setCurrentScreen('blueprint_2d')}
            />
          )}

          {(currentScreen === 'vastu_analysis' || currentScreen === 'room_analysis') && (
            <VastuAnalysisScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onOpenCopilot={() => setIsCopilotOpen(true)}
            />
          )}

          {currentScreen === 'reports' && (
            <ReportGenerationScreen
              project={activeProject}
              onNavigate={setCurrentScreen}
              onUpdateProject={handleUpdateActiveProject}
            />
          )}

          {currentScreen === 'saved_projects' && (
            <SavedProjectsScreen
              projects={projects}
              onSelectProject={handleSelectProject}
              onUpdateProject={handleUpdateActiveProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onNavigate={setCurrentScreen}
            />
          )}
        </main>
      </div>

      {/* Floating Action Button for AI Copilot (when closed and not covering canvas inspector) */}
      {!isCopilotOpen && currentScreen !== 'blueprint_2d' && currentScreen !== 'threed' && (
        <button
          onClick={() => setIsCopilotOpen(true)}
          className="fixed bottom-5 right-5 p-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-2xl shadow-emerald-600/40 border border-emerald-400/30 transition-transform hover:scale-105 z-40 flex items-center gap-2 group"
          title="Open AI House-Planning Copilot"
        >
          <Bot className="w-5 h-5" />
          <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 ease-in-out whitespace-nowrap text-xs font-semibold pr-1">
            Vastu AI Copilot
          </span>
        </button>
      )}

      {/* AI Copilot Drawer */}
      <AICopilotDrawer
        project={activeProject}
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={user}
        onUpdateUser={setUser}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Bottom Left Hotkey Hint */}
      {currentScreen !== 'blueprint_2d' && currentScreen !== 'threed' && (
        <button
          onClick={() => setIsShortcutsOpen(true)}
          className="fixed bottom-3 left-56 hidden lg:flex items-center gap-1.5 px-2.5 py-1 bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-white rounded-md text-[10px] font-mono border border-slate-800 shadow-md backdrop-blur transition-colors z-30"
          title="View System Keyboard Shortcuts"
        >
          <Keyboard className="w-3 h-3 text-emerald-400" />
          <span>
            Keys: <strong className="text-white">1-7</strong> · <strong className="text-white">C</strong> ·{' '}
            <strong className="text-white">?</strong>
          </span>
        </button>
      )}
    </div>
  );
}
