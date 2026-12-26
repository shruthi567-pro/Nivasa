import React, { useState, useMemo } from 'react';
import {
  Project,
  VastuPlanningMode,
  FacingDirection,
  VastuZoneScore,
  VastuRoomEvaluation
} from '../../types';
import {
  calculateVastuAudit,
  autoArrangeProjectForVastu,
  COMPASS_LABELS
} from '../../services/vastuEngine';
import { formatArchitecturalRoomName } from '../blueprint/BlueprintCanvas';
import {
  Compass,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Layers,
  ArrowRight,
  Info,
  Sliders,
  Search,
  X,
  Filter,
  Check
} from 'lucide-react';

interface VastuAnalysisScreenProps {
  project: Project;
  onUpdateProject?: (project: Project) => void;
  onOpenCopilot: () => void;
}

type VastuTab =
  | 'dashboard'
  | 'direction_analysis'
  | 'room_analysis'
  | 'floor_analysis'
  | 'suggestions';

export const VastuAnalysisScreen: React.FC<VastuAnalysisScreenProps> = ({
  project,
  onUpdateProject,
  onOpenCopilot
}) => {
  const [activeTab, setActiveTab] = useState<VastuTab>('dashboard');
  const [selectedFloorFilter, setSelectedFloorFilter] = useState<number | 'all'>('all');
  const [selectedDirection, setSelectedDirection] = useState<FacingDirection | 'all'>('all');
  const [roomStatusFilter, setRoomStatusFilter] = useState<'all' | 'compliant' | 'partial' | 'non_compliant'>('all');
  const [roomSearchQuery, setRoomSearchQuery] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const audit = calculateVastuAudit(
    project,
    selectedFloorFilter === 'all' ? undefined : selectedFloorFilter
  );

  const handleSetPlanningMode = (mode: VastuPlanningMode) => {
    if (!onUpdateProject) return;
    onUpdateProject({
      ...project,
      vastuMode: mode
    });
    setToastMessage(`Planning mode switched to ${mode.toUpperCase()} Vastu.`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleChangePlotFacing = (facing: FacingDirection) => {
    if (!onUpdateProject) return;
    onUpdateProject({
      ...project,
      plot: {
        ...project.plot,
        facing
      }
    });
    setToastMessage(`Plot facing re-oriented to ${COMPASS_LABELS[facing]} (${facing}).`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggleCriterionOverride = (criterionId: string) => {
    if (!onUpdateProject) return;
    const existing = new Set(project.overriddenCriterionIds || []);
    if (existing.has(criterionId)) existing.delete(criterionId);
    else existing.add(criterionId);
    onUpdateProject({
      ...project,
      overriddenCriterionIds: Array.from(existing)
    });
  };

  const handleToggleRoomOverride = (roomId: string, floorNum: number) => {
    if (!onUpdateProject) return;
    const updatedFloors = project.floors.map(fl => {
      if (fl.floorNumber !== floorNum) return fl;
      return {
        ...fl,
        rooms: fl.rooms.map(rm =>
          rm.id === roomId ? { ...rm, vastuOverride: !rm.vastuOverride } : rm
        )
      };
    });
    onUpdateProject({ ...project, floors: updatedFloors });
  };

  const handleMoveRoomToIdealZone = (roomId: string, floorNum: number, targetX: number, targetY: number) => {
    if (!onUpdateProject) return;
    const updatedFloors = project.floors.map(fl => {
      if (fl.floorNumber !== floorNum) return fl;
      return {
        ...fl,
        rooms: fl.rooms.map(rm =>
          rm.id === roomId ? { ...rm, x: targetX, y: targetY } : rm
        )
      };
    });
    onUpdateProject({ ...project, floors: updatedFloors });
    setToastMessage(`Room successfully repositioned to ideal Vastu zone.`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleAutoArrangeAll = () => {
    if (!onUpdateProject) return;
    const arranged = autoArrangeProjectForVastu(project);
    const newAudit = calculateVastuAudit(arranged);
    onUpdateProject(arranged);
    setToastMessage(`Vedic Vastu layout applied! Score increased to ${newAudit.overallScore}% (${newAudit.compliantElements.length} Compliant checks).`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const statusBadge = (status: 'compliant' | 'partial' | 'non_compliant', overridden?: boolean) => {
    if (overridden) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-600">
          <span>User Overridden</span>
        </span>
      );
    }
    if (status === 'compliant') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" />
          <span>Compliant</span>
        </span>
      );
    }
    if (status === 'partial') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <AlertTriangle className="w-3 h-3" />
          <span>Partially Compliant</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
        <XCircle className="w-3 h-3" />
        <span>Non-Compliant</span>
      </span>
    );
  };

  const filteredZones = useMemo(() => {
    if (selectedDirection === 'all') return audit.zones;
    return audit.zones.filter((z) => z.direction === selectedDirection);
  }, [audit.zones, selectedDirection]);

  const filteredRoomEvaluations = useMemo(() => {
    return audit.roomEvaluations.filter((rm) => {
      const matchesSearch =
        rm.roomName.toLowerCase().includes(roomSearchQuery.toLowerCase()) ||
        rm.compassLabel.toLowerCase().includes(roomSearchQuery.toLowerCase());
      const matchesStatus =
        roomStatusFilter === 'all' || rm.status === roomStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [audit.roomEvaluations, roomSearchQuery, roomStatusFilter]);

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-7 bg-slate-950 font-sans space-y-6 min-w-0">
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="p-3 bg-emerald-600 text-white rounded-xl text-xs font-semibold flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header, Orientation & Planning Mode Bar */}
      <div className="border-b border-slate-800 pb-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-400" />
            <span>Comprehensive Vastu Shastra Compliance Dashboard</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Plot Facing: <strong className="text-emerald-300">{COMPASS_LABELS[project.plot.facing]}</strong> · Evaluated across all 8 directions, rooms, doors, windows &amp; storeys
          </p>
        </div>

        {/* Mode & Plot Facing Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {onUpdateProject && (
            <>
              <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                <span className="text-slate-400">Plot Facing:</span>
                <select
                  value={project.plot.facing}
                  onChange={e => handleChangePlotFacing(e.target.value as FacingDirection)}
                  className="bg-transparent text-white font-bold focus:outline-none"
                >
                  {(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as FacingDirection[]).map(d => (
                    <option key={d} value={d} className="bg-slate-900">
                      {d} ({COMPASS_LABELS[d].split(' ')[0]})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-400">Mode:</span>
                <select
                  value={project.vastuMode || 'flexible'}
                  onChange={e => handleSetPlanningMode(e.target.value as VastuPlanningMode)}
                  className="bg-transparent text-emerald-300 font-bold focus:outline-none"
                >
                  <option value="strict" className="bg-slate-900">Strict Vastu-Based Planning</option>
                  <option value="flexible" className="bg-slate-900">Flexible Vastu-Based Planning</option>
                  <option value="custom" className="bg-slate-900">Custom + Vastu Suggestions</option>
                </select>
              </div>
            </>
          )}

          {/* Floor Scope Selector */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1">
            <button
              onClick={() => setSelectedFloorFilter('all')}
              className={`px-2.5 py-1 rounded text-xs font-semibold ${
                selectedFloorFilter === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All Floors
            </button>
            {project.floors.map(fl => (
              <button
                key={fl.floorNumber}
                onClick={() => setSelectedFloorFilter(fl.floorNumber)}
                className={`px-2.5 py-1 rounded text-xs font-semibold ${
                  selectedFloorFilter === fl.floorNumber
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Floor {fl.floorNumber}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900 p-1.5 rounded-xl border border-slate-800 text-xs w-fit">
        {[
          { id: 'dashboard', label: 'Compliance Summary & Criteria' },
          { id: 'direction_analysis', label: '8-Direction & Sub-Directions' },
          { id: 'room_analysis', label: 'Room, Door & Window Analysis' },
          { id: 'floor_analysis', label: 'Floor-by-Floor Compliance' },
          { id: 'suggestions', label: 'Improvement Suggestions' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as VastuTab)}
            className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Top KPI Cards: Overall %, Compliant, Partially Compliant, Non-Compliant */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-medium">Overall Vastu Score</span>
            <div className="text-3xl font-extrabold text-white font-mono mt-1">
              {audit.overallScore}%
            </div>
            <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-bold">
              Grade {audit.grade} · {audit.allCriteria.length} Checks
            </span>
          </div>
          <div className="w-14 h-14 rounded-full border-4 border-emerald-500/40 flex items-center justify-center text-emerald-400 font-mono font-bold text-sm">
            {audit.overallScore}
          </div>
        </div>

        <div className="bg-slate-900 border border-emerald-900/40 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-400 font-semibold">Compliant Elements</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-white font-mono mt-1.5">
            {audit.compliantElements.length}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Match primary Vastu directional criteria
          </p>
        </div>

        <div className="bg-slate-900 border border-amber-900/40 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-300 font-semibold">Partially Compliant</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold text-white font-mono mt-1.5">
            {audit.partialElements.length}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Secondary zones or minor aperture adjustments
          </p>
        </div>

        <div className="bg-slate-900 border border-red-900/40 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-red-400 font-semibold">Non-Compliant Elements</span>
            <XCircle className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-extrabold text-white font-mono mt-1.5">
            {audit.nonCompliantElements.length}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Deviations with suggested room rearrangements
          </p>
        </div>
      </div>

      {/* Quick Action Bar if Deviations Exist */}
      {onUpdateProject && (audit.nonCompliantElements.length > 0 || audit.partialElements.length > 0) && (
        <div className="bg-slate-900 border border-emerald-600/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            <strong className="text-white">Automatic Vastu Layout Optimizer:</strong> Rearrange non-overridden rooms into recommended 8-direction Vastu quadrants while staying inside setbacks.
          </div>
          <button
            type="button"
            onClick={handleAutoArrangeAll}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-colors shadow-lg shadow-emerald-600/20"
          >
            <Sparkles className="w-4 h-4" />
            <span>Apply Recommended Vastu Arrangement</span>
          </button>
        </div>
      )}

      {/* TAB 1: DASHBOARD & IMPLEMENTED CRITERIA */}
      {activeTab === 'dashboard' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-white text-sm">Implemented Vastu Criteria &amp; Deviation Breakdown</h3>
              <p className="text-[11px] text-slate-400">
                Calculated from actual room geometry, plot orientation, setbacks, doors, windows, stairs, and water storage
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-800/80">
            {audit.allCriteria.map(crit => (
              <div key={crit.id} className="p-4 hover:bg-slate-800/30 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {crit.category}
                    </span>
                    <span className="font-bold text-white text-sm">{crit.title}</span>
                    {statusBadge(crit.status, crit.overridden)}
                  </div>
                  <p className="text-slate-300 leading-relaxed">{crit.explanation}</p>
                  <div className="text-[11px] text-slate-400 font-mono">
                    Current: <strong className="text-sky-400">{crit.actualDirection}</strong> · Recommended: <strong className="text-emerald-300">{crit.recommendedDirections}</strong>
                  </div>
                  {crit.alternativeArrangement && !crit.overridden && (
                    <div className="text-[11px] text-amber-300 pt-0.5">
                      Suggested Alternative: {crit.alternativeArrangement}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold text-slate-200 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    {crit.score}/{crit.maxScore} pts
                  </span>
                  {onUpdateProject && crit.status !== 'compliant' && (
                    <button
                      type="button"
                      onClick={() => handleToggleCriterionOverride(crit.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                    >
                      {crit.overridden ? 'Restore Check' : 'Override'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: 8-DIRECTION & SUB-DIRECTION ANALYSIS */}
      {activeTab === 'direction_analysis' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl space-y-0">
          <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-white text-sm">All 8 Cardinal &amp; Sub-Directions Analysis</h3>
              <p className="text-[11px] text-slate-400">
                Evaluated relative to your {project.plot.facing}-facing front roadway
              </p>
            </div>
            {selectedDirection !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedDirection('all')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Clear Filter (Showing {selectedDirection})
              </button>
            )}
          </div>

          {/* Interactive 8-Direction Chakra Grid */}
          <div className="p-4 bg-slate-950/70 border-b border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span>Interactive 8-Direction Vedic Chakra Navigator</span>
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Click any direction to inspect deity &amp; guidelines
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 max-w-lg mx-auto text-center font-mono">
              {[
                { dir: 'NW' as FacingDirection, deity: 'Vayu', element: 'Air', label: 'North-West' },
                { dir: 'N' as FacingDirection, deity: 'Kubera', element: 'Water', label: 'North' },
                { dir: 'NE' as FacingDirection, deity: 'Ishanya', element: 'Water/Cosmic', label: 'North-East' },
                { dir: 'W' as FacingDirection, deity: 'Varuna', element: 'Space', label: 'West' },
                { dir: 'center', deity: 'Brahmasthan', element: 'Ether', label: 'Cosmic Core' },
                { dir: 'E' as FacingDirection, deity: 'Indra', element: 'Solar', label: 'East' },
                { dir: 'SW' as FacingDirection, deity: 'Nairutya', element: 'Earth', label: 'South-West' },
                { dir: 'S' as FacingDirection, deity: 'Yama', element: 'Fire', label: 'South' },
                { dir: 'SE' as FacingDirection, deity: 'Agneya', element: 'Fire', label: 'South-East' }
              ].map((cell, idx) => {
                if (cell.dir === 'center') {
                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 flex flex-col justify-center items-center shadow-inner"
                    >
                      <span className="text-[10px] font-bold text-amber-400">BRAHMASTHAN</span>
                      <span className="text-[9px] text-slate-400">Cosmic Core</span>
                      <span className="text-[8px] text-emerald-400">Keep Open</span>
                    </div>
                  );
                }
                const isSelected = selectedDirection === cell.dir;
                const zoneData = audit.zones.find((z) => z.direction === cell.dir);
                const isCompliant = zoneData?.complianceStatus === 'compliant';
                return (
                  <button
                    key={cell.dir}
                    type="button"
                    onClick={() =>
                      setSelectedDirection(selectedDirection === cell.dir ? 'all' : (cell.dir as FacingDirection))
                    }
                    className={`p-2.5 rounded-xl border text-xs transition-all flex flex-col items-center justify-center ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-400 shadow-lg scale-105 z-10'
                        : isCompliant
                          ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500'
                          : 'bg-slate-900 border-amber-900/60 text-amber-200 hover:border-amber-500'
                    }`}
                  >
                    <span className="font-extrabold text-sm">{cell.dir}</span>
                    <span className="text-[9.5px] font-sans font-medium text-slate-300">{cell.deity}</span>
                    <span className="text-[8px] text-slate-400 uppercase tracking-wider">{cell.element}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-slate-400">
                  <th className="p-3.5">Direction &amp; Bearing</th>
                  <th className="p-3.5">Element</th>
                  <th className="p-3.5">Recommended Rooms</th>
                  <th className="p-3.5">Current Plan Allocation</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {filteredZones.map((zone: VastuZoneScore) => (
                  <tr key={zone.direction} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3.5">
                      <div className="font-bold text-white">{zone.zone}</div>
                      <div className="text-[10.5px] text-slate-400 font-mono">{zone.subDirectionInfo}</div>
                    </td>
                    <td className="p-3.5 text-slate-300 font-medium">{zone.element}</td>
                    <td className="p-3.5 text-slate-300">{zone.idealFor.join(', ')}</td>
                    <td className="p-3.5">
                      <div className="font-semibold text-sky-400">{zone.currentRooms.join(', ')}</div>
                      {zone.deviationExplanation && (
                        <div className="text-[10.5px] text-amber-300 mt-0.5">{zone.deviationExplanation}</div>
                      )}
                    </td>
                    <td className="p-3.5">{statusBadge(zone.complianceStatus)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ROOM, DOOR & WINDOW ANALYSIS */}
      {activeTab === 'room_analysis' && (
        <div className="space-y-4">
          {/* Interactive Room Search and Status Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={roomSearchQuery}
                onChange={(e) => setRoomSearchQuery(e.target.value)}
                placeholder="Search rooms (e.g. Master Bedroom, Kitchen)..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {roomSearchQuery && (
                <button
                  onClick={() => setRoomSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              {[
                { id: 'all', label: `All (${audit.roomEvaluations.length})` },
                { id: 'compliant', label: `Compliant (${audit.roomEvaluations.filter(r => r.status === 'compliant').length})` },
                { id: 'partial', label: `Partial (${audit.roomEvaluations.filter(r => r.status === 'partial').length})` },
                { id: 'non_compliant', label: `Deviations (${audit.roomEvaluations.filter(r => r.status === 'non_compliant').length})` }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRoomStatusFilter(f.id as any)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    roomStatusFilter === f.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredRoomEvaluations.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
              No rooms match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRoomEvaluations.map((rm: VastuRoomEvaluation) => {
                const rawRoom = project.floors
                  .find(f => f.floorNumber === rm.floorNumber)
                  ?.rooms.find(r => r.id === rm.roomId);
                const cleanTitle = rawRoom ? formatArchitecturalRoomName(rawRoom) : rm.roomName;

                return (
                  <div
                    key={rm.roomId}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-white text-sm">
                            {cleanTitle}{' '}
                            <span className="text-xs font-mono text-slate-400">
                              (Floor {rm.floorNumber})
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-emerald-400">
                            Located in {rm.compassLabel} · Score: {rm.score}%
                          </div>
                        </div>
                        {statusBadge(rm.status, rm.overridden)}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {rm.issue || rm.suggestion}
                      </p>

                      <div className="text-[11px] text-slate-400 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1">
                        <div><strong className="text-slate-200">Recommended Zone:</strong> {rm.recommendedLabel}</div>
                        <div><strong className="text-slate-200">Door Check:</strong> {rm.doorAnalysis}</div>
                        <div><strong className="text-slate-200">Ventilation Check:</strong> {rm.windowAnalysis}</div>
                      </div>
                    </div>

                    {onUpdateProject && (
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(rm.overridden)}
                            onChange={() => handleToggleRoomOverride(rm.roomId, rm.floorNumber)}
                            className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                          />
                          <span>Override suggestion</span>
                        </label>

                        {rm.alternativePlacement && !rm.overridden && (
                          <button
                            type="button"
                            onClick={() =>
                              handleMoveRoomToIdealZone(
                                rm.roomId,
                                rm.floorNumber,
                                rm.alternativePlacement!.targetX,
                                rm.alternativePlacement!.targetY
                              )
                            }
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"
                          >
                            <span>Move to {rm.alternativePlacement.targetDirection}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FLOOR-BY-FLOOR COMPLIANCE */}
      {activeTab === 'floor_analysis' && (
        <div className="space-y-4">
          {audit.floorScores.map(fl => (
            <div key={fl.floorNumber} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">{fl.floorName} (Level {fl.floorNumber})</h3>
                    <p className="text-[11px] text-slate-400">
                      {fl.compliantCount} Compliant · {fl.partialCount} Partial · {fl.nonCompliantCount} Non-Compliant Rooms
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono font-bold text-sm">
                  Floor Score: {fl.score}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {fl.roomEvaluations.map(r => (
                  <div key={r.roomId} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{r.roomName}</div>
                      <div className="text-[10.5px] font-mono text-slate-400">
                        Zone: {r.compassDirection} (Ideal: {r.recommendedDirections.join('/')})
                      </div>
                    </div>
                    {statusBadge(r.status, r.overridden)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: IMPROVEMENT SUGGESTIONS */}
      {activeTab === 'suggestions' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Actionable Improvement Suggestions &amp; Alternative Arrangements</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Practical directional adjustments based on your current house plan
              </p>
            </div>
            <button
              onClick={onOpenCopilot}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask Vastu Copilot</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            {audit.remedies.map((rem, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-start gap-2.5 text-slate-200">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{rem}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transparent Advisory Notice (No Scientific/Regulatory Certification Claims) */}
      <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-400">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{audit.disclaimer}</p>
      </div>
    </div>
  );
};
