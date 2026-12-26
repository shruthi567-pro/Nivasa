import React from 'react';
import { Room, FlooringType, Project, RoomCategory } from '../../types';
import {
  evaluateSingleRoom,
  getWallCompassDirection
} from '../../services/vastuEngine';
import {
  Trash2,
  X,
  Compass,
  CheckCircle2,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';

interface RoomInspectorProps {
  room: Room | null;
  project: Project;
  onUpdateRoom: (changes: Partial<Room>) => void;
  onDeleteRoom: () => void;
  onClose: () => void;
}

export const RoomInspector: React.FC<RoomInspectorProps> = ({
  room,
  project,
  onUpdateRoom,
  onDeleteRoom,
  onClose
}) => {
  if (!room) return null;

  const currentFloor = project.floors.find(f => f.floorNumber === room.floor) || project.floors[0];
  const vastuEval = evaluateSingleRoom(room, currentFloor?.floorName || 'Floor', project);
  const roomArea = (room.width * room.height).toFixed(0);

  const handleAddDoor = (wall: 'top' | 'bottom' | 'left' | 'right') => {
    const span = wall === 'top' || wall === 'bottom' ? room.width : room.height;
    const width = Math.min(3, Math.max(2, span - 1));
    const newDoor = {
      id: `door-${Date.now()}`,
      wall,
      position: Math.max(0.5, Math.round((span - width) / 2 * 2) / 2),
      width,
      swingDirection: 'inside' as const
    };
    onUpdateRoom({ doors: [...room.doors, newDoor] });
  };

  const handleAddWindow = (wall: 'top' | 'bottom' | 'left' | 'right') => {
    const span = wall === 'top' || wall === 'bottom' ? room.width : room.height;
    const width = Math.min(4, Math.max(1.5, span - 1.5));
    const newWin = {
      id: `win-${Date.now()}`,
      wall,
      position: Math.max(0.5, Math.round((span - width) / 2 * 2) / 2),
      width
    };
    onUpdateRoom({ windows: [...room.windows, newWin] });
  };

  const walls: Array<'top' | 'right' | 'bottom' | 'left'> = ['top', 'right', 'bottom', 'left'];

  return (
    <div className="w-72 bg-slate-900 border-l border-slate-800 flex flex-col h-full overflow-hidden text-xs text-slate-300 shrink-0 z-10">
      {/* Header */}
      <div className="p-3 border-b border-slate-800 flex items-center justify-between">
        <div className="min-w-0">
          <h3 className="font-bold text-white truncate">Room &amp; Vastu Inspector</h3>
          <p className="text-[10.5px] text-slate-400 font-mono truncate">
            Zone: {vastuEval.compassLabel}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Live Vastu Status Card */}
        <div
          className={`p-3 rounded-xl border space-y-2 ${
            vastuEval.status === 'compliant'
              ? 'bg-emerald-950/35 border-emerald-700/50'
              : vastuEval.status === 'partial'
              ? 'bg-amber-950/35 border-amber-700/50'
              : 'bg-red-950/35 border-red-700/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-white">
              {vastuEval.status === 'compliant' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>
                {vastuEval.status === 'compliant'
                  ? 'Vastu Compliant'
                  : vastuEval.status === 'partial'
                  ? 'Partially Compliant'
                  : 'Vastu Deviation'}
              </span>
            </div>
            <span className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-slate-900/80 text-white">
              {vastuEval.score}%
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-snug">
            {vastuEval.issue || vastuEval.suggestion}
          </p>

          <div className="text-[10.5px] text-slate-400 space-y-0.5 pt-1 border-t border-slate-700/50">
            <div><strong className="text-slate-200">Preferred:</strong> {vastuEval.recommendedLabel}</div>
            <div><strong className="text-slate-200">Doors:</strong> {vastuEval.doorAnalysis}</div>
            <div><strong className="text-slate-200">Windows:</strong> {vastuEval.windowAnalysis}</div>
          </div>

          {vastuEval.alternativePlacement && !room.vastuOverride && (
            <button
              type="button"
              onClick={() =>
                onUpdateRoom({
                  x: vastuEval.alternativePlacement!.targetX,
                  y: vastuEval.alternativePlacement!.targetY
                })
              }
              className="w-full py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Move to {vastuEval.alternativePlacement.targetDirection} Zone</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

          {/* User Override Option */}
          <label className="flex items-center gap-2 pt-1 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(room.vastuOverride)}
              onChange={(e) => onUpdateRoom({ vastuOverride: e.target.checked })}
              className="rounded border-slate-600 text-emerald-500 focus:ring-0"
            />
            <span>Override Vastu suggestion (keep custom spot)</span>
          </label>
        </div>

        {/* Room Label & Category */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-slate-400 font-medium mb-1">Room Name (Blueprint Label)</label>
            <input
              type="text"
              value={room.name}
              onChange={(e) => onUpdateRoom({ name: e.target.value.toUpperCase() })}
              className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1">Room Function</label>
            <select
              value={room.category}
              onChange={(e) => onUpdateRoom({ category: e.target.value as RoomCategory })}
              className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="master_bedroom">Master Bedroom</option>
              <option value="bedroom">Bedroom</option>
              <option value="guest_room">Guest Room</option>
              <option value="living">Living Room</option>
              <option value="kitchen">Kitchen</option>
              <option value="dining">Dining Area</option>
              <option value="bathroom">Bathroom</option>
              <option value="common_toilet">Common Toilet</option>
              <option value="pooja">Pooja Room</option>
              <option value="staircase">Staircase</option>
              <option value="study">Study Room</option>
              <option value="balcony">Balcony</option>
              <option value="utility">Utility Room</option>
              <option value="car_porch">Parking</option>
            </select>
          </div>
        </div>

        {/* Room Dimensions */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-400 font-medium mb-1">Width (ft)</label>
            <input
              type="number"
              min="4"
              max={project.plot.width}
              step="0.5"
              value={room.width}
              onChange={(e) => onUpdateRoom({ width: Math.max(4, parseFloat(e.target.value) || 4) })}
              className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-400 font-medium mb-1">Length (ft)</label>
            <input
              type="number"
              min="4"
              max={project.plot.length}
              step="0.5"
              value={room.height}
              onChange={(e) => onUpdateRoom({ height: Math.max(4, parseFloat(e.target.value) || 4) })}
              className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white font-mono"
            />
          </div>
        </div>

        <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700/60 flex items-center justify-between font-mono">
          <span className="text-slate-400">Room Area:</span>
          <span className="text-emerald-400 font-bold">{room.width} ft × {room.height} ft ({roomArea} sq.ft)</span>
        </div>

        {/* Flooring Material */}
        <div>
          <label className="block text-slate-400 font-medium mb-1">Flooring Finish</label>
          <select
            value={room.flooring}
            onChange={(e) => onUpdateRoom({ flooring: e.target.value as FlooringType })}
            className="w-full bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="hardwood">Hardwood Parquet</option>
            <option value="marble">Italian White Marble</option>
            <option value="ceramic_tile">Vitrified Ceramic Tile</option>
            <option value="slate">Slate Grey Tile</option>
            <option value="granite">Polished Granite</option>
          </select>
        </div>

        {/* Doors with Wall Compass Directions */}
        <div className="pt-2 border-t border-slate-800">
          <div className="font-semibold text-slate-200 mb-1.5">Doors ({room.doors.length}) — Add by Direction</div>
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {walls.map(w => {
              const dir = getWallCompassDirection(w, project.plot.facing);
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleAddDoor(w)}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-sky-400 rounded text-[10.5px] border border-slate-700 font-mono"
                >
                  + {w.toUpperCase()} [{dir}]
                </button>
              );
            })}
          </div>
          {room.doors.map((d, idx) => (
            <div key={d.id || idx} className="bg-slate-800/50 p-2 rounded mb-1 flex items-center justify-between text-[11px]">
              <span>{d.wall.toUpperCase()} [{getWallCompassDirection(d.wall, project.plot.facing)}] · {d.width} ft</span>
              <button
                onClick={() => onUpdateRoom({ doors: room.doors.filter((_, i) => i !== idx) })}
                className="text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Windows with Wall Compass Directions */}
        <div className="pt-2 border-t border-slate-800">
          <div className="font-semibold text-slate-200 mb-1.5">Windows ({room.windows.length}) — Add by Direction</div>
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {walls.map(w => {
              const dir = getWallCompassDirection(w, project.plot.facing);
              const isSolar = ['N', 'NE', 'E'].includes(dir);
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleAddWindow(w)}
                  className={`px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-[10.5px] border font-mono ${
                    isSolar ? 'text-emerald-400 border-emerald-700/60' : 'text-slate-300 border-slate-700'
                  }`}
                >
                  + {w.toUpperCase()} [{dir}]
                </button>
              );
            })}
          </div>
          {room.windows.map((w, idx) => (
            <div key={w.id || idx} className="bg-slate-800/50 p-2 rounded mb-1 flex items-center justify-between text-[11px]">
              <span>{w.wall.toUpperCase()} [{getWallCompassDirection(w.wall, project.plot.facing)}] · {w.width} ft</span>
              <button
                onClick={() => onUpdateRoom({ windows: room.windows.filter((_, i) => i !== idx) })}
                className="text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Delete Room Action */}
        <div className="pt-3 border-t border-slate-800">
          <button
            onClick={onDeleteRoom}
            className="w-full py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Room</span>
          </button>
        </div>
      </div>
    </div>
  );
};
