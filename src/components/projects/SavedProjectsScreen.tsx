import React, { useState } from 'react';
import { Project, AppScreen } from '../../types';
import {
  Plus,
  Edit3,
  Trash2,
  Eye,
  FolderKanban,
  Calendar,
  Copy,
  RotateCw,
  Search,
  Check,
  X,
  AlertTriangle
} from 'lucide-react';
import { APP_IMAGES, resolveProjectImage } from '../../assets/projectImages';
import { generateArchitecturalFloorPlan } from '../../services/blueprintGenerator';
import { calculateVastuAudit } from '../../services/vastuEngine';
import { ShieldCheck, ArrowUpDown, Filter, Sparkles, FileText } from 'lucide-react';

interface SavedProjectsScreenProps {
  projects: Project[];
  onSelectProject: (id: string) => void;
  onUpdateProject?: (project: Project) => void;
  onDuplicateProject?: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const SavedProjectsScreen: React.FC<SavedProjectsScreenProps> = ({
  projects,
  onSelectProject,
  onUpdateProject,
  onDuplicateProject,
  onDeleteProject,
  onNavigate
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [facingFilter, setFacingFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'vastu' | 'area'>('recent');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredProjects = projects
    .filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.plot.facing.toLowerCase().includes(q) ||
        (p.clientName && p.clientName.toLowerCase().includes(q));

      const matchesFacing =
        facingFilter === 'all' ||
        p.plot.facing.toUpperCase() === facingFilter.toUpperCase() ||
        p.plot.facing.toUpperCase().startsWith(facingFilter.toUpperCase());

      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'duplex' && (p.houseLayoutType === 'duplex' || p.floors.length > 1)) ||
        (typeFilter === 'villa' && (p.houseLayoutType === 'triplex_villa' || p.title.toLowerCase().includes('villa'))) ||
        (typeFilter === 'single' && p.floors.length === 1);

      return matchesSearch && matchesFacing && matchesType;
    })
    .sort((a, b) => {
      if (sortBy === 'vastu') {
        const scoreA = calculateVastuAudit(a).overallScore;
        const scoreB = calculateVastuAudit(b).overallScore;
        return scoreB - scoreA;
      }
      if (sortBy === 'area') {
        const areaA = a.plot.width * a.plot.length;
        const areaB = b.plot.width * b.plot.length;
        return areaB - areaA;
      }
      // default: recent
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });

  const handleStartRename = (proj: Project) => {
    setRenamingId(proj.id);
    setNewTitle(proj.title);
  };

  const handleConfirmRename = (proj: Project) => {
    if (!newTitle.trim() || !onUpdateProject) {
      setRenamingId(null);
      return;
    }
    onUpdateProject({
      ...proj,
      title: newTitle.trim(),
      updatedAt: new Date().toISOString()
    });
    setRenamingId(null);
  };

  const handleRegenerate = (proj: Project) => {
    if (!onUpdateProject) return;
    const freshPlan = generateArchitecturalFloorPlan({
      title: proj.title,
      clientName: proj.clientName,
      plot: proj.plot,
      bhkType: ((proj.bhkType as any) || '3BHK') as '1BHK' | '2BHK' | '3BHK' | '4BHK' | 'Villa' | 'Duplex',
      houseLayoutType: proj.houseLayoutType,
      floorPlanStyle: proj.advancedOptions?.floorPlanStyle || 'Modern',
      floorsCount: proj.floors.length,
      includePooja: true,
      includeBalcony: true,
      includeCarPorch: true,
      includeDining: true,
      includeStudy: false,
      vastuMode: proj.vastuMode || 'strict'
    });
    freshPlan.id = proj.id;
    freshPlan.thumbnailUrl = proj.thumbnailUrl;
    freshPlan.createdAt = proj.createdAt;
    freshPlan.updatedAt = new Date().toISOString();
    onUpdateProject(freshPlan);
    onSelectProject(freshPlan.id);
    onNavigate('blueprint_2d');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-950 font-sans space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-emerald-400" />
            <span>My Projects</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
              {filteredProjects.length} of {projects.length}
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Open, edit, duplicate, rename and manage your architectural house plans
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, client, facing..."
              className="bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-48 sm:w-64"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={() => onNavigate('setup_plot')}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Project</span>
          </button>
        </div>
      </div>

      {/* Interactive Quick Filter Pills & Sorting Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 p-3 rounded-xl border border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          {/* Facing Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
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
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  facingFilter === f.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            {[
              { id: 'all', label: 'All Types' },
              { id: 'duplex', label: 'Duplex' },
              { id: 'villa', label: 'Villa' },
              { id: 'single', label: 'Single Storey' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  typeFilter === t.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sort Dropdown */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <span>Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-950 border border-slate-800 text-white rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-emerald-500"
          >
            <option value="recent">Recently Updated</option>
            <option value="vastu">Highest Vastu Score</option>
            <option value="area">Plot Area (sq.ft)</option>
          </select>
        </div>
      </div>

      {/* Projects Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredProjects.length === 0 ? (
          <div className="col-span-full bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
            <FolderKanban className="w-10 h-10 text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">No Projects Match Your Filter</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Try resetting your search query or direction/type filters to view all your plans.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setFacingFilter('all');
                setTypeFilter('all');
              }}
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredProjects.map((proj) => {
            const audit = calculateVastuAudit(proj);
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
                totalBeds || 3
              } BHK | ${totalBaths || 2} Baths`;

            return (
              <div
                key={proj.id}
                className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg hover:border-slate-700 transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* 3D Realistic Thumbnail */}
                  <div className="h-44 w-full relative overflow-hidden bg-slate-950">
                    <img
                      src={resolveProjectImage(proj.thumbnailUrl)}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== APP_IMAGES.villaModern && !target.dataset.fallback) {
                          target.dataset.fallback = 'true';
                          target.src = '/images/villa_modern_3d.jpg';
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute top-2 left-2 bg-emerald-950/90 backdrop-blur px-2 py-0.5 rounded text-[10px] font-mono text-emerald-300 font-bold border border-emerald-700/60 shadow-md flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      <span>{audit.overallScore}% Vastu</span>
                    </div>
                    <div className="absolute top-2 right-2 bg-slate-900/85 backdrop-blur px-2.5 py-0.5 rounded text-[10px] font-mono text-emerald-400 font-bold border border-slate-700 shadow-md">
                      {proj.plot.width}&apos; × {proj.plot.length}&apos; · {proj.plot.facing}
                    </div>
                  </div>

                  <div className="p-4">
                    {/* Title & Rename */}
                    {renamingId === proj.id ? (
                      <div className="flex items-center gap-1.5 mb-1">
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          className="flex-1 bg-slate-950 border border-emerald-500 rounded px-2 py-1 text-xs text-white focus:outline-none"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleConfirmRename(proj);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                        />
                        <button
                          onClick={() => handleConfirmRename(proj)}
                          className="p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                          title="Save Name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setRenamingId(null)}
                          className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-1">
                        <h3
                          onClick={() => handleStartRename(proj)}
                          className="font-bold text-white text-sm truncate hover:text-emerald-400 cursor-pointer"
                          title="Click to rename"
                        >
                          {proj.title}
                        </h3>
                        <button
                          onClick={() => handleStartRename(proj)}
                          className="p-1 text-slate-500 hover:text-slate-300 transition-colors"
                          title="Rename Project"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <p className="text-xs text-slate-400 font-mono mt-1">{specsLine}</p>

                    <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1 font-mono">
                      <Calendar className="w-3 h-3" />
                      <span>
                        Updated {new Date(proj.updatedAt || proj.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons: 2D Edit, 3D View, Vastu, Dossier, Duplicate, Regenerate, Delete */}
                <div className="p-4 pt-0 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('blueprint_2d');
                      }}
                      className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5"
                      title="Open 2D Architectural CAD Floor Plan"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                      <span>2D Plan</span>
                    </button>

                    <button
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('threed');
                      }}
                      className="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                      title="Open 3D BIM Isometric Model"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>3D View</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <button
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('vastu_analysis');
                      }}
                      className="py-1 px-2 bg-slate-950 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 hover:border-slate-700 font-medium transition-colors flex items-center justify-center gap-1"
                      title="Open Vastu Audit Guide"
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      <span>Vastu Guide</span>
                    </button>
                    <button
                      onClick={() => {
                        onSelectProject(proj.id);
                        onNavigate('reports');
                      }}
                      className="py-1 px-2 bg-slate-950 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 hover:border-slate-700 font-medium transition-colors flex items-center justify-center gap-1"
                      title="Open Dossier Report Hub"
                    >
                      <FileText className="w-3 h-3 text-sky-400" />
                      <span>Dossier</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-[11px] text-slate-400">
                    {onDuplicateProject && (
                      <button
                        onClick={() => onDuplicateProject(proj.id)}
                        className="hover:text-emerald-400 transition-colors flex items-center gap-1"
                        title="Duplicate this project"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Duplicate</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleRegenerate(proj)}
                      className="hover:text-sky-400 transition-colors flex items-center gap-1"
                      title="Regenerate room layout while keeping dimensions"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>Regenerate</span>
                    </button>

                    {projects.length > 1 && (
                      <button
                        onClick={() => setDeletingId(proj.id)}
                        className="hover:text-red-400 transition-colors flex items-center gap-1"
                        title="Delete project"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl text-white space-y-4">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-bold text-sm">Delete Project?</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to delete this project? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingId(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteProject(deletingId);
                  setDeletingId(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
