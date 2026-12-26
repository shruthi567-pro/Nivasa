import React, { useState } from 'react';
import { Project, Room, FacingDirection, VastuPlanningMode } from '../../types';
import { BlueprintCanvas } from './BlueprintCanvas';
import { RoomPalette } from './RoomPalette';
import { RoomInspector } from './RoomInspector';
import { ProjectReportModal } from '../modals/ProjectReportModal';
import { generateSingleUpperFloorRooms } from '../../services/blueprintGenerator';
import { calculateVastuAudit, autoArrangeProjectForVastu } from '../../services/vastuEngine';
import {
  Square,
  DoorOpen,
  AppWindow,
  RotateCcw,
  Rotate3d,
  Compass,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  X,
  FileText,
  Plus
} from 'lucide-react';

interface FloorPlan2DScreenProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
  onNavigateTo3D: () => void;
  onNavigateToVastu?: () => void;
}

export const FloorPlan2DScreen: React.FC<FloorPlan2DScreenProps> = ({
  project,
  onUpdateProject,
  onNavigateTo3D,
  onNavigateToVastu
}) => {
  const [activeFloorNum, setActiveFloorNum] = useState<number>(project.activeFloorNumber || 0);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState<boolean>(false);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);

  const audit = calculateVastuAudit(project);
  const floorScoreObj = audit.floorScores.find((f) => f.floorNumber === activeFloorNum);

  const handleSelectFloor = (floorNum: number) => {
    setActiveFloorNum(floorNum);
    onUpdateProject({ ...project, activeFloorNumber: floorNum });
    setSelectedRoomId(null);
  };

  const currentFloor =
    project.floors.find((f) => f.floorNumber === activeFloorNum) || project.floors[0];
  const selectedRoom = currentFloor?.rooms.find((r) => r.id === selectedRoomId) || null;

  const handleAddRoom = (roomData: Partial<Room>) => {
    const w = roomData.width || 12;
    const h = roomData.height || 10;
    const x = Math.max(0, Math.min(project.plot.width - w, roomData.x ?? project.plot.setbacks.left));
    const y = Math.max(0, Math.min(project.plot.length - h, roomData.y ?? project.plot.setbacks.front));

    const newRoom: Room = {
      id: `rm-${Date.now()}`,
      name: (roomData.name || 'BEDROOM').toUpperCase(),
      category: roomData.category || 'bedroom',
      floor: activeFloorNum,
      x,
      y,
      width: w,
      height: h,
      color: roomData.color || '#10b981',
      flooring: roomData.flooring || 'hardwood',
      doors:
        roomData.doors || [
          { id: `d-${Date.now()}`, wall: 'bottom', position: 2, width: 3, swingDirection: 'inside' }
        ],
      windows:
        roomData.windows || [
          { id: `w-${Date.now()}`, wall: 'top', position: 2, width: 3.5 }
        ],
      furniture: roomData.furniture || []
    };

    const updatedFloors = project.floors.map((fl) => {
      if (fl.floorNumber !== activeFloorNum) return fl;
      return {
        ...fl,
        rooms: [...fl.rooms, newRoom]
      };
    });

    onUpdateProject({ ...project, floors: updatedFloors });
    setSelectedRoomId(newRoom.id);
  };

  const handleChangePlotFacing = (facing: FacingDirection) => {
    onUpdateProject({
      ...project,
      plot: {
        ...project.plot,
        facing
      }
    });
  };

  const handleChangeVastuMode = (vastuMode: VastuPlanningMode) => {
    onUpdateProject({
      ...project,
      vastuMode
    });
  };

  const handleAutoArrangeVastu = () => {
    const optimized = autoArrangeProjectForVastu(project);
    onUpdateProject(optimized);
  };

  const handleAddNextFloor = () => {
    if (project.floors.length >= 5) return;
    const nextIdx = project.floors.length;
    const newFloor = generateSingleUpperFloorRooms(nextIdx, {
      plot: project.plot,
      vastuMode: project.vastuMode || 'strict',
      staircasePosition: project.advancedOptions?.staircasePosition || 'SW',
      houseLayoutType: project.houseLayoutType || 'duplex',
      floorPlanStyle: project.advancedOptions?.floorPlanStyle || 'Modern',
      firstFloorBedrooms: 2,
      firstFloorWashrooms: 2,
      includeFamilyLounge: true,
      includeStudy: true,
      includeBalcony: true,
      duplexOptions: project.advancedOptions?.duplexOptions,
      secondFloorOptions: project.advancedOptions?.secondFloorOptions,
      thirdFloorOptions: project.advancedOptions?.thirdFloorOptions
    });
    const updatedFloors = [...project.floors, newFloor];
    onUpdateProject({
      ...project,
      floors: updatedFloors,
      activeFloorNumber: nextIdx,
      notes: `${project.houseLayoutType === 'duplex' ? 'Duplex' : 'Vastu'} Plan · ${updatedFloors.length} Floors · ${project.plot.facing}-Facing`
    });
    setActiveFloorNum(nextIdx);
  };

  const topIssue =
    audit.nonCompliantElements.find((c) => !c.overridden) ||
    audit.partialElements.find((c) => !c.overridden && c.alternativeArrangement);

  return (
    <div className="flex-1 flex flex-col h-full w-full min-w-0 min-h-0 bg-slate-950 overflow-hidden font-sans select-none">
      {/* Top Floor, Orientation & Live Vastu Bar */}
      <div className="min-h-[46px] py-1.5 bg-slate-900 border-b border-slate-800 px-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 z-10 shrink-0">
        {/* Left: Floor Tabs + Plot Facing Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
            {project.floors.map((fl) => (
              <button
                key={fl.floorNumber}
                type="button"
                onClick={() => handleSelectFloor(fl.floorNumber)}
                className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors ${
                  activeFloorNum === fl.floorNumber
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fl.floorNumber === 0
                  ? 'Ground Floor'
                  : fl.floorNumber === 1
                    ? 'First Floor'
                    : fl.floorNumber === 2
                      ? '2nd Floor'
                      : fl.floorNumber === 3
                        ? '3rd Floor'
                        : `Floor ${fl.floorNumber}`}
              </button>
            ))}
            {project.floors.length < 5 && (
              <button
                type="button"
                onClick={handleAddNextFloor}
                className="px-2 py-1 rounded-md font-semibold text-[11px] text-emerald-400 hover:bg-slate-700/80 flex items-center gap-0.5 transition-colors"
                title="Add Next Upper Floor (2nd / 3rd / 4th Floor with Distinct Rooms)"
              >
                <Plus className="w-3 h-3" />
                <span>Floor</span>
              </button>
            )}
          </div>

          {/* Plot Facing Quick Selector */}
          <div className="flex items-center gap-1.5 bg-slate-800/80 border border-slate-700 rounded-lg px-2 py-1">
            <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[11px] text-slate-400 hidden sm:inline">Facing:</span>
            <select
              value={project.plot.facing}
              onChange={(e) => handleChangePlotFacing(e.target.value as FacingDirection)}
              className="bg-transparent text-white font-bold text-xs focus:outline-none"
              title="Change Plot Road-Facing Direction"
            >
              <option value="N" className="bg-slate-900">N (North)</option>
              <option value="NE" className="bg-slate-900">NE (North-East)</option>
              <option value="E" className="bg-slate-900">E (East)</option>
              <option value="SE" className="bg-slate-900">SE (South-East)</option>
              <option value="S" className="bg-slate-900">S (South)</option>
              <option value="SW" className="bg-slate-900">SW (South-West)</option>
              <option value="W" className="bg-slate-900">W (West)</option>
              <option value="NW" className="bg-slate-900">NW (North-West)</option>
            </select>
          </div>

          {/* Vastu Mode Selector */}
          <div className="hidden md:flex items-center gap-1.5 bg-slate-800/80 border border-slate-700 rounded-lg px-2 py-1">
            <span className="text-[11px] text-slate-400">Mode:</span>
            <select
              value={project.vastuMode || 'flexible'}
              onChange={(e) => handleChangeVastuMode(e.target.value as VastuPlanningMode)}
              className="bg-transparent text-emerald-300 font-semibold text-xs focus:outline-none"
            >
              <option value="strict" className="bg-slate-900">Strict Vastu</option>
              <option value="flexible" className="bg-slate-900">Flexible Vastu</option>
              <option value="custom" className="bg-slate-900">Custom + Advice</option>
            </select>
          </div>
        </div>

        {/* Right: Live Vastu Score + Auto-Arrange + 3D View */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNavigateToVastu}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors ${
              audit.overallScore >= 80
                ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-amber-950/60 border-amber-600/50 text-amber-300 hover:bg-amber-900/60'
            }`}
            title="Open Full 15-Point Vastu Compliance Dashboard"
          >
            {audit.overallScore >= 80 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>
              Vastu: {audit.overallScore}%
              {floorScoreObj ? ` (F${activeFloorNum}: ${floorScoreObj.score}%)` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={handleAutoArrangeVastu}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-xs font-semibold hidden sm:flex items-center gap-1.5 transition-colors"
            title="Automatically arrange rooms into Vastu-compliant zones"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-Vastu</span>
          </button>

          <button
            type="button"
            onClick={onNavigateTo3D}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
          >
            <Rotate3d className="w-3.5 h-3.5" />
            <span>3D View</span>
          </button>
        </div>
      </div>

      {/* Automatic Post-Generation / Live Vastu Suggestion Strip */}
      {topIssue && dismissedBannerId !== `${project.id}-${topIssue.id}` && (
        <div className="bg-slate-900/95 border-b border-amber-500/30 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-amber-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              <strong>Vastu Advisory ({topIssue.title}):</strong> {topIssue.explanation}{' '}
              {topIssue.alternativeArrangement ? `→ ${topIssue.alternativeArrangement}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAutoArrangeVastu}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold"
            >
              Apply Vastu Layout
            </button>
            {onNavigateToVastu && (
              <button
                type="button"
                onClick={onNavigateToVastu}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold"
              >
                Details
              </button>
            )}
            <button
              type="button"
              onClick={() => setDismissedBannerId(`${project.id}-${topIssue.id}`)}
              className="text-slate-400 hover:text-white p-0.5"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Studio Body */}
      <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden relative">
        {/* Left Compact CAD Tool Strip */}
        <div className="w-14 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-2.5 space-y-1.5 z-10 shrink-0">
          <button
            type="button"
            onClick={() => setIsPaletteOpen(!isPaletteOpen)}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
              isPaletteOpen
                ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
            }`}
            title="Add Room from Library"
          >
            <Square className="w-4 h-4" />
            <span className="text-[9px] font-semibold leading-none">Rooms</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!selectedRoom && currentFloor?.rooms[0]) {
                setSelectedRoomId(currentFloor.rooms[0].id);
              }
            }}
            className="w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Inspect Doors on Selected Room"
          >
            <DoorOpen className="w-4 h-4" />
            <span className="text-[9px] font-medium leading-none">Doors</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!selectedRoom && currentFloor?.rooms[0]) {
                setSelectedRoomId(currentFloor.rooms[0].id);
              }
            }}
            className="w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Inspect Windows on Selected Room"
          >
            <AppWindow className="w-4 h-4" />
            <span className="text-[9px] font-medium leading-none">Windows</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleAddRoom({
                name: 'STAIRCASE',
                category: 'staircase',
                width: 9,
                height: 7,
                color: '#64748b',
                flooring: 'granite',
                windows: []
              })
            }
            className="w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Quick Insert Staircase"
          >
            <Layers className="w-4 h-4" />
            <span className="text-[9px] font-medium leading-none">Stairs</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRoomId(null)}
            className="w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Deselect Room"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-[9px] font-medium leading-none">Clear</span>
          </button>
        </div>

        {/* Collapsible Room Library Palette */}
        {isPaletteOpen && (
          <RoomPalette
            project={{ ...project, activeFloorNumber: activeFloorNum }}
            onAddRoom={(r) => {
              handleAddRoom(r);
              setIsPaletteOpen(false);
            }}
            onClose={() => setIsPaletteOpen(false)}
          />
        )}

        {/* Center Responsive 2D Canvas */}
        <div className="flex-1 h-full min-w-0 min-h-0 overflow-hidden relative">
          <BlueprintCanvas
            project={{ ...project, activeFloorNumber: activeFloorNum }}
            onUpdateProject={onUpdateProject}
            selectedRoomId={selectedRoomId}
            onSelectRoom={setSelectedRoomId}
          />
        </div>

        {/* Right Property & Vastu Inspector */}
        {selectedRoom && (
          <RoomInspector
            room={selectedRoom}
            project={{ ...project, activeFloorNumber: activeFloorNum }}
            onUpdateRoom={(changes) => {
              const updatedFloors = project.floors.map((fl) => {
                if (fl.floorNumber !== activeFloorNum) return fl;
                return {
                  ...fl,
                  rooms: fl.rooms.map((rm) => (rm.id === selectedRoom.id ? { ...rm, ...changes } : rm))
                };
              });
              onUpdateProject({ ...project, floors: updatedFloors });
            }}
            onDeleteRoom={() => {
              const updatedFloors = project.floors.map((fl) => {
                if (fl.floorNumber !== activeFloorNum) return fl;
                return {
                  ...fl,
                  rooms: fl.rooms.filter((rm) => rm.id !== selectedRoom.id)
                };
              });
              onUpdateProject({ ...project, floors: updatedFloors });
              setSelectedRoomId(null);
            }}
            onClose={() => setSelectedRoomId(null)}
          />
        )}
      </div>

      {/* Bottom ("Downside") Report Action Bar for 2D View */}
      <div className="h-11 bg-slate-900 border-t border-slate-800 px-4 flex items-center justify-between gap-3 text-xs shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0 text-slate-300">
          <span className="font-bold text-white truncate">{project.title}</span>
          <span className="text-slate-500 hidden sm:inline">·</span>
          <span className="text-slate-400 truncate hidden sm:inline">
            {project.notes || `${project.plot.width}'×${project.plot.length}' Vastu Plan`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNavigateTo3D}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold transition-colors hidden sm:inline-flex"
          >
            3D View
          </button>

          <button
            type="button"
            onClick={() => setIsReportModalOpen(true)}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Report</span>
          </button>
        </div>
      </div>

      {/* Report Modal Opened from Downside Report Button */}
      <ProjectReportModal
        project={project}
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />
    </div>
  );
};
