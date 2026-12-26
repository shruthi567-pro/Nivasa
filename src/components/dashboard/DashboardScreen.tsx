import React, { useState, useMemo } from 'react';
import { Project, AppScreen, FacingDirection } from '../../types';
import {
  Plus,
  Search,
  Building2,
  FolderKanban,
  Compass,
  FileText,
  Eye,
  Edit3,
  Copy,
  Trash2,
  Layers,
  CheckCircle2,
  Box,
  Sparkles,
  ArrowRight,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { APP_IMAGES, resolveProjectImage } from '../../assets/projectImages';
import { calculateVastuAudit } from '../../services/vastuEngine';

interface DashboardScreenProps {
  userName: string;
  projects: Project[];
  onSelectProject: (id: string) => void;
  onDuplicateProject?: (id: string) => void;
  onDeleteProject?: (id: string) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  userName,
  projects,
  onSelectProject,
  onDuplicateProject,
  onDeleteProject,
  onNavigate
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [facingFilter, setFacingFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  // Interactive metrics calculation
  const metrics = useMemo(() => {
    if (projects.length === 0) {
      return { totalProjects: 0, avgVastu: 0, totalArea: 0 };
    }
    const totalArea = projects.reduce((acc, p) => {
      const carpet = p.floors.reduce(
        (sum, fl) => sum + fl.rooms.reduce((rSum, r) => rSum + r.width * r.height, 0),
        0
      );
      return acc + carpet;
    }, 0);

    const vastuScores = projects.map((p) => calculateVastuAudit(p).overallScore);
    const avgVastu = Math.round(
      vastuScores.reduce((acc, s) => acc + s, 0) / (vastuScores.length || 1)
    );

    return {
      totalProjects: projects.length,
      avgVastu,
      totalArea: Math.round(totalArea)
    };
  }, [projects]);

  // Filtered projects
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.notes && p.notes.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesFacing =
        facingFilter === 'all' || p.plot.facing.toUpperCase() === facingFilter.toUpperCase();

      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'duplex' && (p.houseLayoutType === 'duplex' || p.bhkType?.includes('Duplex'))) ||
        (typeFilter === 'villa' && (p.houseLayoutType === 'triplex_villa' || p.bhkType?.includes('Villa'))) ||
        (typeFilter === 'standard' && p.houseLayoutType === 'standard');

      return matchesSearch && matchesFacing && matchesType;
    });
  }, [projects, searchQuery, facingFilter, typeFilter]);

  const projectToDelete = projects.find((p) => p.id === deleteConfirmId);

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-7 architect-canvas-bg font-sans bg-slate-50">
      {/* Top Greeting Header & Quick Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {getGreeting()} — Welcome to Nivasa Architectural House Planner
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            AI-Powered Architectural House Planner · 8-Direction Vastu Compliance · 3D BIM Visualization
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, owner, dimensions..."
              className="bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 w-48 md:w-64 shadow-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            onClick={() => onNavigate('setup_plot')}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all hover:shadow active:scale-95 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Project</span>
          </button>
        </div>
      </div>

      {/* Interactive Quick Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setFacingFilter('all');
            setTypeFilter('all');
            setSearchQuery('');
          }}
          className="p-3.5 rounded-xl bg-white border border-slate-200/90 shadow-sm hover:shadow hover:border-emerald-400 text-left transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Active Plans</span>
            <FolderKanban className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono mt-1">
            {metrics.totalProjects}
          </div>
          <span className="text-[10px] text-emerald-700 font-medium">Click to show all</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vastu_analysis')}
          className="p-3.5 rounded-xl bg-white border border-slate-200/90 shadow-sm hover:shadow hover:border-amber-400 text-left transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Average Vastu Score</span>
            <Compass className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono mt-1 flex items-baseline gap-1.5">
            <span>{metrics.avgVastu}%</span>
            <span className="text-[10px] font-sans font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              High Positive
            </span>
          </div>
          <span className="text-[10px] text-slate-400">View 8-Direction Matrix →</span>
        </button>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200/90 shadow-sm text-left">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Total Floor Area</span>
            <Layers className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono mt-1">
            {metrics.totalArea.toLocaleString()} <span className="text-xs font-normal text-slate-500">sq.ft</span>
          </div>
          <span className="text-[10px] text-slate-400">Combined Carpet Area</span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('threed')}
          className="p-3.5 rounded-xl bg-white border border-slate-200/90 shadow-sm hover:shadow hover:border-indigo-400 text-left transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">3D BIM Visualization</span>
            <Box className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono mt-1 flex items-baseline gap-1.5">
            <span>100% Ready</span>
            <span className="text-[10px] font-sans font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
              Level-2 BIM
            </span>
          </div>
          <span className="text-[10px] text-indigo-600 font-medium">Open 360° Studio →</span>
        </button>
      </div>

      {/* 4 Feature Action Cards matching Archimate AI reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Create New Plan */}
        <div
          onClick={() => onNavigate('setup_plot')}
          className="bg-white border border-emerald-200/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-emerald-500 transition-all cursor-pointer group"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 mb-3 group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <span>Create New Plan</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </h3>
            <p className="text-xs text-slate-500 mt-1">Design your home with Vastu &amp; Setbacks</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('setup_plot');
            }}
            className="mt-4 w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors text-center shadow-sm"
          >
            Select Plot Details
          </button>
        </div>

        {/* 2. My Projects */}
        <div
          onClick={() => onNavigate('saved_projects')}
          className="bg-white border border-blue-200/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-blue-500 transition-all cursor-pointer group"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 mb-3 group-hover:scale-105 transition-transform">
              <FolderKanban className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <span>My Projects</span>
              <ArrowRight className="w-3.5 h-3.5 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </h3>
            <p className="text-xs text-slate-500 mt-1">View, edit, duplicate and rename saved plans</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('saved_projects');
            }}
            className="mt-4 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors text-center shadow-sm"
          >
            View Projects ({projects.length})
          </button>
        </div>

        {/* 3. Vastu Knowledge */}
        <div
          onClick={() => onNavigate('vastu_analysis')}
          className="bg-white border border-amber-200/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-amber-500 transition-all cursor-pointer group"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-600/20 mb-3 group-hover:scale-105 transition-transform">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <span>Vastu Knowledge</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </h3>
            <p className="text-xs text-slate-500 mt-1">Explore 8-direction Vedic room alignment</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('vastu_analysis');
            }}
            className="mt-4 w-full py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg transition-colors text-center shadow-sm"
          >
            Explore Guidelines
          </button>
        </div>

        {/* 4. Reports */}
        <div
          onClick={() => onNavigate('reports')}
          className="bg-white border border-teal-200/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-teal-500 transition-all cursor-pointer group"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-md shadow-teal-600/20 mb-3 group-hover:scale-105 transition-transform">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <span>Reports</span>
              <ArrowRight className="w-3.5 h-3.5 text-teal-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </h3>
            <p className="text-xs text-slate-500 mt-1">Download 4-page architectural dossiers</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('reports');
            }}
            className="mt-4 w-full py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg transition-colors text-center shadow-sm"
          >
            Generate Report
          </button>
        </div>
      </div>

      {/* Interactive Filter Pills for Recent Projects */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-900">Recent Residential Projects</h2>
          <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            {filteredProjects.length}
          </span>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
            {[
              { id: 'all', label: 'All Facing' },
              { id: 'E', label: 'East' },
              { id: 'N', label: 'North' },
              { id: 'W', label: 'West' },
              { id: 'S', label: 'South' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFacingFilter(f.id)}
                className={`px-2 py-1 rounded text-xs font-semibold transition-colors ${
                  facingFilter === f.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
            {[
              { id: 'all', label: 'All Types' },
              { id: 'duplex', label: 'Duplex' },
              { id: 'villa', label: 'Villa' },
              { id: 'standard', label: 'Standard' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-2 py-1 rounded text-xs font-semibold transition-colors ${
                  typeFilter === t.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(facingFilter !== 'all' || typeFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFacingFilter('all');
                setTypeFilter('all');
                setSearchQuery('');
              }}
              className="px-2 py-1 rounded text-xs text-rose-600 hover:bg-rose-50 font-medium transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Recent Projects Grid (2-Column Cards matching Reference Screenshot) */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-sm">No Projects Match Your Filter</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your search query or direction filter, or create a brand new house design.
          </p>
          <button
            type="button"
            onClick={() => {
              setFacingFilter('all');
              setTypeFilter('all');
              setSearchQuery('');
            }}
            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
          {filteredProjects.map((proj) => {
            const vastuAudit = calculateVastuAudit(proj);
            const totalBeds = proj.floors.reduce(
              (sum, fl) => sum + fl.rooms.filter((r) => r.category.includes('bedroom')).length,
              0
            );
            const totalBaths = proj.floors.reduce(
              (sum, fl) =>
                sum +
                fl.rooms.filter(
                  (r) =>
                    r.category.includes('bathroom') ||
                    r.category.includes('toilet') ||
                    r.category.includes('powder')
                ).length,
              0
            );
            const specsLine =
              proj.notes ||
              `${proj.floors.length} Floor${proj.floors.length > 1 ? 's' : ''} | ${
                totalBeds || (proj.bhkType ? proj.bhkType.replace(/BHK/i, '') : 3)
              } BHK | ${totalBaths || 2} Baths`;

            return (
              <div
                key={proj.id}
                className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Realistic 3D House Preview Image (Clickable to open 3D) */}
                  <div
                    onClick={() => {
                      onSelectProject(proj.id);
                      onNavigate('threed');
                    }}
                    className="h-52 w-full relative overflow-hidden bg-slate-100 cursor-pointer"
                    title="Click to explore in 360° 3D BIM Studio"
                  >
                    <img
                      src={resolveProjectImage(proj.thumbnailUrl)}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== APP_IMAGES.modernHousePlan && !target.dataset.fallback) {
                          target.dataset.fallback = 'true';
                          target.src = '/images/modern_house_plan_3d.jpg';
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    {/* Plot Dimension & Facing Badge */}
                    <div className="absolute top-3 right-3 bg-slate-900/90 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[11px] font-mono text-white font-bold border border-slate-700 shadow-lg flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>{proj.plot.width}&apos; × {proj.plot.length}&apos; · {proj.plot.facing}</span>
                    </div>

                    {/* Vastu Score Pill */}
                    <div className="absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur-sm px-2 py-0.5 rounded-md text-[10.5px] font-mono text-emerald-300 font-bold border border-slate-700 shadow">
                      Vastu {vastuAudit.overallScore}% · Grade {vastuAudit.grade}
                    </div>

                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                      <span className="bg-white/95 text-slate-950 text-xs font-bold px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-1.5">
                        <Box className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Open 3D BIM View</span>
                      </span>
                    </div>
                  </div>

                  {/* Title & Metadata */}
                  <div className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        onClick={() => {
                          onSelectProject(proj.id);
                          onNavigate('blueprint_2d');
                        }}
                        className="font-bold text-slate-900 text-sm tracking-tight truncate cursor-pointer hover:text-emerald-700"
                        title={proj.title}
                      >
                        {proj.title}
                      </h3>
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase shrink-0">
                        {proj.houseLayoutType === 'duplex'
                          ? 'Duplex'
                          : proj.houseLayoutType === 'triplex_villa'
                            ? 'Villa'
                            : 'Standard'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-mono">{specsLine}</p>
                  </div>
                </div>

                {/* Interactive Multi-Action Bar */}
                <div className="p-4 pt-1 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('blueprint_2d');
                      }}
                      className="py-2 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg font-semibold transition-colors text-center flex items-center justify-center gap-1.5 shadow-sm"
                      title="Edit 2D CAD Blueprint & Move Rooms"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit 2D Plan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('threed');
                      }}
                      className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg font-semibold transition-colors text-center flex items-center justify-center gap-1.5 shadow-sm"
                      title="Explore in 360° Interactive 3D BIM Cutaway"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      <span>3D BIM View</span>
                    </button>
                  </div>

                  {/* Secondary Quick Action Links */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          onNavigate('vastu_analysis');
                        }}
                        className="hover:text-emerald-700 font-medium flex items-center gap-1"
                      >
                        <Compass className="w-3 h-3 text-amber-600" />
                        <span>Vastu Audit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          onNavigate('reports');
                        }}
                        className="hover:text-teal-700 font-medium flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3 text-teal-600" />
                        <span>Report</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {onDuplicateProject && (
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj.id)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Duplicate Project"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteProject && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(proj.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && projectToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-slate-900 border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm">Delete Project?</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-900">&quot;{projectToDelete.title}&quot;</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteProject) onDeleteProject(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
