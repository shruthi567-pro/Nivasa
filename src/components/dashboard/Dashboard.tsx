import React, { useState } from 'react';
import { Project, UserProfile } from '../../types';
import { calculateVastuAudit } from '../../services/vastuEngine';
import { 
  Plus, Building2, Compass, Layers, FileText, 
  Trash2, Rotate3d, Edit3, Calculator, Sparkles, CheckCircle2, ArrowRight
} from 'lucide-react';

interface DashboardProps {
  projects: Project[];
  activeProject: Project;
  user: UserProfile;
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
  onOpenReport: (project: Project) => void;
  onOpenVastu: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onNavigateToTab: (tab: 'blueprint' | 'threed') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  projects,
  activeProject,
  user,
  onSelectProject,
  onOpenNewProject,
  onOpenReport,
  onOpenVastu,
  onDeleteProject,
  onNavigateToTab
}) => {
  // Plot Quick Calculator state
  const [calcW, setCalcW] = useState<number>(30);
  const [calcL, setCalcL] = useState<number>(50);
  const [calcFloors, setCalcFloors] = useState<number>(2);

  // Compute stats across all user projects
  const totalArea = projects.reduce((acc, p) => acc + (p.plot.width * p.plot.length), 0);
  const totalRooms = projects.reduce((acc, p) => acc + p.floors.reduce((fAcc, f) => fAcc + f.rooms.length, 0), 0);
  const avgVastu = Math.round(
    projects.reduce((acc, p) => acc + calculateVastuAudit(p).overallScore, 0) / (projects.length || 1)
  );

  // Quick calc results
  const calcPlotArea = calcW * calcL;
  const calcBuildableFootprint = Math.max(0, (calcW - 6) * (calcL - 8));
  const calcTotalBuiltUp = calcBuildableFootprint * calcFloors;
  const calcEstimatedCost = calcTotalBuiltUp * 2200;

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
      {/* Welcome & Lead Architecture Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950/40 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono font-medium">
            <span>NIVASA — VASTU 2D BLUEPRINT &amp; 3D HOME PLANNER</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white mt-1.5">
            Greetings! Welcome to Your Home Planner
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            A smarter way to shape your home — Vastu-aligned 2D blueprints, multi-floor &amp; Duplex layouts, and interactive 3D visualization.
          </p>
        </div>

        <button
          onClick={onOpenNewProject}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold transition-all shadow-lg shadow-blue-600/25 flex items-center gap-2 self-start md:self-auto shrink-0"
        >
          <Plus className="w-5 h-5" />
          <span>New Residential Project</span>
        </button>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Active Projects</span>
            <Building2 className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono mt-2">
            {projects.length}
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            {totalRooms} Total Planned Rooms
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Total Plotted Site Area</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400 font-mono mt-2">
            {totalArea.toLocaleString()} <span className="text-sm text-slate-400 font-sans">sq.ft</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            Across {projects.length} residential sites
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Avg. Vastu Compliance</span>
            <Compass className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 font-mono mt-2">
            {avgVastu}<span className="text-sm font-normal text-slate-400">/100</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            8-Direction Mandala Verified
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Active Workspace</span>
            <Edit3 className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-base font-bold text-white truncate mt-2" title={activeProject.title}>
            {activeProject.title}
          </div>
          <span className="text-[11px] text-blue-400 font-mono mt-1 block truncate">
            {activeProject.plot.width}' × {activeProject.plot.length}' · {activeProject.plot.facing} Facing
          </span>
        </div>
      </div>

      {/* Main Grid: Projects List + Quick Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Projects List (2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>Residential Projects ({projects.length})</span>
            </h2>
            <button
              onClick={onOpenNewProject}
              className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Plot</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj) => {
              const isCurrent = proj.id === activeProject.id;
              const vastuRes = calculateVastuAudit(proj);
              const totalRoomsInProj = proj.floors.reduce((acc, f) => acc + f.rooms.length, 0);

              return (
                <div
                  key={proj.id}
                  className={`bg-slate-900 border rounded-xl p-4 flex flex-col justify-between transition-all ${
                    isCurrent
                      ? 'border-blue-500/80 ring-1 ring-blue-500/30 shadow-lg shadow-blue-500/5'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    {/* Project Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-white text-sm hover:text-blue-400 cursor-pointer transition-colors" onClick={() => onSelectProject(proj.id)}>
                            {proj.title}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Client: {proj.clientName}
                        </p>
                      </div>

                      {/* Vastu Badge */}
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-mono font-semibold shrink-0">
                        Vastu {vastuRes.overallScore}%
                      </span>
                    </div>

                    {/* Miniature Blueprint Preview Container */}
                    <div
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigateToTab('blueprint');
                      }}
                      className="mt-3 h-28 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-center p-2 cursor-pointer group relative overflow-hidden"
                    >
                      {/* Simple Vector preview of rooms */}
                      <svg className="w-full h-full" viewBox={`0 0 ${proj.plot.width} ${proj.plot.length}`}>
                        <rect x="0" y="0" width={proj.plot.width} height={proj.plot.length} fill="#0d1829" stroke="#1e3a8a" strokeWidth="1" />
                        {proj.floors[0]?.rooms.map((r) => (
                          <rect
                            key={r.id}
                            x={r.x}
                            y={r.y}
                            width={r.width}
                            height={r.height}
                            fill="#1e293b"
                            stroke="#38bdf8"
                            strokeWidth="0.8"
                          />
                        ))}
                      </svg>
                      <div className="absolute inset-0 bg-blue-600/0 group-hover:bg-blue-600/10 transition-colors flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 text-white text-[11px] px-2.5 py-1 rounded shadow transition-opacity">
                          Open in 2D CAD
                        </span>
                      </div>
                    </div>

                    {/* Plot details list */}
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-400">
                      <div>Plot: <strong className="text-slate-200">{proj.plot.width}' × {proj.plot.length}'</strong></div>
                      <div>Facing: <strong className="text-blue-400">{proj.plot.facing} Direction</strong></div>
                      <div>Storeys: <strong className="text-slate-200">{proj.floors.length} Level{proj.floors.length > 1 ? 's' : ''}</strong></div>
                      <div>Rooms: <strong className="text-slate-200">{totalRoomsInProj} Units</strong></div>
                    </div>
                  </div>

                  {/* Action Buttons Row */}
                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-1 text-xs">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onSelectProject(proj.id);
                          onNavigateToTab('blueprint');
                        }}
                        className="px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white rounded-md transition-colors flex items-center gap-1 text-[11px]"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>2D CAD</span>
                      </button>

                      <button
                        onClick={() => {
                          onSelectProject(proj.id);
                          onNavigateToTab('threed');
                        }}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md transition-colors flex items-center gap-1 text-[11px]"
                      >
                        <Rotate3d className="w-3 h-3" />
                        <span>3D View</span>
                      </button>

                      <button
                        onClick={() => onOpenVastu(proj)}
                        className="p-1 hover:bg-slate-800 text-amber-400 rounded transition-colors"
                        title="Vastu Shastra Audit"
                      >
                        <Compass className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => onOpenReport(proj)}
                        className="p-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-colors"
                        title="View & Download PDF Report"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {projects.length > 1 && (
                      <button
                        onClick={() => onDeleteProject(proj.id)}
                        className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Plot Calculator & Quick-Start (1 Col) */}
        <div className="space-y-6">
          {/* Plot Quick Calculator */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
            <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
              <Calculator className="w-4 h-4 text-emerald-400" />
              <span>Plot & Cost Estimator</span>
            </h2>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Frontage (ft)</label>
                  <input
                    type="number"
                    min="15"
                    max="100"
                    value={calcW}
                    onChange={(e) => setCalcW(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Depth (ft)</label>
                  <input
                    type="number"
                    min="20"
                    max="150"
                    value={calcL}
                    onChange={(e) => setCalcL(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Number of Storeys</label>
                <select
                  value={calcFloors}
                  onChange={(e) => setCalcFloors(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-mono"
                >
                  <option value="1">1 Storey (Ground Floor)</option>
                  <option value="2">2 Storeys (G+1 Duplex)</option>
                  <option value="3">3 Storeys (G+2 Triplex)</option>
                </select>
              </div>

              {/* Instant Calculations Box */}
              <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800/80 space-y-2 font-mono text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Gross Plot Area:</span>
                  <strong className="text-white">{calcPlotArea} sq.ft</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Buildable Footprint:</span>
                  <strong className="text-blue-400">{calcBuildableFootprint} sq.ft</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Total Built-Up Area:</span>
                  <strong className="text-emerald-400">{calcTotalBuiltUp} sq.ft</strong>
                </div>
                <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-slate-300">
                  <span>Estimated Budget:</span>
                  <strong className="text-white text-xs font-bold">
                    ₹{calcEstimatedCost.toLocaleString()}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* BCA Final Year Project Highlights Card */}
          <div className="bg-gradient-to-b from-blue-950/30 to-slate-900 border border-blue-900/40 rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-white text-xs flex items-center gap-1.5 mb-2">
              <Sparkles className="w-4 h-4 text-blue-400" />
              <span>Project Architecture Highlights</span>
            </h3>
            <ul className="space-y-2 text-[11px] text-slate-300">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                <span>Procedural 2D CAD drafting with real wall thickness & setbacks</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                <span>Real-time Three.js 3D model extrusion from 2D coordinates</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                <span>Algorithmic Vastu Shastra 8-direction compliance engine</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                <span>Gemini 3.8 Flash AI Copilot for structural & architectural advice</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                <span>Client-ready PDF blueprint & area schedule downloads</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
