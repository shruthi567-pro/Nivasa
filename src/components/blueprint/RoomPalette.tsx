import React from 'react';
import { RoomCategory, FlooringType, Room, Project } from '../../types';
import { ROOM_VASTU_RULES, getTargetCoordinatesForDirection } from '../../services/vastuEngine';
import {
  Bed,
  Sofa,
  Utensils,
  Bath,
  SunMedium,
  Flame,
  Compass,
  Car,
  BookOpen,
  Layers,
  Plus,
  Wrench,
  X
} from 'lucide-react';

interface RoomPaletteProps {
  project: Project;
  onAddRoom: (room: Partial<Room>) => void;
  onClose?: () => void;
}

interface StandardRoomTemplate {
  name: string;
  category: RoomCategory;
  defaultW: number;
  defaultH: number;
  flooring: FlooringType;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  vastuZone: string;
}

const STANDARD_ROOMS: StandardRoomTemplate[] = [
  {
    name: 'MASTER BEDROOM',
    category: 'master_bedroom',
    defaultW: 14,
    defaultH: 12,
    flooring: 'hardwood',
    color: '#4338ca',
    icon: Bed,
    vastuZone: 'South-West (Nairutya)'
  },
  {
    name: 'BEDROOM 2',
    category: 'bedroom',
    defaultW: 12,
    defaultH: 11,
    flooring: 'hardwood',
    color: '#2563eb',
    icon: Bed,
    vastuZone: 'West / South / NW'
  },
  {
    name: 'GUEST ROOM',
    category: 'guest_room',
    defaultW: 12,
    defaultH: 11,
    flooring: 'hardwood',
    color: '#1d4ed8',
    icon: Bed,
    vastuZone: 'North-West (Vayavya)'
  },
  {
    name: 'LIVING ROOM',
    category: 'living',
    defaultW: 16,
    defaultH: 14,
    flooring: 'marble',
    color: '#1e3a8a',
    icon: Sofa,
    vastuZone: 'North / East / NE'
  },
  {
    name: 'KITCHEN',
    category: 'kitchen',
    defaultW: 10,
    defaultH: 9,
    flooring: 'ceramic_tile',
    color: '#b45309',
    icon: Flame,
    vastuZone: 'South-East (Agni)'
  },
  {
    name: 'DINING AREA',
    category: 'dining',
    defaultW: 11,
    defaultH: 10,
    flooring: 'marble',
    color: '#0d9488',
    icon: Utensils,
    vastuZone: 'West / East'
  },
  {
    name: 'BATHROOM',
    category: 'bathroom',
    defaultW: 8,
    defaultH: 5,
    flooring: 'ceramic_tile',
    color: '#0891b2',
    icon: Bath,
    vastuZone: 'North-West / West'
  },
  {
    name: 'COMMON TOILET',
    category: 'common_toilet',
    defaultW: 7,
    defaultH: 5,
    flooring: 'ceramic_tile',
    color: '#0e7490',
    icon: Bath,
    vastuZone: 'North-West / West'
  },
  {
    name: 'POOJA ROOM',
    category: 'pooja',
    defaultW: 6,
    defaultH: 6,
    flooring: 'marble',
    color: '#d97706',
    icon: SunMedium,
    vastuZone: 'North-East (Ishanya)'
  },
  {
    name: 'STAIRCASE',
    category: 'staircase',
    defaultW: 9,
    defaultH: 7,
    flooring: 'granite',
    color: '#64748b',
    icon: Layers,
    vastuZone: 'South / West / SW'
  },
  {
    name: 'STUDY ROOM',
    category: 'study',
    defaultW: 10,
    defaultH: 9,
    flooring: 'hardwood',
    color: '#7c3aed',
    icon: BookOpen,
    vastuZone: 'East / North / West'
  },
  {
    name: 'BALCONY',
    category: 'balcony',
    defaultW: 10,
    defaultH: 5,
    flooring: 'slate',
    color: '#059669',
    icon: Layers,
    vastuZone: 'North / East / NE'
  },
  {
    name: 'UTILITY ROOM',
    category: 'utility',
    defaultW: 8,
    defaultH: 6,
    flooring: 'ceramic_tile',
    color: '#475569',
    icon: Wrench,
    vastuZone: 'South-East / NW'
  },
  {
    name: 'PARKING',
    category: 'car_porch',
    defaultW: 12,
    defaultH: 12,
    flooring: 'slate',
    color: '#475569',
    icon: Car,
    vastuZone: 'North-West / North / East'
  }
];

export const RoomPalette: React.FC<RoomPaletteProps> = ({ project, onAddRoom, onClose }) => {
  const currentFloor = project.floors.find(f => f.floorNumber === project.activeFloorNumber) || project.floors[0];

  const handleInsert = (tmpl: StandardRoomTemplate) => {
    const rule = ROOM_VASTU_RULES[tmpl.category];
    const preferredDir = rule?.ideal[0] || 'E';
    const maxW = Math.min(tmpl.defaultW, Math.max(5, project.plot.width - project.plot.setbacks.left - project.plot.setbacks.right));
    const maxH = Math.min(tmpl.defaultH, Math.max(5, project.plot.length - project.plot.setbacks.front - project.plot.setbacks.rear));
    const targetCoords = getTargetCoordinatesForDirection(preferredDir, maxW, maxH, project);

    onAddRoom({
      name: tmpl.name,
      category: tmpl.category,
      floor: project.activeFloorNumber,
      x: targetCoords.x,
      y: targetCoords.y,
      width: maxW,
      height: maxH,
      color: tmpl.color,
      flooring: tmpl.flooring,
      doors: tmpl.category === 'car_porch'
        ? []
        : [{ id: `d-${Date.now()}`, wall: 'bottom', position: Math.max(0.5, maxW / 2 - 1.5), width: Math.min(3, maxW - 1), swingDirection: 'inside' }],
      windows: tmpl.category === 'car_porch' || tmpl.category === 'staircase'
        ? []
        : [{ id: `w-${Date.now()}`, wall: 'top', position: Math.max(0.5, maxW / 2 - 1.5), width: Math.min(3.5, maxW - 1.5) }],
      furniture: []
    });
  };

  return (
    <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full overflow-hidden shrink-0 z-10">
      <div className="p-3 border-b border-slate-800 flex items-center justify-between">
        <div className="min-w-0">
          <h3 className="font-bold text-white text-xs truncate">Architectural Room Library</h3>
          <p className="text-[10.5px] text-slate-400 truncate">Places into Vastu zone on {currentFloor?.floorName}</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {STANDARD_ROOMS.map((tmpl) => {
          const Icon = tmpl.icon;
          return (
            <div
              key={tmpl.name}
              onClick={() => handleInsert(tmpl)}
              className="p-2 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 hover:border-emerald-500/50 cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-6 h-6 rounded flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: tmpl.color }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-200 group-hover:text-emerald-400 transition-colors truncate">
                      {tmpl.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {tmpl.defaultW} ft × {tmpl.defaultH} ft
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="p-1 rounded bg-slate-700 group-hover:bg-emerald-600 text-slate-300 group-hover:text-white transition-colors shrink-0"
                  title="Insert Room in Vastu Zone"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="mt-1.5 pt-1 border-t border-slate-700/40 text-[10px] text-amber-400/90 flex items-center gap-1 font-mono">
                <Compass className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">Ideal: {tmpl.vastuZone}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
