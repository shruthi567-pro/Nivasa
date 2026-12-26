import React, { useState, useMemo } from 'react';
import { Project } from '../../types';
import {
  generateArchitecturalPDF,
  generate2DBlueprintCanvasImage
} from '../../services/pdfGenerator';
import { calculateVastuAudit, COMPASS_LABELS } from '../../services/vastuEngine';
import {
  formatArchitecturalRoomName,
  formatDimValue
} from '../blueprint/BlueprintCanvas';
import {
  FileText,
  Download,
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Compass,
  Image as ImageIcon,
  Layers,
  Calculator,
  Sliders,
  Table,
  Box
} from 'lucide-react';

interface ProjectReportModalProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
}

type ReportTab = 'overview' | 'floors_rooms' | 'bim_analysis' | 'vastu' | 'boq_cost' | 'export_options';
type FinishQuality = 'economy' | 'standard' | 'premium' | 'luxury';

const QUALITY_RATES: Record<FinishQuality, { label: string; rate: number; spec: string }> = {
  economy: {
    label: 'Economy Finish',
    rate: 1850,
    spec: 'Standard vitrified tiles, flush doors, emulsion paint'
  },
  standard: {
    label: 'Standard Residential',
    rate: 2250,
    spec: 'Granite/marble foyer, teak main door, branded CPVC/electrical'
  },
  premium: {
    label: 'Premium Duplex',
    rate: 2850,
    spec: 'Italian marble living, hardwood suites, UPVC double-glazed windows'
  },
  luxury: {
    label: 'Luxury Villa',
    rate: 3550,
    spec: 'Imported stone, smart automation, acoustic theater & designer joinery'
  }
};

export const ProjectReportModal: React.FC<ProjectReportModalProps> = ({
  project,
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [selectedFloorFilter, setSelectedFloorFilter] = useState<number | 'all'>('all');
  const [previewBlueprintFloor, setPreviewBlueprintFloor] = useState<number>(0);
  const [qualityTier, setQualityTier] = useState<FinishQuality>('standard');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Custom Export Options
  const [inc2DBlueprint, setInc2DBlueprint] = useState<boolean>(true);
  const [inc3DModel, setInc3DModel] = useState<boolean>(true);
  const [incVastuMatrix, setIncVastuMatrix] = useState<boolean>(true);
  const [incCostBoq, setIncCostBoq] = useState<boolean>(true);

  const vastu = useMemo(() => calculateVastuAudit(project), [project]);

  const blueprintPreviewUrl = useMemo(() => {
    if (!isOpen) return '';
    return generate2DBlueprintCanvasImage(project, previewBlueprintFloor);
  }, [isOpen, project, previewBlueprintFloor]);

  if (!isOpen) return null;

  const totalPlotArea = project.plot.width * project.plot.length;

  let totalCarpetArea = 0;
  project.floors.forEach((fl) => {
    fl.rooms.forEach((rm) => {
      totalCarpetArea += rm.width * rm.height;
    });
  });

  const groundCoveragePercent =
    totalPlotArea > 0
      ? (
          ((project.floors[0]?.rooms.reduce((acc, r) => acc + r.width * r.height, 0) || 0) /
            totalPlotArea) *
          100
        ).toFixed(1)
      : '0';

  const far = totalPlotArea > 0 ? (totalCarpetArea / totalPlotArea).toFixed(2) : '0.00';
  const areaUnit = project.plot.unit === 'm' ? 'sq.m' : 'sq.ft';

  const activeRate = QUALITY_RATES[qualityTier].rate;
  const totalCost = Math.round(totalCarpetArea * activeRate);
  const civilCost = Math.round(totalCost * 0.56);
  const finishCost = Math.round(totalCost * 0.27);
  const mepCost = Math.round(totalCost * 0.17);

  // Material Bill of Quantities (BOQ) realistic engineering Thumb-Rules per sq.ft
  const cementBags = Math.round(totalCarpetArea * 0.42);
  const steelTons = (totalCarpetArea * 0.0042).toFixed(2);
  const bricksCount = Math.round(totalCarpetArea * 8.5);
  const sandCft = Math.round(totalCarpetArea * 1.8);
  const aggregateCft = Math.round(totalCarpetArea * 1.35);
  const flooringSqFt = Math.round(totalCarpetArea * 1.15);
  const paintLiters = Math.round(totalCarpetArea * 0.18);

  const filteredRooms =
    selectedFloorFilter === 'all'
      ? project.floors.flatMap((fl) => fl.rooms)
      : project.floors.find((fl) => fl.floorNumber === selectedFloorFilter)?.rooms || [];

  const handleDownloadPDF = async () => {
    setIsExporting(true);
    try {
      await generateArchitecturalPDF({
        ...project,
        estimatedCostPerSqFt: activeRate
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPNG = (floorNum: number = previewBlueprintFloor) => {
    const pngDataUrl = generate2DBlueprintCanvasImage(project, floorNum);
    if (pngDataUrl) {
      const link = document.createElement('a');
      const cleanTitle = project.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.href = pngDataUrl;
      link.download = `${cleanTitle}_floor_${floorNum}_blueprint.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDownloadCSV = () => {
    const rows = [
      ['Room Name', 'Floor Level', 'Width (ft)', 'Length (ft)', 'Area (sq.ft)', 'Flooring', 'Vastu Zone', 'Status']
    ];
    project.floors.forEach((fl) => {
      fl.rooms.forEach((rm) => {
        const ev = vastu.roomEvaluations.find((e) => e.roomId === rm.id);
        rows.push([
          formatArchitecturalRoomName(rm),
          fl.floorNumber === 0 ? 'Ground Floor' : `Floor ${fl.floorNumber}`,
          formatDimValue(rm.width),
          formatDimValue(rm.height),
          (rm.width * rm.height).toFixed(1),
          rm.flooring,
          ev?.compassLabel || '-',
          ev?.status || '-'
        ]);
      });
    });
    rows.push([]);
    rows.push(['Material / BOQ Item', 'Estimated Quantity', 'Unit', '', '', '', '', '']);
    rows.push(['OPC 53-Grade Cement', `${cementBags}`, 'Bags (50 kg)', '', '', '', '', '']);
    rows.push(['Fe-550 TMT Steel', `${steelTons}`, 'Metric Tons', '', '', '', '', '']);
    rows.push(['Masonry Blocks / Bricks', `${bricksCount}`, 'Units', '', '', '', '', '']);
    rows.push(['River / M-Sand', `${sandCft}`, 'Cu.Ft', '', '', '', '', '']);
    rows.push(['Total Estimated Turnkey Cost', `INR ${totalCost}`, `@ INR ${activeRate}/sq.ft`, '', '', '', '', '']);

    const csvContent = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const cleanTitle = project.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.href = url;
    link.download = `${cleanTitle}_room_and_boq_schedule.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-xs text-slate-300">
        {/* Modal Top Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                NIVASA Interactive Project Report &amp; Engineering Hub
              </h2>
              <p className="text-[11px] text-slate-400">
                {project.title} · {project.plot.width}&apos; × {project.plot.length}&apos; ({COMPASS_LABELS[project.plot.facing]} Facing) · {project.floors.length} Floor{project.floors.length > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={isExporting}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg font-bold transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Generating...' : 'Download 4-Page PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Report Mode Tabs (Different Project Report Options!) */}
        <div className="px-5 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'overview' as ReportTab, label: 'Project Summary', icon: Layers },
            { id: 'floors_rooms' as ReportTab, label: 'Floor Blueprints & Rooms', icon: Table },
            { id: 'bim_analysis' as ReportTab, label: '3D BIM Analysis', icon: Box },
            { id: 'vastu' as ReportTab, label: `Vastu Audit (${vastu.overallScore}%)`, icon: Compass },
            { id: 'boq_cost' as ReportTab, label: 'BOQ & Cost Estimator', icon: Calculator },
            { id: 'export_options' as ReportTab, label: 'Export Formats', icon: Sliders }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-950 font-sans">
          {/* TAB 1: PROJECT OVERVIEW & MULTI-FLOOR SUMMARY */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="border border-slate-800 bg-slate-900/90 rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-wider text-emerald-400 uppercase">
                    NIVASA · A Smarter Way to Shape Your Home
                  </span>
                  <h1 className="text-lg font-bold text-white mt-0.5">{project.title}</h1>
                  <p className="text-slate-400 mt-0.5 text-xs">
                    {project.notes || `Vastu-aligned residential plan · ${project.floors.length} Floor(s)`}
                  </p>
                </div>
                <div className="sm:text-right font-mono text-[11px] text-slate-400 shrink-0 space-y-0.5">
                  <div>
                    Plot: <strong className="text-white">{project.plot.width}&apos; × {project.plot.length}&apos;</strong>
                  </div>
                  <div>
                    Facing: <strong className="text-emerald-400">{COMPASS_LABELS[project.plot.facing]} ({project.plot.facing})</strong>
                  </div>
                  <div>
                    Type:{' '}
                    <strong className="text-slate-200">
                      {project.houseLayoutType === 'duplex'
                        ? 'Duplex House'
                        : project.houseLayoutType === 'triplex_villa'
                          ? 'Triplex Villa'
                          : 'Multi-Floor Residence'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* 4 Key Architectural Metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 text-[11px]">Total Plot Area</span>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {totalPlotArea.toLocaleString()} {areaUnit}
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    Setbacks: F{project.plot.setbacks.front}&apos; R{project.plot.setbacks.rear}&apos; L{project.plot.setbacks.left}&apos; Rt{project.plot.setbacks.right}&apos;
                  </span>
                </div>

                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 text-[11px]">Built-Up Carpet Area</span>
                  <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                    {totalCarpetArea.toFixed(0)} {areaUnit}
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    Across {project.floors.length} Floor Level{project.floors.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 text-[11px]">Ground Coverage / FAR</span>
                  <div className="text-base font-bold text-white font-mono mt-0.5">
                    {groundCoveragePercent}% / {far}
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">NBC Residential Norms</span>
                </div>

                <div className="bg-slate-900 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 text-[11px]">Vastu Compliance</span>
                  <div className="text-base font-bold text-amber-400 font-mono mt-0.5">
                    {vastu.overallScore}% · Grade {vastu.grade}
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {vastu.compliantElements.length} Pass · {vastu.partialElements.length} Partial
                  </span>
                </div>
              </div>

              {/* Floor-by-Floor Architectural Summary Matrix */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900">
                <div className="p-3 border-b border-slate-800 font-bold text-white flex items-center justify-between">
                  <span>Storey-by-Storey Architectural Breakdown</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {project.floors.length} Configured Level{project.floors.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-mono text-slate-400">
                        <th className="p-2.5">Floor Level</th>
                        <th className="p-2.5">Rooms Count</th>
                        <th className="p-2.5">Key Functional Spaces</th>
                        <th className="p-2.5">Floor Area</th>
                        <th className="p-2.5">Vastu Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {project.floors.map((fl) => {
                        const flArea = fl.rooms.reduce((acc, r) => acc + r.width * r.height, 0);
                        const flVastu = vastu.floorScores.find((fs) => fs.floorNumber === fl.floorNumber);
                        return (
                          <tr key={fl.floorNumber} className="hover:bg-slate-800/40">
                            <td className="p-2.5 font-bold text-white">{fl.floorName}</td>
                            <td className="p-2.5 font-mono text-slate-300">{fl.rooms.length} Rooms</td>
                            <td className="p-2.5 text-slate-300">
                              {fl.rooms
                                .slice(0, 5)
                                .map((r) => formatArchitecturalRoomName(r))
                                .join(', ')}
                              {fl.rooms.length > 5 ? ` +${fl.rooms.length - 5} more` : ''}
                            </td>
                            <td className="p-2.5 font-mono text-emerald-400 font-semibold">
                              {flArea.toFixed(0)} {areaUnit}
                            </td>
                            <td className="p-2.5 font-mono font-bold text-amber-400">
                              {flVastu ? `${flVastu.score}%` : `${vastu.overallScore}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FLOOR BLUEPRINT PREVIEW & INTERACTIVE ROOM SCHEDULE */}
          {activeTab === 'floors_rooms' && (
            <div className="space-y-5">
              {/* Live 2D Blueprint Sheet Preview Per Floor */}
              <div className="border border-slate-800 rounded-xl bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">2D CAD Blueprint Sheet Preview</div>
                    <div className="text-[11px] text-slate-400">
                      Switch between Ground, 1st, 2nd, or 3rd+ floors to inspect or export that floor&apos;s blueprint
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {project.floors.map((fl) => (
                      <button
                        key={fl.floorNumber}
                        type="button"
                        onClick={() => setPreviewBlueprintFloor(fl.floorNumber)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                          previewBlueprintFloor === fl.floorNumber
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {fl.floorNumber === 0
                          ? 'Ground'
                          : fl.floorNumber === 1
                            ? '1st Floor'
                            : fl.floorNumber === 2
                              ? '2nd Floor'
                              : `Floor ${fl.floorNumber}`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleDownloadPNG(previewBlueprintFloor)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center gap-1"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Export Floor PNG</span>
                    </button>
                  </div>
                </div>

                {blueprintPreviewUrl && (
                  <div className="bg-white rounded-xl p-2 border border-slate-700 flex items-center justify-center max-h-72 overflow-hidden">
                    <img
                      src={blueprintPreviewUrl}
                      alt="Floor Blueprint Sheet"
                      className="max-h-68 w-auto object-contain rounded"
                    />
                  </div>
                )}
              </div>

              {/* Filterable Room Schedule */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900">
                <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">Room Dimensions, Finishes &amp; Vastu Schedule</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedFloorFilter('all')}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                        selectedFloorFilter === 'all'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      All ({project.floors.reduce((s, f) => s + f.rooms.length, 0)})
                    </button>
                    {project.floors.map((fl) => (
                      <button
                        key={fl.floorNumber}
                        type="button"
                        onClick={() => setSelectedFloorFilter(fl.floorNumber)}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                          selectedFloorFilter === fl.floorNumber
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        L{fl.floorNumber} ({fl.rooms.length})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-mono text-slate-400">
                        <th className="p-2.5">Room Name</th>
                        <th className="p-2.5">Floor</th>
                        <th className="p-2.5">Dimensions</th>
                        <th className="p-2.5">Carpet Area</th>
                        <th className="p-2.5">Flooring</th>
                        <th className="p-2.5">Openings</th>
                        <th className="p-2.5">Vastu Zone</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {filteredRooms.map((rm) => {
                        const rEval = vastu.roomEvaluations.find((e) => e.roomId === rm.id);
                        return (
                          <tr key={rm.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-2.5 font-bold text-white">{formatArchitecturalRoomName(rm)}</td>
                            <td className="p-2.5 text-slate-400 font-mono">
                              {rm.floor === 0 ? 'Ground' : `Floor ${rm.floor}`}
                            </td>
                            <td className="p-2.5 font-mono text-slate-200">
                              {formatDimValue(rm.width)} ft × {formatDimValue(rm.height)} ft
                            </td>
                            <td className="p-2.5 font-mono text-emerald-400 font-semibold">
                              {(rm.width * rm.height).toFixed(0)} {areaUnit}
                            </td>
                            <td className="p-2.5 text-slate-300 capitalize">
                              {rm.flooring.replace('_', ' ')}
                            </td>
                            <td className="p-2.5 font-mono text-slate-400">
                              {rm.doors.length}D · {rm.windows.length}W
                            </td>
                            <td className="p-2.5 font-mono text-[11px]">
                              {rEval ? (
                                <span
                                  className={
                                    rEval.status === 'compliant'
                                      ? 'text-emerald-400'
                                      : rEval.status === 'partial'
                                        ? 'text-amber-400'
                                        : 'text-rose-400'
                                  }
                                >
                                  {rEval.compassLabel} ({rEval.status.replace('_', ' ')})
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 3D BIM VISUALIZATION & FLOOR-BY-FLOOR ANALYSIS (Matches Dossier PDF Page 3) */}
          {activeTab === 'bim_analysis' && (
            <div className="space-y-4">
              <div className="bg-[#0f172a] text-white border-2 border-emerald-500 rounded-xl overflow-hidden shadow-2xl">
                {/* Dossier Header */}
                <div className="bg-[#0b1324] px-5 py-3 border-b border-emerald-500 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-slate-950">
                        BIM Level-2
                      </span>
                      <h3 className="text-sm font-extrabold tracking-tight text-white uppercase">
                        3D BIM VISUALIZATION &amp; FLOOR-BY-FLOOR ANALYSIS
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      3D Architectural Perspective · Multi-Level Vastu Breakdown · Structural Specifications
                    </p>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-lg text-xs">
                    <span className="text-slate-400 font-medium">Total Carpet Area:</span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      {totalCarpetArea.toFixed(1)} sq.ft
                    </span>
                    <span className="text-slate-600">|</span>
                    <span className="text-slate-400 font-medium">Built-Up:</span>
                    <span className="font-mono font-semibold text-sky-300 tabular-nums">
                      {(totalCarpetArea * 1.18).toFixed(1)} sq.ft
                    </span>
                  </div>
                </div>

                {/* 3D Cutaway Preview Render */}
                <div className="relative aspect-video max-h-96 w-full bg-slate-950 overflow-hidden flex items-center justify-center">
                  <img
                    src={project.thumbnailUrl || '/assets/aistudio/image_5631c624.png'}
                    alt="3D BIM Cutaway Perspective"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/image_5631c624.png';
                    }}
                  />
                  {/* Floating Architectural Badge */}
                  <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-emerald-500/40 shadow-xl text-emerald-950 font-mono font-bold text-xs flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
                    <span>{project.plot.width}&apos; × {project.plot.length}&apos; · {project.plot.facing}</span>
                  </div>
                </div>

                {/* Floor-by-Floor Vastu Compliance Summary Table */}
                <div className="p-4 bg-slate-900 border-t border-slate-800">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2">
                    <span>Floor-by-Floor Vastu Compliance Summary</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-400 font-semibold normal-case">
                      Synchronized Matrix
                    </span>
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-700 bg-slate-800/80 text-slate-300 font-semibold">
                          <th className="py-2.5 px-3">Floor Level</th>
                          <th className="py-2.5 px-3">Score</th>
                          <th className="py-2.5 px-3">Compliant / Partial / Non-Compliant</th>
                          <th className="py-2.5 px-3">Level Assessment</th>
                          <th className="py-2.5 px-3">Carpet / Built-Up</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 font-medium">
                        {project.floors.map((fl) => {
                          const floorEvals = vastu.roomEvaluations.filter(
                            (e) => e.floorNumber === fl.floorNumber
                          );
                          const compliant = floorEvals.filter((e) => e.status === 'compliant').length;
                          const partial = floorEvals.filter((e) => e.status === 'partial').length;
                          const nonCompliant = floorEvals.filter((e) => e.status === 'non_compliant').length;
                          const score =
                            floorEvals.length > 0
                              ? Math.round(
                                  floorEvals.reduce((acc, e) => acc + e.score, 0) / floorEvals.length
                                )
                              : 100;
                          const assessment = score >= 90 ? 'Well Aligned' : score >= 75 ? 'Optimized' : 'Needs Review';
                          const floorCarpet = fl.rooms.reduce((sum, r) => sum + r.width * r.height, 0);
                          const floorBuiltUp = Math.round(floorCarpet * 1.18);
                          const floorTitle =
                            fl.floorNumber === 0
                              ? 'Ground Floor Level'
                              : fl.floorNumber === 1
                                ? 'First Floor (Upper Duplex)'
                                : `${fl.floorName} Level`;

                          return (
                            <tr key={fl.floorNumber} className="hover:bg-slate-800/50 transition-colors">
                              <td className="py-2.5 px-3 font-semibold text-white">{floorTitle}</td>
                              <td className="py-2.5 px-3">
                                <span className={`font-mono font-bold tabular-nums ${score >= 90 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                  {score}%
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px]">
                                <span className="text-emerald-400">{compliant} Compliant</span>
                                <span className="text-slate-500"> · </span>
                                <span className="text-amber-400">{partial} Partial</span>
                                <span className="text-slate-500"> · </span>
                                <span className={nonCompliant > 0 ? 'text-rose-400' : 'text-slate-400'}>
                                  {nonCompliant} Deviations
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-600/50">
                                  {assessment}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-300 text-[11px] tabular-nums">
                                {floorCarpet.toFixed(1)} / {floorBuiltUp} sq.ft
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VASTU COMPLIANCE & REMEDIES */}
          {activeTab === 'vastu' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-base font-bold text-white font-mono">
                      {vastu.compliantElements.length}
                    </div>
                    <div className="text-[11px] text-slate-400">Compliant Vastu Checks</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-base font-bold text-white font-mono">
                      {vastu.partialElements.length}
                    </div>
                    <div className="text-[11px] text-slate-400">Partially Compliant</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  <div>
                    <div className="text-base font-bold text-white font-mono">
                      {vastu.nonCompliantElements.length}
                    </div>
                    <div className="text-[11px] text-slate-400">Noted Deviations</div>
                  </div>
                </div>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900">
                <div className="p-3 border-b border-slate-800 font-bold text-white">
                  8-Direction Vastu Zone Allocation
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-mono text-slate-400">
                        <th className="p-2.5">Direction</th>
                        <th className="p-2.5">Vastu Zone</th>
                        <th className="p-2.5">Ideal Rooms</th>
                        <th className="p-2.5">Allocated in Plan</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {vastu.zones.map((z) => (
                        <tr key={z.direction} className="hover:bg-slate-800/40">
                          <td className="p-2.5 font-bold text-white">
                            {COMPASS_LABELS[z.direction]} ({z.direction})
                          </td>
                          <td className="p-2.5 text-slate-300">{z.zone}</td>
                          <td className="p-2.5 text-slate-400">{z.idealFor.join(', ')}</td>
                          <td className="p-2.5 text-emerald-300 font-medium">
                            {z.currentRooms.length > 0 ? z.currentRooms.join(', ') : 'Open Setback'}
                          </td>
                          <td className="p-2.5 font-mono font-bold">
                            <span
                              className={
                                z.complianceStatus === 'compliant'
                                  ? 'text-emerald-400'
                                  : z.complianceStatus === 'partial'
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                              }
                            >
                              {z.complianceStatus.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {vastu.remedies.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <div className="font-bold text-white">Advisory Vastu Remedies &amp; Suggestions</div>
                  <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                    {vastu.remedies.map((rem, i) => (
                      <li key={i}>{rem}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: INTERACTIVE BOQ & CONSTRUCTION COST ESTIMATOR */}
          {activeTab === 'boq_cost' && (
            <div className="space-y-5">
              <div>
                <div className="font-bold text-white mb-2">
                  Select Construction Specification Tier (Updates Cost &amp; PDF Dynamically)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(Object.keys(QUALITY_RATES) as FinishQuality[]).map((tierKey) => {
                    const item = QUALITY_RATES[tierKey];
                    const selected = qualityTier === tierKey;
                    return (
                      <button
                        key={tierKey}
                        type="button"
                        onClick={() => setQualityTier(tierKey)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-emerald-600/20 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="font-bold text-xs">{item.label}</div>
                        <div className="text-sm font-extrabold font-mono text-emerald-400 mt-0.5">
                          ₹{item.rate.toLocaleString()} / sq.ft
                        </div>
                        <div className="text-[10.5px] text-slate-400 mt-1 leading-snug">{item.spec}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cost Breakdown Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Civil &amp; RCC Structure (56%)</div>
                  <div className="text-base font-bold text-white font-mono mt-1">
                    ₹{civilCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Flooring, Wood &amp; Paint (27%)</div>
                  <div className="text-base font-bold text-white font-mono mt-1">
                    ₹{finishCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">Electrical &amp; Plumbing MEP (17%)</div>
                  <div className="text-base font-bold text-white font-mono mt-1">
                    ₹{mepCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40">
                  <div className="text-emerald-300 text-[11px] font-semibold">Total Turnkey Estimate</div>
                  <div className="text-base font-extrabold text-emerald-400 font-mono mt-1">
                    ₹{totalCost.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Material Bill of Quantities (BOQ) Schedule */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900">
                <div className="p-3 border-b border-slate-800 font-bold text-white flex items-center justify-between">
                  <span>Estimated Civil Material Quantities (BOQ)</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    For {totalCarpetArea.toFixed(0)} {areaUnit} Built-Up Area
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-800">
                  {[
                    { name: 'Cement (50kg Bags)', val: `${cementBags.toLocaleString()} Bags` },
                    { name: 'TMT Steel (Fe-550)', val: `${steelTons} Tons` },
                    { name: 'Solid Blocks / Bricks', val: `${bricksCount.toLocaleString()} Nos` },
                    { name: 'M-Sand / River Sand', val: `${sandCft.toLocaleString()} cft` },
                    { name: '20mm Coarse Aggregate', val: `${aggregateCft.toLocaleString()} cft` },
                    { name: 'Flooring & Skirting', val: `${flooringSqFt.toLocaleString()} sq.ft` },
                    { name: 'Interior/Exterior Paint', val: `${paintLiters} Liters` },
                    { name: 'Water Sump Capacity', val: `${project.floors.length * 4000} Liters` }
                  ].map((mat) => (
                    <div key={mat.name} className="bg-slate-900 p-3">
                      <div className="text-[11px] text-slate-400">{mat.name}</div>
                      <div className="text-sm font-bold text-emerald-400 font-mono mt-0.5">{mat.val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CUSTOM EXPORT & DOWNLOAD OPTIONS */}
          {activeTab === 'export_options' && (
            <div className="space-y-5">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="font-bold text-white">Customize Report Sections</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-300">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inc2DBlueprint}
                      onChange={(e) => setInc2DBlueprint(e.target.checked)}
                      className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span>2D Architectural CAD Blueprint &amp; Compass</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inc3DModel}
                      onChange={(e) => setInc3DModel(e.target.checked)}
                      className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span>3D Visualization &amp; Floor-wise Summary</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incVastuMatrix}
                      onChange={(e) => setIncVastuMatrix(e.target.checked)}
                      className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span>8-Direction Vastu Matrix &amp; Remedies</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incCostBoq}
                      onChange={(e) => setIncCostBoq(e.target.checked)}
                      className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span>Cost Schedule (@ ₹{activeRate}/sq.ft)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={isExporting}
                  className="p-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-left transition-colors shadow-md"
                >
                  <FileText className="w-5 h-5 mb-2" />
                  <div className="font-bold text-sm">4-Page PDF Project Dossier</div>
                  <div className="text-[11px] text-emerald-100 mt-0.5">
                    Complete architectural blueprint, 3D view, Vastu audit &amp; cost report
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadPNG(previewBlueprintFloor)}
                  className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-left transition-colors"
                >
                  <ImageIcon className="w-5 h-5 text-emerald-400 mb-2" />
                  <div className="font-bold text-sm">2D Blueprint PNG Sheet</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    High-res CAD drawing with room dimensions &amp; compass for Floor {previewBlueprintFloor}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCSV}
                  className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-left transition-colors"
                >
                  <Table className="w-5 h-5 text-amber-400 mb-2" />
                  <div className="font-bold text-sm">Room &amp; BOQ Spreadsheet (CSV)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Export all floor rooms, areas, cement/steel/brick quantities to Excel
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
