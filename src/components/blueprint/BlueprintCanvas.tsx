import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Project, Room, FloorData, FacingDirection } from '../../types';
import {
  getNorthAngleOnCanvas,
  getWallCompassDirection,
  getCompassDirectionAtPoint,
  evaluateSingleRoom
} from '../../services/vastuEngine';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Compass,
  Layers,
  Trash2,
  RotateCw,
  Type,
  Ruler,
  Armchair
} from 'lucide-react';

interface BlueprintCanvasProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string | null) => void;
}

/**
 * Formats legacy verbose room titles into crisp, standard uppercase architectural labels
 * while preserving custom user-edited room names.
 */
export function formatArchitecturalRoomName(room: Room): string {
  const raw = (room.name || '').trim();
  const lower = raw.toLowerCase();

  // Keep distinct Duplex, 2nd Floor & 3rd+ Floor room titles intact
  if (
    lower.includes('duplex') ||
    lower.includes('double-height') ||
    lower.includes('family lounge') ||
    lower.includes('home theater') ||
    lower.includes('gym') ||
    lower.includes('library') ||
    lower.includes('sky terrace') ||
    lower.includes('penthouse') ||
    lower.includes('meditation') ||
    lower.includes('yoga') ||
    lower.includes('rooftop') ||
    lower.includes('solar') ||
    lower.includes('walk-in') ||
    lower.includes('pantry') ||
    lower.includes('star deck')
  ) {
    return raw.toUpperCase();
  }

  if (lower.includes('modular kitchen') || lower === 'kitchen') return 'KITCHEN';
  if (lower.includes('master bedroom') || lower.includes('ground master suite')) return 'MASTER BEDROOM';
  if (lower.includes('bedroom 02') || lower.includes('bedroom 2')) return 'BEDROOM 2';
  if (lower.includes('bedroom 03') || lower.includes('bedroom 3') || lower.includes('upper suite')) return 'BEDROOM 3';
  if (lower.includes('guest')) return 'GUEST ROOM';
  if (lower.includes('spacious living') || lower.includes('living hall')) return 'LIVING ROOM';
  if (lower.includes('foyer') || lower.includes('verandah')) return 'ENTRANCE FOYER';
  if (lower.includes('family dining') || lower.includes('dining')) return 'DINING AREA';
  if (lower.includes('attached master bath') || lower.includes('attached bath')) return 'BATHROOM';
  if (lower.includes('common toilet')) return 'COMMON TOILET';
  if (lower.includes('pooja')) return 'POOJA ROOM';
  if (lower.includes('sunset balcony') || lower.includes('balcony')) return 'BALCONY';
  if (lower.includes('car porch') || lower.includes('parking')) return 'PARKING';
  if (lower.includes('study')) return 'STUDY ROOM';
  if (lower.includes('utility')) return 'UTILITY ROOM';
  if (lower.includes('stair')) return 'STAIRCASE';

  return raw.toUpperCase();
}

export function formatDimValue(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

const DIRECTION_READABLE_NAMES: Record<FacingDirection, string> = {
  N: 'NORTH',
  NE: 'NORTH-EAST',
  E: 'EAST',
  SE: 'SOUTH-EAST',
  S: 'SOUTH',
  SW: 'SOUTH-WEST',
  W: 'WEST',
  NW: 'NORTH-WEST'
};

export const BlueprintCanvas: React.FC<BlueprintCanvasProps> = ({
  project,
  onUpdateProject,
  selectedRoomId,
  onSelectRoom
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 60, y: 60 });
  const [userAdjustedView, setUserAdjustedView] = useState<boolean>(false);

  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggedRoomId, setDraggedRoomId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState<{ w: number; h: number; mouseX: number; mouseY: number }>({
    w: 0,
    h: 0,
    mouseX: 0,
    mouseY: 0
  });
  const [mouseCoord, setMouseCoord] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Architectural layer toggles (including dedicated Room Labels & Dimensions toggles)
  const [showRoomLabels, setShowRoomLabels] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [showVastuZones, setShowVastuZones] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showFurniture, setShowFurniture] = useState<boolean>(true);
  const [showSetbacks, setShowSetbacks] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);

  const currentFloor: FloorData =
    project.floors.find(f => f.floorNumber === project.activeFloorNumber) || project.floors[0];
  const rooms = currentFloor ? currentFloor.rooms : [];

  // Scale factor: 1 ft = 18 SVG units for crisp architectural drafting
  const scale = 18;
  const plotPixelW = project.plot.width * scale;
  const plotPixelH = project.plot.length * scale;

  const selectedRoom = rooms.find(r => r.id === selectedRoomId);
  const northAngle = getNorthAngleOnCanvas(project.plot.facing);
  const compassRingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (compassRingRef.current) {
      compassRingRef.current.style.transform = `rotate(${northAngle}deg)`;
    }
  }, [northAngle]);

  const topCompass: FacingDirection = getWallCompassDirection('top', project.plot.facing);
  const rightCompass: FacingDirection = getWallCompassDirection('right', project.plot.facing);
  const bottomCompass: FacingDirection = getWallCompassDirection('bottom', project.plot.facing);
  const leftCompass: FacingDirection = getWallCompassDirection('left', project.plot.facing);

  const topLeftCorner: FacingDirection = getCompassDirectionAtPoint(
    0,
    0,
    project.plot.width,
    project.plot.length,
    project.plot.facing
  );
  const topRightCorner: FacingDirection = getCompassDirectionAtPoint(
    project.plot.width,
    0,
    project.plot.width,
    project.plot.length,
    project.plot.facing
  );
  const bottomLeftCorner: FacingDirection = getCompassDirectionAtPoint(
    0,
    project.plot.length,
    project.plot.width,
    project.plot.length,
    project.plot.facing
  );
  const bottomRightCorner: FacingDirection = getCompassDirectionAtPoint(
    project.plot.width,
    project.plot.length,
    project.plot.width,
    project.plot.length,
    project.plot.facing
  );

  /**
   * Fits the entire drawing envelope (including top roadway banner, outer dimension lines,
   * and all 4 cardinal compass badges) cleanly inside the available canvas without clipping.
   */
  const fitBlueprintToViewport = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    if (clientWidth < 50 || clientHeight < 50) return;

    const envLeft = -64;
    const envTop = -76;
    const envWidth = plotPixelW + 128;
    const envHeight = plotPixelH + 128;

    // Reserve breathing room for floating compass widget on top-right
    const availW = Math.max(200, clientWidth - 52);
    const availH = Math.max(180, clientHeight - 44);

    const fitScale = Math.min(availW / envWidth, availH / envHeight, 1.35);
    const clampedZoom = Math.max(0.35, fitScale);

    const centeredPanX = (clientWidth - envWidth * clampedZoom) / 2 - envLeft * clampedZoom;
    const centeredPanY = (clientHeight - envHeight * clampedZoom) / 2 - envTop * clampedZoom;

    setZoom(clampedZoom);
    setPan({ x: centeredPanX, y: centeredPanY });
  }, [plotPixelW, plotPixelH]);

  // Reset manual view flag when switching project or plot size
  useEffect(() => {
    setUserAdjustedView(false);
    fitBlueprintToViewport();
  }, [project.id, project.plot.width, project.plot.length, fitBlueprintToViewport]);

  // Observe container resize (laptop window resize, sidebar open/close, inspector open/close)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!userAdjustedView) {
        fitBlueprintToViewport();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitBlueprintToViewport, userAdjustedView]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.35, Math.min(3.0, zoom * factor));
    const scaleRatio = nextZoom / zoom;

    setPan({
      x: cursorX - (cursorX - pan.x) * scaleRatio,
      y: cursorY - (cursorY - pan.y) * scaleRatio
    });
    setZoom(nextZoom);
    setUserAdjustedView(true);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (
      e.button === 1 ||
      e.target === containerRef.current ||
      (e.target as HTMLElement).tagName === 'svg'
    ) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      setUserAdjustedView(true);
    }

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const localX = (e.clientX - rect.left - pan.x) / (scale * zoom);
      const localY = (e.clientY - rect.top - pan.y) / (scale * zoom);
      setMouseCoord({
        x: Math.max(0, Math.min(project.plot.width, localX)),
        y: Math.max(0, Math.min(project.plot.length, localY))
      });
    }

    if (draggedRoomId) {
      const room = rooms.find(r => r.id === draggedRoomId);
      if (room && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        let newX = (e.clientX - rect.left - pan.x) / (scale * zoom) - dragOffset.x;
        let newY = (e.clientY - rect.top - pan.y) / (scale * zoom) - dragOffset.y;

        if (snapToGrid) {
          newX = Math.round(newX * 2) / 2;
          newY = Math.round(newY * 2) / 2;
        }

        // Never allow rooms outside the plot boundary
        newX = Math.max(0, Math.min(project.plot.width - room.width, newX));
        newY = Math.max(0, Math.min(project.plot.length - room.height, newY));

        updateRoomProperty(draggedRoomId, { x: newX, y: newY });
      }
    }

    if (isResizing && selectedRoom) {
      const dx = (e.clientX - resizeStart.mouseX) / (scale * zoom);
      const dy = (e.clientY - resizeStart.mouseY) / (scale * zoom);

      let newW = resizeStart.w;
      let newH = resizeStart.h;

      if (isResizing === 'e' || isResizing === 'se') {
        newW = Math.max(4, resizeStart.w + dx);
        if (snapToGrid) newW = Math.round(newW * 2) / 2;
      }
      if (isResizing === 's' || isResizing === 'se') {
        newH = Math.max(4, resizeStart.h + dy);
        if (snapToGrid) newH = Math.round(newH * 2) / 2;
      }

      if (selectedRoom.x + newW > project.plot.width) {
        newW = project.plot.width - selectedRoom.x;
      }
      if (selectedRoom.y + newH > project.plot.length) {
        newH = project.plot.length - selectedRoom.y;
      }

      updateRoomProperty(selectedRoom.id, { width: newW, height: newH });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggedRoomId(null);
    setIsResizing(null);
  };

  const updateRoomProperty = (roomId: string, changes: Partial<Room>) => {
    const updatedFloors = project.floors.map(fl => {
      if (fl.floorNumber !== project.activeFloorNumber) return fl;
      return {
        ...fl,
        rooms: fl.rooms.map(rm => (rm.id === roomId ? { ...rm, ...changes } : rm))
      };
    });
    onUpdateProject({ ...project, floors: updatedFloors });
  };

  const deleteSelectedRoom = () => {
    if (!selectedRoomId) return;
    const updatedFloors = project.floors.map(fl => {
      if (fl.floorNumber !== project.activeFloorNumber) return fl;
      return {
        ...fl,
        rooms: fl.rooms.filter(rm => rm.id !== selectedRoomId)
      };
    });
    onUpdateProject({ ...project, floors: updatedFloors });
    onSelectRoom(null);
  };

  const rotateSelectedRoom = () => {
    if (!selectedRoom) return;
    const oldW = selectedRoom.width;
    const oldH = selectedRoom.height;
    if (
      selectedRoom.x + oldH <= project.plot.width &&
      selectedRoom.y + oldW <= project.plot.length
    ) {
      updateRoomProperty(selectedRoom.id, { width: oldH, height: oldW });
    }
  };

  /**
   * Computes non-overlapping, safe interior label anchors & auto-fitted font sizes
   * so every room's name and dimension stay strictly inside its walls and clear of door swings.
   */
  const computeRoomLabelLayout = (room: Room, placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }>) => {
    const rx = room.x * scale;
    const ry = room.y * scale;
    const rw = room.width * scale;
    const rh = room.height * scale;

    const wallPad = 7;
    let safeLeft = rx + wallPad;
    let safeRight = rx + rw - wallPad;
    let safeTop = ry + wallPad;
    let safeBottom = ry + rh - wallPad;

    // Nudge away from inward door swing arcs if the room is large enough
    room.doors.forEach(d => {
      if (d.swingDirection === 'outside') return;
      const arcDepth = Math.min(d.width * scale * 0.55, Math.min(rw, rh) * 0.28);
      if (d.wall === 'top' && safeBottom - (safeTop + arcDepth) >= 34) {
        safeTop += arcDepth * 0.5;
      } else if (d.wall === 'bottom' && (safeBottom - arcDepth) - safeTop >= 34) {
        safeBottom -= arcDepth * 0.5;
      } else if (d.wall === 'left' && safeRight - (safeLeft + arcDepth) >= 48) {
        safeLeft += arcDepth * 0.45;
      } else if (d.wall === 'right' && (safeRight - arcDepth) - safeLeft >= 48) {
        safeRight -= arcDepth * 0.45;
      }
    });

    const safeW = Math.max(24, safeRight - safeLeft);
    const safeH = Math.max(18, safeBottom - safeTop);

    const displayName = formatArchitecturalRoomName(room);
    const dimText = `${formatDimValue(room.width)} ${project.plot.unit} × ${formatDimValue(room.height)} ${project.plot.unit}`;

    // Split multi-word names into 2 compact lines if room is narrow (e.g. "MASTER" / "BEDROOM", "COMMON" / "TOILET")
    const words = displayName.split(/\s+/);
    const shouldSplitName = words.length >= 2 && (safeW < displayName.length * 6.4 || room.width <= 8.5);
    const nameLines = shouldSplitName
      ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
      : [displayName];

    const longestChars = Math.max(
      ...nameLines.map(l => l.length),
      showDimensions ? dimText.length * 0.92 : 4
    );

    // Zoom-compensated base font size clamped strictly to room safe width & height
    const totalLines = (showRoomLabels ? nameLines.length : 0) + (showDimensions ? 1 : 0);
    const zoomCompensation = Math.max(0.82, Math.min(1.28, 0.95 / Math.sqrt(Math.max(0.45, zoom))));
    const maxByWidth = (safeW - 8) / Math.max(5, longestChars * 0.61);
    const maxByHeight = (safeH - 6) / Math.max(1.3, totalLines * 1.32);

    const nameFontSize = Math.max(6.2, Math.min(11.5 * zoomCompensation, maxByWidth, maxByHeight));
    const dimFontSize = Math.max(5.8, nameFontSize * 0.88);
    const lineStep = nameFontSize * 1.22;

    const pillW = Math.min(safeW, Math.max(longestChars * nameFontSize * 0.61 + 10, 36));
    const pillH = Math.min(safeH, totalLines * lineStep + 7);

    let cx = (safeLeft + safeRight) / 2;
    let cy = (safeTop + safeBottom) / 2;

    // Prevent label-to-label collision if two rooms overlap during manual dragging
    const candidateBox = () => ({
      x1: cx - pillW / 2,
      y1: cy - pillH / 2,
      x2: cx + pillW / 2,
      y2: cy + pillH / 2
    });

    const overlapsExisting = (b: { x1: number; y1: number; x2: number; y2: number }) =>
      placedBoxes.some(p => !(b.x2 < p.x1 || b.x1 > p.x2 || b.y2 < p.y1 || b.y1 > p.y2));

    if (overlapsExisting(candidateBox())) {
      const offsets = [
        [0, -safeH * 0.22],
        [0, safeH * 0.22],
        [-safeW * 0.2, 0],
        [safeW * 0.2, 0]
      ];
      for (const [ox, oy] of offsets) {
        const nx = Math.max(safeLeft + pillW / 2, Math.min(safeRight - pillW / 2, cx + ox));
        const ny = Math.max(safeTop + pillH / 2, Math.min(safeBottom - pillH / 2, cy + oy));
        const testBox = { x1: nx - pillW / 2, y1: ny - pillH / 2, x2: nx + pillW / 2, y2: ny + pillH / 2 };
        if (!overlapsExisting(testBox)) {
          cx = nx;
          cy = ny;
          break;
        }
      }
    }

    // Clamp strictly inside room boundary & plot boundary
    cx = Math.max(rx + pillW / 2 + 3, Math.min(rx + rw - pillW / 2 - 3, cx));
    cy = Math.max(ry + pillH / 2 + 3, Math.min(ry + rh - pillH / 2 - 3, cy));
    cx = Math.max(pillW / 2 + 2, Math.min(plotPixelW - pillW / 2 - 2, cx));
    cy = Math.max(pillH / 2 + 2, Math.min(plotPixelH - pillH / 2 - 2, cy));

    placedBoxes.push(candidateBox());

    return {
      cx,
      cy,
      pillW,
      pillH,
      nameLines,
      dimText,
      nameFontSize,
      dimFontSize,
      lineStep
    };
  };

  const placedLabelBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

  const roomFillColors: Record<string, string> = {
    living: '#112240',
    foyer: '#0f2942',
    master_bedroom: '#1c1d3d',
    bedroom: '#162447',
    guest_room: '#172a46',
    kitchen: '#2d1e12',
    dining: '#0f2d2e',
    bathroom: '#132a38',
    common_toilet: '#152836',
    pooja: '#2e2210',
    staircase: '#1e293b',
    car_porch: '#182230',
    balcony: '#0e2d24',
    study: '#1e1b3a',
    utility: '#1f2937',
    garden: '#0d2b1d'
  };

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col bg-slate-950 overflow-hidden select-none">
      {/* Compact Laptop-Friendly Top CAD Toolbar */}
      <div className="min-h-[44px] py-1.5 border-b border-slate-800 bg-slate-900/95 backdrop-blur px-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 z-10 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom & Fit Controls */}
          <div className="flex items-center gap-0.5 bg-slate-800/90 p-0.5 rounded-lg border border-slate-700">
            <button
              onClick={() => {
                setZoom(z => Math.min(3, z + 0.15));
                setUserAdjustedView(true);
              }}
              className="p-1.5 hover:bg-slate-700 rounded text-slate-200 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[11px] tabular-nums text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => {
                setZoom(z => Math.max(0.35, z - 0.15));
                setUserAdjustedView(true);
              }}
              className="p-1.5 hover:bg-slate-700 rounded text-slate-200 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setUserAdjustedView(false);
                fitBlueprintToViewport();
              }}
              className="px-2 py-1 hover:bg-emerald-600/30 text-emerald-400 rounded text-[11px] font-bold flex items-center gap-1 transition-colors"
              title="Fit Complete Blueprint to Laptop Screen"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fit</span>
            </button>
          </div>

          {/* Dedicated Show/Hide Room Labels & Dimensions Toggles (Req 16) */}
          <button
            onClick={() => setShowRoomLabels(!showRoomLabels)}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 border ${
              showRoomLabels
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title="Show or Hide Room Labels"
          >
            <Type className="w-3 h-3" />
            <span>Room Labels</span>
          </button>

          <button
            onClick={() => setShowDimensions(!showDimensions)}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 border ${
              showDimensions
                ? 'bg-sky-600/20 text-sky-300 border-sky-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title="Show or Hide Room & Plot Dimensions"
          >
            <Ruler className="w-3 h-3" />
            <span>Dimensions</span>
          </button>

          <button
            onClick={() => setShowVastuZones(!showVastuZones)}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 border ${
              showVastuZones
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title="Show or Hide 8-Direction Vastu Compass Markers"
          >
            <Compass className="w-3 h-3" />
            <span>Vastu Compass</span>
          </button>

          <button
            onClick={() => setShowFurniture(!showFurniture)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors hidden sm:flex items-center gap-1 border ${
              showFurniture
                ? 'bg-blue-600/20 text-blue-300 border-blue-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Armchair className="w-3 h-3" />
            <span>Fixtures</span>
          </button>

          <button
            onClick={() => setShowSetbacks(!showSetbacks)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors hidden md:inline-flex border ${
              showSetbacks
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            Setbacks
          </button>

          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors hidden lg:inline-flex items-center gap-1 border ${
              showGrid
                ? 'bg-slate-700 text-slate-200 border-slate-600'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>Grid</span>
          </button>
        </div>

        {/* Selected Room Fast Actions or Coordinates */}
        <div className="flex items-center gap-2 ml-auto">
          {selectedRoom && (
            <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded-md border border-slate-700 text-[11px]">
              <span className="font-bold text-white truncate max-w-[130px]">
                {formatArchitecturalRoomName(selectedRoom)}
              </span>
              <span className="text-sky-400 font-mono">
                {formatDimValue(selectedRoom.width)}&apos;×{formatDimValue(selectedRoom.height)}&apos;
              </span>
              <button
                onClick={rotateSelectedRoom}
                className="p-0.5 hover:bg-slate-700 rounded text-slate-300"
                title="Swap Width & Length (Rotate 90°)"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={deleteSelectedRoom}
                className="p-0.5 hover:bg-red-500/20 rounded text-red-400"
                title="Delete Room"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="hidden xl:flex items-center gap-2 font-mono text-[11px] text-slate-400">
            <span>
              {mouseCoord.x.toFixed(1)}&apos;, {mouseCoord.y.toFixed(1)}&apos;
            </span>
          </div>
        </div>
      </div>

      {/* Main Responsive Interactive CAD Canvas Area */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="flex-1 w-full h-full min-w-0 min-h-0 relative cad-grid-pattern overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <svg className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
          <defs>
            <pattern id="cad-subgrid" width={scale} height={scale} patternUnits="userSpaceOnUse">
              <rect width={scale} height={scale} fill="none" />
              <path
                d={`M ${scale} 0 L 0 0 0 ${scale}`}
                fill="none"
                stroke="rgba(148, 163, 184, 0.08)"
                strokeWidth="0.5"
              />
            </pattern>
            <pattern id="cad-majorgrid" width={scale * 5} height={scale * 5} patternUnits="userSpaceOnUse">
              <rect width={scale * 5} height={scale * 5} fill="url(#cad-subgrid)" />
              <path
                d={`M ${scale * 5} 0 L 0 0 0 ${scale * 5}`}
                fill="none"
                stroke="rgba(56, 189, 248, 0.18)"
                strokeWidth="0.9"
              />
            </pattern>
            {rooms.map(rm => (
              <clipPath key={`clip-${rm.id}`} id={`clip-room-${rm.id}`}>
                <rect
                  x={rm.x * scale + 2}
                  y={rm.y * scale + 2}
                  width={Math.max(4, rm.width * scale - 4)}
                  height={Math.max(4, rm.height * scale - 4)}
                  rx="2"
                />
              </clipPath>
            ))}
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Plot Outer Ground & Perimeter Boundary */}
            <g>
              <rect
                x={0}
                y={0}
                width={plotPixelW}
                height={plotPixelH}
                fill="#0b1526"
                stroke="#e2e8f0"
                strokeWidth="3"
                className="pointer-events-auto"
                onClick={() => onSelectRoom(null)}
              />

              {showGrid && (
                <rect
                  x={0}
                  y={0}
                  width={plotPixelW}
                  height={plotPixelH}
                  fill="url(#cad-majorgrid)"
                  className="pointer-events-none"
                />
              )}

              {/* Subtle 3x3 Vastu Mandala Grid */}
              {showVastuZones && (
                <g className="pointer-events-none">
                  <line
                    x1={plotPixelW / 3}
                    y1={0}
                    x2={plotPixelW / 3}
                    y2={plotPixelH}
                    stroke="rgba(245, 158, 11, 0.14)"
                    strokeDasharray="4,4"
                  />
                  <line
                    x1={(plotPixelW * 2) / 3}
                    y1={0}
                    x2={(plotPixelW * 2) / 3}
                    y2={plotPixelH}
                    stroke="rgba(245, 158, 11, 0.14)"
                    strokeDasharray="4,4"
                  />
                  <line
                    x1={0}
                    y1={plotPixelH / 3}
                    x2={plotPixelW}
                    y2={plotPixelH / 3}
                    stroke="rgba(245, 158, 11, 0.14)"
                    strokeDasharray="4,4"
                  />
                  <line
                    x1={0}
                    y1={(plotPixelH * 2) / 3}
                    x2={plotPixelW}
                    y2={(plotPixelH * 2) / 3}
                    stroke="rgba(245, 158, 11, 0.14)"
                    strokeDasharray="4,4"
                  />
                </g>
              )}

              {/* Permanent 4-Side Cardinal Direction Markers & 4-Corner Orientation Badges */}
              <g className="pointer-events-none" fontFamily="JetBrains Mono, monospace">
                {/* Top Cardinal Badge (Above Roadway) */}
                <g transform={`translate(${plotPixelW / 2}, -64)`}>
                  <rect
                    x={-88}
                    y={-11}
                    width={176}
                    height={18}
                    rx="4"
                    fill="#064e3b"
                    stroke="#10b981"
                    strokeWidth="1.2"
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    fill="#ecfdf5"
                    fontSize="9.5"
                    fontWeight="bold"
                  >
                    ▲ {DIRECTION_READABLE_NAMES[topCompass]} ({topCompass}) · FRONT
                  </text>
                </g>

                {/* Bottom Cardinal Badge (Rear Side) */}
                <g transform={`translate(${plotPixelW / 2}, ${plotPixelH + 26})`}>
                  <rect
                    x={-84}
                    y={-11}
                    width={168}
                    height={18}
                    rx="4"
                    fill="#0f172a"
                    stroke="#f59e0b"
                    strokeWidth="1.1"
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize="9.5"
                    fontWeight="bold"
                  >
                    ▼ {DIRECTION_READABLE_NAMES[bottomCompass]} ({bottomCompass}) · REAR
                  </text>
                </g>

                {/* Right Cardinal Badge */}
                <g transform={`translate(${plotPixelW + 24}, ${plotPixelH / 2}) rotate(90)`}>
                  <rect
                    x={-68}
                    y={-10}
                    width={136}
                    height={17}
                    rx="4"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="1.1"
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="9"
                    fontWeight="bold"
                  >
                    {DIRECTION_READABLE_NAMES[rightCompass]} ({rightCompass}) ►
                  </text>
                </g>

                {/* Left Cardinal Badge */}
                <g transform={`translate(-38, ${plotPixelH / 2}) rotate(-90)`}>
                  <rect
                    x={-68}
                    y={-10}
                    width={136}
                    height={17}
                    rx="4"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="1.1"
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="9"
                    fontWeight="bold"
                  >
                    ◄ {DIRECTION_READABLE_NAMES[leftCompass]} ({leftCompass})
                  </text>
                </g>

                {/* 4 Corner Sub-Direction Badges */}
                <text x={-6} y={-4} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontWeight="bold">
                  [{topLeftCorner}]
                </text>
                <text x={plotPixelW + 6} y={-4} textAnchor="start" fill="#94a3b8" fontSize="8.5" fontWeight="bold">
                  [{topRightCorner}]
                </text>
                <text x={-6} y={plotPixelH + 12} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontWeight="bold">
                  [{bottomLeftCorner}]
                </text>
                <text x={plotPixelW + 6} y={plotPixelH + 12} textAnchor="start" fill="#94a3b8" fontSize="8.5" fontWeight="bold">
                  [{bottomRightCorner}]
                </text>
              </g>

              {/* Front Roadway Banner */}
              <g transform="translate(0, -42)">
                <rect
                  x={0}
                  y={0}
                  width={plotPixelW}
                  height={22}
                  rx="3"
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth="1"
                />
                <text
                  x={plotPixelW / 2}
                  y={14}
                  fill="#f8fafc"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  ROADWAY ({project.plot.roadWidth || 30} ft) · PLOT FACING [{topCompass}]
                </text>
              </g>

              {/* Setback Envelope & Clear Setback Dimension Callouts */}
              {showSetbacks && (
                <g className="pointer-events-none">
                  <rect
                    x={project.plot.setbacks.left * scale}
                    y={project.plot.setbacks.front * scale}
                    width={
                      (project.plot.width -
                        project.plot.setbacks.left -
                        project.plot.setbacks.right) *
                      scale
                    }
                    height={
                      (project.plot.length -
                        project.plot.setbacks.front -
                        project.plot.setbacks.rear) *
                      scale
                    }
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.2"
                    strokeDasharray="6,4"
                  />
                  {/* Front Setback Label */}
                  {project.plot.setbacks.front > 0 && (
                    <text
                      x={plotPixelW / 2}
                      y={(project.plot.setbacks.front * scale) / 2 + 3}
                      textAnchor="middle"
                      fill="#10b981"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9"
                      fontWeight="bold"
                    >
                      Front Setback: {project.plot.setbacks.front} ft
                    </text>
                  )}
                  {/* Rear Setback Label */}
                  {project.plot.setbacks.rear > 0 && (
                    <text
                      x={plotPixelW / 2}
                      y={plotPixelH - (project.plot.setbacks.rear * scale) / 2 + 3}
                      textAnchor="middle"
                      fill="#10b981"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9"
                      fontWeight="bold"
                    >
                      Rear Setback: {project.plot.setbacks.rear} ft
                    </text>
                  )}
                  {/* Left Setback Label */}
                  {project.plot.setbacks.left > 0 && (
                    <text
                      x={(project.plot.setbacks.left * scale) / 2}
                      y={plotPixelH / 2}
                      textAnchor="middle"
                      fill="#10b981"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9"
                      fontWeight="bold"
                      transform={`rotate(-90, ${(project.plot.setbacks.left * scale) / 2}, ${plotPixelH / 2})`}
                    >
                      Left: {project.plot.setbacks.left} ft
                    </text>
                  )}
                  {/* Right Setback Label */}
                  {project.plot.setbacks.right > 0 && (
                    <text
                      x={plotPixelW - (project.plot.setbacks.right * scale) / 2}
                      y={plotPixelH / 2}
                      textAnchor="middle"
                      fill="#10b981"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9"
                      fontWeight="bold"
                      transform={`rotate(90, ${plotPixelW - (project.plot.setbacks.right * scale) / 2}, ${plotPixelH / 2})`}
                    >
                      Right: {project.plot.setbacks.right} ft
                    </text>
                  )}
                </g>
              )}

              {/* Outer Plot Boundary Dimension Lines */}
              {showDimensions && (
                <g
                  className="pointer-events-none"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="10"
                  fill="#38bdf8"
                >
                  <line x1={0} y1={-10} x2={plotPixelW} y2={-10} stroke="#38bdf8" strokeWidth="1" />
                  <line x1={0} y1={-14} x2={0} y2={-6} stroke="#38bdf8" strokeWidth="1.2" />
                  <line x1={plotPixelW} y1={-14} x2={plotPixelW} y2={-6} stroke="#38bdf8" strokeWidth="1.2" />
                  <text x={plotPixelW / 2} y={-13} textAnchor="middle" fontWeight="bold">
                    {formatDimValue(project.plot.width)} {project.plot.unit}
                  </text>

                  <line x1={-10} y1={0} x2={-10} y2={plotPixelH} stroke="#38bdf8" strokeWidth="1" />
                  <line x1={-14} y1={0} x2={-6} y2={0} stroke="#38bdf8" strokeWidth="1.2" />
                  <line x1={-14} y1={plotPixelH} x2={-6} y2={plotPixelH} stroke="#38bdf8" strokeWidth="1.2" />
                  <text
                    x={-15}
                    y={plotPixelH / 2}
                    textAnchor="middle"
                    transform={`rotate(-90, -15, ${plotPixelH / 2})`}
                    fontWeight="bold"
                  >
                    {formatDimValue(project.plot.length)} {project.plot.unit}
                  </text>
                </g>
              )}
            </g>

            {/* Render Architectural Rooms */}
            <g>
              {rooms.map(room => {
                const rx = room.x * scale;
                const ry = room.y * scale;
                const rw = room.width * scale;
                const rh = room.height * scale;
                const isSelected = room.id === selectedRoomId;
                const labelLayout = computeRoomLabelLayout(room, placedLabelBoxes);
                const vastuEval = showVastuZones
                  ? evaluateSingleRoom(room, currentFloor.floorName, project)
                  : null;

                return (
                  <g
                    key={room.id}
                    className="pointer-events-auto cursor-move"
                    onClick={e => {
                      e.stopPropagation();
                      onSelectRoom(room.id);
                    }}
                    onMouseDown={e => {
                      e.stopPropagation();
                      onSelectRoom(room.id);
                      setDraggedRoomId(room.id);
                      if (containerRef.current) {
                        const rect = containerRef.current.getBoundingClientRect();
                        const mousePlotX = (e.clientX - rect.left - pan.x) / (scale * zoom);
                        const mousePlotY = (e.clientY - rect.top - pan.y) / (scale * zoom);
                        setDragOffset({ x: mousePlotX - room.x, y: mousePlotY - room.y });
                      }
                    }}
                  >
                    {/* Room Floor Surface */}
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill={isSelected ? '#1e3a5f' : roomFillColors[room.category] || '#0f172a'}
                    />

                    {/* Staircase Architectural Treads Symbol */}
                    {room.category === 'staircase' && (
                      <g clipPath={`url(#clip-room-${room.id})`} className="pointer-events-none" opacity={0.45}>
                        {Array.from({ length: 8 }).map((_, idx) => {
                          const isWide = rw >= rh;
                          const pos = isWide
                            ? rx + ((idx + 1) * rw) / 9
                            : ry + ((idx + 1) * rh) / 9;
                          return isWide ? (
                            <line
                              key={idx}
                              x1={pos}
                              y1={ry + 3}
                              x2={pos}
                              y2={ry + rh - 3}
                              stroke="#94a3b8"
                              strokeWidth="1.2"
                            />
                          ) : (
                            <line
                              key={idx}
                              x1={rx + 3}
                              y1={pos}
                              x2={rx + rw - 3}
                              y2={pos}
                              stroke="#94a3b8"
                              strokeWidth="1.2"
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* Double-Line Architectural Masonry Wall Perimeter */}
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill="none"
                      stroke={isSelected ? '#38bdf8' : '#cbd5e1'}
                      strokeWidth={isSelected ? '3.5' : '3'}
                    />
                    <rect
                      x={rx + 2.5}
                      y={ry + 2.5}
                      width={Math.max(2, rw - 5)}
                      height={Math.max(2, rh - 5)}
                      fill="none"
                      stroke={isSelected ? '#7dd3fc' : 'rgba(148, 163, 184, 0.35)'}
                      strokeWidth="0.8"
                    />

                    {/* Subtle Furniture Symbols (clipped strictly inside room) */}
                    {showFurniture && room.furniture.length > 0 && (
                      <g clipPath={`url(#clip-room-${room.id})`} className="pointer-events-none" opacity={0.38}>
                        {room.furniture.map(furn => {
                          const fx = rx + furn.x * scale;
                          const fy = ry + furn.y * scale;
                          const fw = furn.width * scale;
                          const fh = furn.height * scale;
                          return (
                            <g key={furn.id} transform={`translate(${fx}, ${fy})`}>
                              {furn.type === 'bed' && (
                                <g>
                                  <rect x={0} y={0} width={fw} height={fh} fill="#334155" stroke="#94a3b8" rx="2" />
                                  <rect x={fw * 0.1} y={fh * 0.08} width={fw * 0.34} height={fh * 0.2} fill="#cbd5e1" rx="1.5" />
                                  <rect x={fw * 0.56} y={fh * 0.08} width={fw * 0.34} height={fh * 0.2} fill="#cbd5e1" rx="1.5" />
                                </g>
                              )}
                              {furn.type === 'sofa' && (
                                <rect x={0} y={0} width={fw} height={fh} fill="#1e40af" stroke="#60a5fa" rx="3" />
                              )}
                              {furn.type === 'dining_table' && (
                                <rect x={0} y={0} width={fw} height={fh} fill="#78350f" stroke="#d97706" rx="3" />
                              )}
                              {furn.type === 'kitchen_counter' && (
                                <rect x={0} y={0} width={fw} height={fh} fill="#475569" stroke="#cbd5e1" />
                              )}
                              {furn.type === 'toilet' && (
                                <ellipse cx={fw / 2} cy={fh / 2} rx={fw * 0.42} ry={fh * 0.42} fill="#e2e8f0" stroke="#64748b" />
                              )}
                              {furn.type === 'car' && (
                                <rect x={0} y={0} width={fw} height={fh} fill="#0369a1" stroke="#38bdf8" rx="6" />
                              )}
                            </g>
                          );
                        })}
                      </g>
                    )}

                    {/* Doors Rendering */}
                    {room.doors.map((door, dIdx) => {
                      const dw = Math.min(door.width * scale, (door.wall === 'top' || door.wall === 'bottom' ? rw : rh) - 6);
                      if (dw <= 4) return null;
                      const posPx = Math.max(
                        3,
                        Math.min(
                          (door.wall === 'top' || door.wall === 'bottom' ? rw : rh) - dw - 3,
                          door.position * scale
                        )
                      );

                      let dx = rx;
                      let dy = ry;
                      let pathD = '';

                      if (door.wall === 'bottom') {
                        dx = rx + posPx;
                        dy = ry + rh;
                        pathD = `M ${dx} ${dy} L ${dx + dw} ${dy} A ${dw} ${dw} 0 0 0 ${dx} ${dy - dw} Z`;
                      } else if (door.wall === 'top') {
                        dx = rx + posPx;
                        dy = ry;
                        pathD = `M ${dx} ${dy} L ${dx + dw} ${dy} A ${dw} ${dw} 0 0 1 ${dx} ${dy + dw} Z`;
                      } else if (door.wall === 'left') {
                        dx = rx;
                        dy = ry + posPx;
                        pathD = `M ${dx} ${dy} L ${dx} ${dy + dw} A ${dw} ${dw} 0 0 1 ${dx + dw} ${dy} Z`;
                      } else {
                        dx = rx + rw;
                        dy = ry + posPx;
                        pathD = `M ${dx} ${dy} L ${dx} ${dy + dw} A ${dw} ${dw} 0 0 0 ${dx - dw} ${dy} Z`;
                      }

                      return (
                        <g key={door.id || dIdx} className="pointer-events-none">
                          <line
                            x1={dx}
                            y1={dy}
                            x2={door.wall === 'left' || door.wall === 'right' ? dx : dx + dw}
                            y2={door.wall === 'top' || door.wall === 'bottom' ? dy : dy + dw}
                            stroke="#0b1526"
                            strokeWidth="4.5"
                          />
                          <path
                            d={pathD}
                            fill="rgba(56, 189, 248, 0.10)"
                            stroke="#38bdf8"
                            strokeWidth="0.9"
                            strokeDasharray="3,2"
                          />
                        </g>
                      );
                    })}

                    {/* Windows Rendering */}
                    {room.windows.map((win, wIdx) => {
                      const span = win.wall === 'top' || win.wall === 'bottom' ? rw : rh;
                      const ww = Math.min(win.width * scale, span - 6);
                      if (ww <= 4) return null;
                      const posPx = Math.max(3, Math.min(span - ww - 3, win.position * scale));

                      let wx = rx;
                      let wy = ry;
                      let isHoriz = true;

                      if (win.wall === 'top') {
                        wx = rx + posPx;
                        wy = ry;
                      } else if (win.wall === 'bottom') {
                        wx = rx + posPx;
                        wy = ry + rh;
                      } else if (win.wall === 'left') {
                        wx = rx;
                        wy = ry + posPx;
                        isHoriz = false;
                      } else {
                        wx = rx + rw;
                        wy = ry + posPx;
                        isHoriz = false;
                      }

                      return (
                        <g key={win.id || wIdx} className="pointer-events-none">
                          {isHoriz ? (
                            <>
                              <rect x={wx} y={wy - 2.5} width={ww} height={5} fill="#0284c7" stroke="#bae6fd" strokeWidth="0.6" />
                              <line x1={wx} y1={wy} x2={wx + ww} y2={wy} stroke="#ffffff" strokeWidth="0.9" />
                            </>
                          ) : (
                            <>
                              <rect x={wx - 2.5} y={wy} width={5} height={ww} fill="#0284c7" stroke="#bae6fd" strokeWidth="0.6" />
                              <line x1={wx} y1={wy} x2={wx} y2={wy + ww} stroke="#ffffff" strokeWidth="0.9" />
                            </>
                          )}
                        </g>
                      );
                    })}

                    {/* Vastu Corner Status Dot */}
                    {vastuEval && rw >= 48 && rh >= 40 && (
                      <g className="pointer-events-none">
                        <circle
                          cx={rx + rw - 9}
                          cy={ry + 9}
                          r="3.8"
                          fill={
                            vastuEval.status === 'compliant'
                              ? '#10b981'
                              : vastuEval.status === 'partial'
                              ? '#f59e0b'
                              : '#ef4444'
                          }
                          stroke="#0f172a"
                          strokeWidth="1"
                        />
                      </g>
                    )}

                    {/* Clipped Architectural Room Name & Dimension Tag (Req 16) */}
                    {(showRoomLabels || showDimensions) && (
                      <g clipPath={`url(#clip-room-${room.id})`} className="pointer-events-none">
                        <rect
                          x={labelLayout.cx - labelLayout.pillW / 2}
                          y={labelLayout.cy - labelLayout.pillH / 2}
                          width={labelLayout.pillW}
                          height={labelLayout.pillH}
                          rx="3.5"
                          fill="rgba(10, 18, 34, 0.88)"
                          stroke="rgba(148, 163, 184, 0.28)"
                          strokeWidth="0.8"
                        />
                        {(() => {
                          const linesToRender: Array<{ text: string; isDim: boolean }> = [];
                          if (showRoomLabels) {
                            labelLayout.nameLines.forEach(nl => linesToRender.push({ text: nl, isDim: false }));
                          }
                          if (showDimensions) {
                            linesToRender.push({ text: labelLayout.dimText, isDim: true });
                          }
                          const blockHeight = (linesToRender.length - 1) * labelLayout.lineStep;
                          const startY = labelLayout.cy - blockHeight / 2 + labelLayout.nameFontSize * 0.34;

                          return linesToRender.map((ln, idx) => (
                            <text
                              key={idx}
                              x={labelLayout.cx}
                              y={startY + idx * labelLayout.lineStep}
                              textAnchor="middle"
                              fill={ln.isDim ? '#7dd3fc' : '#f8fafc'}
                              fontSize={ln.isDim ? labelLayout.dimFontSize : labelLayout.nameFontSize}
                              fontFamily={
                                ln.isDim
                                  ? 'JetBrains Mono, monospace'
                                  : 'Plus Jakarta Sans, sans-serif'
                              }
                              fontWeight={ln.isDim ? '600' : '800'}
                              letterSpacing={ln.isDim ? '0' : '0.03em'}
                            >
                              {ln.text}
                            </text>
                          ));
                        })()}
                      </g>
                    )}

                    {/* Resize Handles when Selected */}
                    {isSelected && (
                      <g className="pointer-events-auto">
                        <circle
                          cx={rx + rw}
                          cy={ry + rh / 2}
                          r="4.5"
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          className="cursor-ew-resize"
                          onMouseDown={e => {
                            e.stopPropagation();
                            setIsResizing('e');
                            setResizeStart({
                              w: room.width,
                              h: room.height,
                              mouseX: e.clientX,
                              mouseY: e.clientY
                            });
                          }}
                        />
                        <circle
                          cx={rx + rw / 2}
                          cy={ry + rh}
                          r="4.5"
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          className="cursor-ns-resize"
                          onMouseDown={e => {
                            e.stopPropagation();
                            setIsResizing('s');
                            setResizeStart({
                              w: room.width,
                              h: room.height,
                              mouseX: e.clientX,
                              mouseY: e.clientY
                            });
                          }}
                        />
                        <circle
                          cx={rx + rw}
                          cy={ry + rh}
                          r="5.5"
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="2"
                          className="cursor-nwse-resize"
                          onMouseDown={e => {
                            e.stopPropagation();
                            setIsResizing('se');
                            setResizeStart({
                              w: room.width,
                              h: room.height,
                              mouseX: e.clientX,
                              mouseY: e.clientY
                            });
                          }}
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* ARCHITECTURAL PLOT BADGE (Matches 3D & Dossier Reference) */}
        <div className="absolute top-3 left-3 pointer-events-none bg-slate-900/95 border border-slate-700 px-3.5 py-1.5 rounded-xl shadow-xl flex items-center gap-2 text-white font-mono text-xs z-10">
          <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/30" />
          <span className="font-bold text-emerald-400">{project.plot.width}&apos; × {project.plot.length}&apos;</span>
          <span className="text-slate-500">·</span>
          <span className="font-bold text-sky-300">{project.plot.facing}-Facing ({DIRECTION_READABLE_NAMES[project.plot.facing]})</span>
        </div>

        {/* Accurate Dynamic 8-Direction North Compass Rose */}
        <div className="absolute top-3 right-3 pointer-events-none bg-slate-900/95 border border-slate-700 px-3.5 py-2.5 rounded-xl flex flex-col items-center shadow-xl">
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div
              ref={compassRingRef}
              className="w-full h-full relative flex items-center justify-center transition-transform duration-300"
            >
              <div className="w-12 h-12 rounded-full border border-slate-600" />
              {/* North Red Pointer */}
              <div className="absolute top-3 w-0 h-0 border-l-[4.5px] border-l-transparent border-r-[4.5px] border-r-transparent border-b-[15px] border-b-red-500" />
              {/* South Slate Pointer */}
              <div className="absolute bottom-3 w-0 h-0 border-l-[4.5px] border-l-transparent border-r-[4.5px] border-r-transparent border-t-[15px] border-t-slate-500" />
              <span className="absolute -top-1 font-mono text-[10px] font-extrabold text-red-400">N</span>
              <span className="absolute top-1.5 right-1 font-mono text-[7px] font-semibold text-slate-400">NE</span>
              <span className="absolute -right-0.5 font-mono text-[9px] font-bold text-sky-300">E</span>
              <span className="absolute bottom-1.5 right-1 font-mono text-[7px] font-semibold text-slate-400">SE</span>
              <span className="absolute -bottom-1 font-mono text-[9px] font-bold text-amber-300">S</span>
              <span className="absolute bottom-1.5 left-1 font-mono text-[7px] font-semibold text-slate-400">SW</span>
              <span className="absolute -left-0.5 font-mono text-[9px] font-bold text-sky-300">W</span>
              <span className="absolute top-1.5 left-1 font-mono text-[7px] font-semibold text-slate-400">NW</span>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-emerald-400 mt-1 tabular-nums">
            Facing: {DIRECTION_READABLE_NAMES[project.plot.facing]} ({project.plot.facing})
          </span>
        </div>

        {/* Compact Bottom Status Hint */}
        <div className="hidden sm:flex absolute bottom-2.5 left-3 pointer-events-none bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-md text-[10.5px] text-slate-400 items-center gap-3">
          <span>Scroll to zoom · Drag canvas to pan · Click room for Vastu &amp; dimensions</span>
        </div>
      </div>
    </div>
  );
};
