import React, { useState } from 'react';
import { Project, FacingDirection, MeasurementUnit, VastuPlanningMode, FloorPlanStyle } from '../../types';
import { generateArchitecturalFloorPlan } from '../../services/blueprintGenerator';
import {
  Building2,
  Compass,
  Layers,
  Sparkles,
  X,
  Ruler
} from 'lucide-react';
import { APP_IMAGES } from '../../assets/projectImages';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (project: Project) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  onClose,
  onCreateProject
}) => {
  if (!isOpen) return null;

  const [title, setTitle] = useState<string>('NIVASA Residence');
  const [clientName, setClientName] = useState<string>('Sahana.C.J & Shruthi.M');
  const [plotWidth, setPlotWidth] = useState<number>(30);
  const [plotLength, setPlotLength] = useState<number>(50);
  const [facing, setFacing] = useState<FacingDirection>('E');
  const [unit] = useState<MeasurementUnit>('ft');
  const [vastuMode, setVastuMode] = useState<VastuPlanningMode>('strict');

  const [frontSetback, setFrontSetback] = useState<number>(5);
  const [rearSetback, setRearSetback] = useState<number>(4);
  const [leftSetback, setLeftSetback] = useState<number>(3);
  const [rightSetback, setRightSetback] = useState<number>(3);

  const [bhkType, setBhkType] = useState<'1BHK' | '2BHK' | '3BHK' | '4BHK' | 'Villa' | 'Duplex'>('Duplex');
  const [floorPlanStyle, setFloorPlanStyle] = useState<FloorPlanStyle>('Modern');
  const [floorsCount, setFloorsCount] = useState<number>(2);
  const [includePooja, setIncludePooja] = useState<boolean>(true);
  const [includeBalcony, setIncludeBalcony] = useState<boolean>(true);
  const [includeCarPorch, setIncludeCarPorch] = useState<boolean>(true);
  const [includeDining, setIncludeDining] = useState<boolean>(true);
  const [includeStudy, setIncludeStudy] = useState<boolean>(true);

  const totalPlotArea = plotWidth * plotLength;

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();

    const newProj = generateArchitecturalFloorPlan({
      title,
      clientName,
      plot: {
        width: plotWidth,
        length: plotLength,
        unit,
        facing,
        setbacks: {
          front: frontSetback,
          rear: rearSetback,
          left: leftSetback,
          right: rightSetback
        },
        shape: 'rectangular',
        roadWidth: 30,
        waterStorageDirection: 'NE'
      },
      bhkType,
      houseLayoutType: bhkType === 'Duplex' ? 'duplex' : bhkType === 'Villa' ? 'triplex_villa' : 'standard',
      floorPlanStyle,
      floorsCount,
      includePooja,
      includeBalcony,
      includeCarPorch,
      includeDining,
      includeStudy,
      vastuMode
    });

    newProj.thumbnailUrl =
      floorPlanStyle === 'Traditional'
        ? APP_IMAGES.duplexContemporary
        : floorPlanStyle === 'Minimal'
          ? APP_IMAGES.urbanCompact
          : floorPlanStyle === 'Luxury'
            ? APP_IMAGES.villaModern
            : APP_IMAGES.modernHousePlan;
    newProj.vastuMode = vastuMode;
    onCreateProject(newProj);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-xs text-slate-300">
        <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Create New Residential Project</h2>
              <p className="text-[11px] text-slate-400">
                8-Direction Vastu Orientation &amp; Multi-Storey Blueprint Generator
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleGenerate} className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Project Name</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">Client / Owner Name</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-emerald-400" />
              <span>Plot Dimensions &amp; 8-Direction Facing</span>
            </h3>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Plot Width ({unit})</label>
                <input
                  type="number"
                  min="20"
                  max="120"
                  value={plotWidth}
                  onChange={(e) => setPlotWidth(parseFloat(e.target.value) || 20)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Plot Length ({unit})</label>
                <input
                  type="number"
                  min="25"
                  max="180"
                  value={plotLength}
                  onChange={(e) => setPlotLength(parseFloat(e.target.value) || 25)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Plot Road-Facing</label>
                <select
                  value={facing}
                  onChange={(e) => setFacing(e.target.value as FacingDirection)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  <option value="N">North (Kubera)</option>
                  <option value="NE">North-East (Ishanya)</option>
                  <option value="E">East (Indra)</option>
                  <option value="SE">South-East (Agneya)</option>
                  <option value="S">South (Yama)</option>
                  <option value="SW">South-West (Nairutya)</option>
                  <option value="W">West (Varuna)</option>
                  <option value="NW">North-West (Vayavya)</option>
                </select>
              </div>
            </div>

            <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-2 font-mono">
              <span>Total Site Area: <strong className="text-emerald-400">{totalPlotArea.toLocaleString()} sq.{unit}</strong></span>
              <span>·</span>
              <span>Buildable Footprint: ~{((plotWidth - leftSetback - rightSetback) * (plotLength - frontSetback - rearSetback)).toFixed(0)} sq.{unit}</span>
            </div>
          </div>

          {/* Vastu Planning Mode */}
          <div>
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>Vastu Planning Mode</span>
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'strict' as VastuPlanningMode, label: 'Strict Vastu' },
                { id: 'flexible' as VastuPlanningMode, label: 'Flexible Vastu' },
                { id: 'custom' as VastuPlanningMode, label: 'Custom + Suggestions' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVastuMode(m.id)}
                  className={`py-2 px-3 rounded-lg border font-semibold transition-colors ${
                    vastuMode === m.id
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Municipal Setbacks */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mandatory Setbacks ({unit})</span>
              </h3>
              <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                Front: {frontSetback}{unit} · Rear: {rearSetback}{unit} · Left: {leftSetback}{unit} · Right: {rightSetback}{unit}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {/* Front Setback */}
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-1.5">
                  <span>Front Road</span>
                  <span className="font-mono text-emerald-400 font-extrabold text-sm">{frontSetback} {unit}</span>
                </div>
                <div className="flex items-center justify-between gap-1 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setFrontSetback(v => Math.max(1, v - 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Decrease Front Setback"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    step="1"
                    value={frontSetback}
                    onChange={(e) => setFrontSetback(parseFloat(e.target.value) || 0)}
                    className="w-10 bg-transparent text-xs font-mono font-bold text-white text-center focus:outline-none"
                    title="Front Road Setback"
                  />
                  <button
                    type="button"
                    onClick={() => setFrontSetback(v => Math.min(20, v + 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Increase Front Setback"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-700/60 justify-center">
                  {[3, 5, 8, 10].map(num => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setFrontSetback(num)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                        frontSetback === num
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                      }`}
                    >
                      {num}&apos;
                    </button>
                  ))}
                </div>
              </div>

              {/* Rear Setback */}
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-1.5">
                  <span>Rear Yard</span>
                  <span className="font-mono text-emerald-400 font-extrabold text-sm">{rearSetback} {unit}</span>
                </div>
                <div className="flex items-center justify-between gap-1 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setRearSetback(v => Math.max(1, v - 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Decrease Rear Setback"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    step="1"
                    value={rearSetback}
                    onChange={(e) => setRearSetback(parseFloat(e.target.value) || 0)}
                    className="w-10 bg-transparent text-xs font-mono font-bold text-white text-center focus:outline-none"
                    title="Rear Yard Setback"
                  />
                  <button
                    type="button"
                    onClick={() => setRearSetback(v => Math.min(15, v + 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Increase Rear Setback"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-700/60 justify-center">
                  {[2, 3, 4, 5].map(num => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRearSetback(num)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                        rearSetback === num
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                      }`}
                    >
                      {num}&apos;
                    </button>
                  ))}
                </div>
              </div>

              {/* Left Setback */}
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-1.5">
                  <span>Left Side</span>
                  <span className="font-mono text-emerald-400 font-extrabold text-sm">{leftSetback} {unit}</span>
                </div>
                <div className="flex items-center justify-between gap-1 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setLeftSetback(v => Math.max(1, v - 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Decrease Left Setback"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    step="1"
                    value={leftSetback}
                    onChange={(e) => setLeftSetback(parseFloat(e.target.value) || 0)}
                    className="w-10 bg-transparent text-xs font-mono font-bold text-white text-center focus:outline-none"
                    title="Left Side Setback"
                  />
                  <button
                    type="button"
                    onClick={() => setLeftSetback(v => Math.min(15, v + 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Increase Left Setback"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-700/60 justify-center">
                  {[2, 3, 4, 5].map(num => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setLeftSetback(num)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                        leftSetback === num
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                      }`}
                    >
                      {num}&apos;
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Setback */}
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-1.5">
                  <span>Right Side</span>
                  <span className="font-mono text-emerald-400 font-extrabold text-sm">{rightSetback} {unit}</span>
                </div>
                <div className="flex items-center justify-between gap-1 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setRightSetback(v => Math.max(1, v - 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Decrease Right Setback"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    step="1"
                    value={rightSetback}
                    onChange={(e) => setRightSetback(parseFloat(e.target.value) || 0)}
                    className="w-10 bg-transparent text-xs font-mono font-bold text-white text-center focus:outline-none"
                    title="Right Side Setback"
                  />
                  <button
                    type="button"
                    onClick={() => setRightSetback(v => Math.min(15, v + 1))}
                    className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                    title="Increase Right Setback"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-700/60 justify-center">
                  {[2, 3, 4, 5].map(num => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRightSetback(num)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                        rightSetback === num
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                      }`}
                    >
                      {num}&apos;
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* House Requirements */}
          <div>
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>Program Requirements &amp; Storeys</span>
            </h3>

            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Configuration</label>
                <select
                  value={bhkType}
                  onChange={(e) => setBhkType(e.target.value as any)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  <option value="1BHK">1 BHK</option>
                  <option value="2BHK">2 BHK</option>
                  <option value="3BHK">3 BHK</option>
                  <option value="4BHK">4 BHK</option>
                  <option value="Villa">Independent Villa</option>
                  <option value="Duplex">Duplex Residence</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">3D Style</label>
                <select
                  value={floorPlanStyle}
                  onChange={(e) => setFloorPlanStyle(e.target.value as FloorPlanStyle)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  <option value="Luxury">Modern Luxury</option>
                  <option value="Minimal">Minimalist Contemporary</option>
                  <option value="Traditional">Traditional Indian Architecture</option>
                  <option value="ModernTraditional">Modern Traditional Combination</option>
                  <option value="PremiumVilla">Premium Villa Design</option>
                  <option value="Modern">Modern Architectural</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Storeys / Floors</label>
                <select
                  value={floorsCount}
                  onChange={(e) => setFloorsCount(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                >
                  <option value="1">Ground Floor (G)</option>
                  <option value="2">Ground + First Floor (G+1)</option>
                  <option value="3">Ground + 2nd Floor (G+2)</option>
                  <option value="4">Ground + 3rd Floor (G+3)</option>
                  <option value="5">Ground + 4th Floor (G+4)</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCarPorch}
                  onChange={(e) => setIncludeCarPorch(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                />
                <span>Parking</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePooja}
                  onChange={(e) => setIncludePooja(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                />
                <span>Pooja Room (NE)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDining}
                  onChange={(e) => setIncludeDining(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                />
                <span>Dining Area</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBalcony}
                  onChange={(e) => setIncludeBalcony(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                />
                <span>Balcony</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStudy}
                  onChange={(e) => setIncludeStudy(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                />
                <span>Study Room</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition-colors flex items-center gap-2 shadow-lg shadow-emerald-600/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate Blueprint</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
