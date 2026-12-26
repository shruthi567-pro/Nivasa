import React, { useState, useMemo } from 'react';
import { Project, AppScreen } from '../../types';
import {
  generateArchitecturalPDF,
  generate2DBlueprintCanvasImage
} from '../../services/pdfGenerator';
import { calculateVastuAudit, COMPASS_LABELS } from '../../services/vastuEngine';
import { formatArchitecturalRoomName } from '../blueprint/BlueprintCanvas';
import {
  FileText,
  Download,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Layers,
  Box,
  Compass,
  Edit3,
  Calculator,
  ArrowRight,
  Printer,
  FileSpreadsheet,
  Check,
  Building2
} from 'lucide-react';
import { resolveProjectImage } from '../../assets/projectImages';

interface ReportGenerationScreenProps {
  project: Project;
  onNavigate?: (screen: AppScreen) => void;
  onUpdateProject?: (project: Project) => void;
}

type DossierPage = 'page1_specs' | 'page2_blueprint' | 'page3_bim' | 'page4_vastu';
type FinishQuality = 'economy' | 'standard' | 'premium' | 'luxury';

const QUALITY_SPECS: Record<FinishQuality, { label: string; rate: number; desc: string }> = {
  economy: {
    label: 'Economy Finish',
    rate: 1850,
    desc: 'Standard vitrified tile, flush doors, acrylic emulsion paint'
  },
  standard: {
    label: 'Standard Finish',
    rate: 2250,
    desc: 'Vitrified tiles, teak frame doors, tractor emulsion, standard CP fittings'
  },
  premium: {
    label: 'Premium Finish',
    rate: 2850,
    desc: 'Italian vitrified / granite, solid teak doors, premium sanitaryware, texture paint'
  },
  luxury: {
    label: 'Luxury Finish',
    rate: 3600,
    desc: 'Imported Italian marble, teakwood joinery, Hansgrohe/Kohler, smart automation'
  }
};

export const ReportGenerationScreen: React.FC<ReportGenerationScreenProps> = ({
  project,
  onNavigate,
  onUpdateProject
}) => {
  const [activePreviewPage, setActivePreviewPage] = useState<DossierPage>('page3_bim');
  const [finishQuality, setFinishQuality] = useState<FinishQuality>('premium');
  const [selectedFloorForBlueprint, setSelectedFloorForBlueprint] = useState<number>(0);

  // Checkbox toggles
  const [includeFloorPlan2D, setIncludeFloorPlan2D] = useState<boolean>(true);
  const [include3DViews, setInclude3DViews] = useState<boolean>(true);
  const [includeVastuAnalysis, setIncludeVastuAnalysis] = useState<boolean>(true);
  const [includeRoomSuggestions, setIncludeRoomSuggestions] = useState<boolean>(true);
  const [includeCostEstimation, setIncludeCostEstimation] = useState<boolean>(true);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const vastu = useMemo(() => calculateVastuAudit(project), [project]);

  const totalPlotArea = project.plot.width * project.plot.length;
  const totalCarpetArea = useMemo(() => {
    return project.floors
      .flatMap((f) => f.rooms)
      .reduce((sum, r) => sum + r.width * r.height, 0);
  }, [project.floors]);

  const totalBuiltUpArea = Math.round(totalCarpetArea * 1.18);
  const activeRate = QUALITY_SPECS[finishQuality].rate;
  const estimatedCost = totalBuiltUpArea * activeRate;

  // Cost breakdowns
  const costBreakdown = useMemo(() => {
    return {
      civilStructure: Math.round(estimatedCost * 0.52),
      finishingDoors: Math.round(estimatedCost * 0.24),
      plumbingElectrical: Math.round(estimatedCost * 0.16),
      designSupervision: Math.round(estimatedCost * 0.08)
    };
  }, [estimatedCost]);

  // Live 2D Blueprint preview URL
  const blueprintPngUrl = useMemo(() => {
    try {
      return generate2DBlueprintCanvasImage(project, selectedFloorForBlueprint);
    } catch {
      return null;
    }
  }, [project, selectedFloorForBlueprint]);

  const handleDownloadPDF = async () => {
    setIsGenerating(true);
    setDownloadSuccess(null);
    try {
      await generateArchitecturalPDF(project);
      setDownloadSuccess('Official 4-Page Dossier PDF downloaded successfully!');
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPNG = () => {
    if (!blueprintPngUrl) return;
    const link = document.createElement('a');
    const cleanTitle = project.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.href = blueprintPngUrl;
    link.download = `${cleanTitle}_floor_${selectedFloorForBlueprint}_blueprint.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadSuccess(`Floor ${selectedFloorForBlueprint} Blueprint PNG downloaded!`);
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  const handleExportCSV = () => {
    const rows = [
      ['NIVASA Architectural Project Schedule & BOQ'],
      ['Project Title', project.title],
      ['Client Name', project.clientName],
      ['Plot Dimensions', `${project.plot.width} ft x ${project.plot.length} ft`],
      ['Plot Facing', `${COMPASS_LABELS[project.plot.facing]} (${project.plot.facing})`],
      ['Total Plot Area', `${totalPlotArea} sq.ft`],
      ['Total Carpet Area', `${totalCarpetArea.toFixed(1)} sq.ft`],
      ['Estimated Built-Up Area', `${totalBuiltUpArea} sq.ft`],
      ['Selected Finish Quality', QUALITY_SPECS[finishQuality].label],
      ['Estimated Construction Budget', `INR ${estimatedCost.toLocaleString()}`],
      [],
      ['Floor', 'Room Name', 'Width (ft)', 'Length (ft)', 'Carpet Area (sq.ft)', 'Vastu Zone', 'Status']
    ];

    project.floors.forEach((fl) => {
      fl.rooms.forEach((rm) => {
        const rEval = vastu.roomEvaluations.find((e) => e.roomId === rm.id);
        rows.push([
          fl.floorName,
          formatArchitecturalRoomName(rm),
          rm.width.toString(),
          rm.height.toString(),
          (rm.width * rm.height).toFixed(1),
          rEval ? rEval.compassLabel : '-',
          rEval ? rEval.status.replace('_', ' ') : '-'
        ]);
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    const cleanTitle = project.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${cleanTitle}_architectural_schedule.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadSuccess('CSV Architectural Schedule exported!');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 architect-canvas-bg font-sans bg-slate-100 flex flex-col items-center">
      <div className="w-full max-w-6xl space-y-6">
        {/* Top Header Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <span>NIVASA Architectural Dossier &amp; Engineering Hub</span>
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Interactive 4-Page Dossier Generator · 3D BIM Perspective · 2D CAD Blueprints · Vastu Audit Matrix
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={isGenerating}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2 active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{isGenerating ? 'Compiling Dossier...' : 'Download Official 4-Page PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
              title="Export CSV Room Schedule & Cost Takeoffs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {downloadSuccess && (
          <div className="p-3 bg-emerald-600 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span>{downloadSuccess}</span>
          </div>
        )}

        {/* Project Header Banner with Quick Stats */}
        <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 border border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-500 text-slate-950">
                {project.houseLayoutType === 'duplex'
                  ? 'Duplex House'
                  : project.houseLayoutType === 'triplex_villa'
                    ? 'Triplex Villa'
                    : 'Standard Residence'}
              </span>
              <h2 className="text-base font-bold text-white tracking-tight">{project.title}</h2>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Plot: {project.plot.width}&apos; × {project.plot.length}&apos; ({totalPlotArea.toLocaleString()} sq.ft) ·{' '}
              <strong className="text-emerald-400">
                {COMPASS_LABELS[project.plot.facing]} ({project.plot.facing}) Facing
              </strong>{' '}
              · {project.floors.length} Configured Floors
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-slate-400 block text-[10px]">Total Carpet Area</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                {totalCarpetArea.toFixed(1)} sq.ft
              </span>
            </div>

            <div className="bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-slate-400 block text-[10px]">Vastu Rating</span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {vastu.overallScore}% · Grade {vastu.grade}
              </span>
            </div>

            {onNavigate && (
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700">
                <button
                  type="button"
                  onClick={() => onNavigate('blueprint_2d')}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                  title="Open in 2D CAD Blueprint Drafting"
                >
                  <Edit3 className="w-3 h-3 text-sky-400" />
                  <span>2D CAD</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('threed')}
                  className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                  title="Open 360° 3D BIM Viewer"
                >
                  <Box className="w-3 h-3" />
                  <span>3D BIM</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* INTERACTIVE DOSSIER PAGE NAVIGATION TABS */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'page1_specs' as DossierPage, pageNum: 'Page 1', label: 'Specifications & Cost Schedule' },
              { id: 'page2_blueprint' as DossierPage, pageNum: 'Page 2', label: '2D CAD Blueprint & Room Vastu' },
              { id: 'page3_bim' as DossierPage, pageNum: 'Page 3', label: '3D BIM Cutaway & Floor-by-Floor' },
              { id: 'page4_vastu' as DossierPage, pageNum: 'Page 4', label: '8-Direction Matrix & Remedies' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePreviewPage(p.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  activePreviewPage === p.id
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                  {p.pageNum}
                </span>
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-2 text-xs text-slate-500 font-mono">
            <span>Live Interactive Preview</span>
          </div>
        </div>

        {/* =========================================================================
            PAGE 1: SITE PLAN, SPECIFICATIONS & LIVE COST ESTIMATOR
            ========================================================================= */}
        {activePreviewPage === 'page1_specs' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm animate-in fade-in">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  Dossier Page 1
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Plot Configuration, Municipal Setbacks &amp; Civil Cost Schedule
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                FAR: {(totalBuiltUpArea / totalPlotArea).toFixed(2)} · Coverage:{' '}
                {Math.round(
                  (((project.plot.width - project.plot.setbacks.left - project.plot.setbacks.right) *
                    (project.plot.length - project.plot.setbacks.front - project.plot.setbacks.rear)) /
                    totalPlotArea) *
                    100
                )}
                %
              </span>
            </div>

            {/* Setbacks & Plot Measurements Card */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">Front Road Setback</span>
                <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                  {project.plot.setbacks.front} ft
                </span>
                <span className="text-[10px] text-slate-400">Roadway Frontage</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">Rear Yard Setback</span>
                <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                  {project.plot.setbacks.rear} ft
                </span>
                <span className="text-[10px] text-slate-400">Rear Boundary</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">Left Side Setback</span>
                <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                  {project.plot.setbacks.left} ft
                </span>
                <span className="text-[10px] text-slate-400">Side Yard</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">Right Side Setback</span>
                <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                  {project.plot.setbacks.right} ft
                </span>
                <span className="text-[10px] text-slate-400">Side Yard</span>
              </div>
            </div>

            {/* Interactive Construction Quality & Budget Calculator */}
            <div className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h4 className="font-bold text-sm text-white">
                      Interactive Construction Estimate &amp; Finish Quality
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Toggle finish grade to recalculate live turnkey material and labor budget
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-mono">Estimated Construction Total</span>
                  <span className="font-mono font-extrabold text-xl text-emerald-400 tabular-nums">
                    ₹ {estimatedCost.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Finish Quality Radio Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(['economy', 'standard', 'premium', 'luxury'] as FinishQuality[]).map((fq) => {
                  const spec = QUALITY_SPECS[fq];
                  const isSelected = finishQuality === fq;
                  return (
                    <button
                      key={fq}
                      type="button"
                      onClick={() => setFinishQuality(fq)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'bg-emerald-950/80 border-emerald-500 text-white shadow-md ring-1 ring-emerald-500'
                          : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs">{spec.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        </div>
                        <div className="font-mono font-bold text-emerald-400 text-sm mt-1">
                          ₹{spec.rate.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">/ sq.ft</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 line-clamp-2">{spec.desc}</p>
                    </button>
                  );
                })}
              </div>

              {/* Itemized Cost Breakdown Matrix */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="p-2.5 bg-slate-800/80 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-[10.5px]">Civil &amp; RCC Structure</span>
                  <span className="font-mono font-bold text-white text-xs mt-0.5 block">
                    ₹ {costBreakdown.civilStructure.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500">52% Foundation &amp; Slabs</span>
                </div>
                <div className="p-2.5 bg-slate-800/80 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-[10.5px]">Flooring, Doors &amp; Paint</span>
                  <span className="font-mono font-bold text-white text-xs mt-0.5 block">
                    ₹ {costBreakdown.finishingDoors.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500">24% Internal Finishes</span>
                </div>
                <div className="p-2.5 bg-slate-800/80 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-[10.5px]">Plumbing &amp; Electrical</span>
                  <span className="font-mono font-bold text-white text-xs mt-0.5 block">
                    ₹ {costBreakdown.plumbingElectrical.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500">16% MEP Work</span>
                </div>
                <div className="p-2.5 bg-slate-800/80 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-[10.5px]">Design &amp; Supervision</span>
                  <span className="font-mono font-bold text-white text-xs mt-0.5 block">
                    ₹ {costBreakdown.designSupervision.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500">8% PMC / Arch Fees</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            PAGE 2: 2D CAD BLUEPRINT & ARCHITECTURAL ROOM SCHEDULE
            ========================================================================= */}
        {activePreviewPage === 'page2_blueprint' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm animate-in fade-in">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  Dossier Page 2
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  2D Architectural CAD Floor Plan &amp; Room Vastu Schedule
                </h3>
              </div>

              {/* Floor Switcher for Blueprint */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                {project.floors.map((fl) => (
                  <button
                    key={fl.floorNumber}
                    type="button"
                    onClick={() => setSelectedFloorForBlueprint(fl.floorNumber)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      selectedFloorForBlueprint === fl.floorNumber
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {fl.floorName}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleDownloadPNG}
                  className="ml-2 px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center gap-1"
                >
                  <Download className="w-3 h-3 text-emerald-600" />
                  <span>Download Sheet</span>
                </button>
              </div>
            </div>

            {/* 2D Blueprint Render Image Canvas */}
            <div className="w-full bg-slate-950 rounded-2xl border border-slate-800 p-4 flex items-center justify-center min-h-[360px] relative overflow-hidden">
              {blueprintPngUrl ? (
                <img
                  src={blueprintPngUrl}
                  alt="2D Blueprint Preview"
                  className="max-h-[460px] w-auto object-contain mx-auto shadow-2xl rounded-lg"
                />
              ) : (
                <div className="text-slate-400 text-xs font-mono">Generating high-res CAD sheet...</div>
              )}

              {/* Overlay architectural badge */}
              <div className="absolute top-4 left-4 bg-slate-900/90 text-white px-3 py-1.5 rounded-xl border border-slate-700 shadow-lg text-xs font-mono">
                <span className="text-emerald-400 font-bold">{project.plot.width}&apos; × {project.plot.length}&apos;</span> ·{' '}
                <span>{project.plot.facing}-Facing</span>
              </div>
            </div>

            {/* Architectural Room Schedule Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
              <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Room Dimensions, Openings &amp; Vastu Quadrant Schedule
                </h4>
                <span className="text-xs text-slate-500 font-mono">
                  Level {selectedFloorForBlueprint} Details
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Room Name</th>
                      <th className="py-2.5 px-3">Dimensions</th>
                      <th className="py-2.5 px-3">Carpet Area</th>
                      <th className="py-2.5 px-3">Openings</th>
                      <th className="py-2.5 px-3">Vastu Zone</th>
                      <th className="py-2.5 px-3">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {project.floors
                      .find((f) => f.floorNumber === selectedFloorForBlueprint)
                      ?.rooms.map((rm) => {
                        const rEval = vastu.roomEvaluations.find((e) => e.roomId === rm.id);
                        return (
                          <tr key={rm.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {formatArchitecturalRoomName(rm)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {rm.width}&apos; × {rm.height}&apos;
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                              {(rm.width * rm.height).toFixed(1)} sq.ft
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              {rm.doors.length} Door{rm.doors.length > 1 ? 's' : ''} · {rm.windows.length} Window{rm.windows.length > 1 ? 's' : ''}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700">
                              {rEval ? rEval.compassLabel : '-'}
                            </td>
                            <td className="py-2.5 px-3">
                              {rEval ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    rEval.status === 'compliant'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : rEval.status === 'partial'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {rEval.status.replace('_', ' ')}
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

        {/* =========================================================================
            PAGE 3: 3D BIM CUTAWAY VISUALIZATION & FLOOR-BY-FLOOR ANALYSIS
            ========================================================================= */}
        {activePreviewPage === 'page3_bim' && (
          <div className="bg-[#0f172a] text-white border-2 border-emerald-500 rounded-2xl overflow-hidden shadow-2xl animate-in fade-in">
            {/* Dossier Header (Matches screenshot from PDF page 3) */}
            <div className="bg-[#0b1324] px-6 py-4 border-b border-emerald-500 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-slate-950">
                    BIM Level-2
                  </span>
                  <h3 className="text-sm md:text-base font-extrabold tracking-tight text-white uppercase">
                    3D BIM VISUALIZATION &amp; FLOOR-BY-FLOOR ANALYSIS
                  </h3>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  3D Architectural Perspective · Multi-Level Vastu Breakdown · Structural Specifications
                </p>
              </div>

              <div className="flex items-center gap-3 bg-slate-800/90 border border-slate-700 px-3.5 py-1.5 rounded-xl text-xs">
                <span className="text-slate-400 font-medium">Total Carpet Area:</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  {totalCarpetArea.toFixed(1)} sq.ft
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-400 font-medium">Built-Up:</span>
                <span className="font-mono font-semibold text-sky-300 tabular-nums">
                  {totalBuiltUpArea.toLocaleString()} sq.ft
                </span>
              </div>
            </div>

            {/* 3D Cutaway Preview Render (High-Fidelity Architectural Viewport) */}
            <div className="relative aspect-[16/9] max-h-[520px] w-full bg-slate-950 overflow-hidden flex items-center justify-center group">
              <img
                src={resolveProjectImage(project.thumbnailUrl)}
                alt="3D BIM Cutaway Perspective"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/image_5631c624.png';
                }}
              />

              {/* Floating Architectural Badge (Matches reference image 40' × 60' · E) */}
              <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-emerald-500/40 shadow-xl text-emerald-950 font-mono font-bold text-xs flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
                <span>{project.plot.width}&apos; × {project.plot.length}&apos; · {project.plot.facing}</span>
              </div>

              {/* Compass Needle Indicator */}
              <div className="absolute top-4 right-4 bg-slate-900/90 border border-slate-700 px-3 py-1.5 rounded-xl text-[11px] font-mono text-emerald-400 shadow-xl flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span>Facing: {COMPASS_LABELS[project.plot.facing]} ({project.plot.facing})</span>
              </div>

              {onNavigate && (
                <div className="absolute bottom-4 right-4 z-10">
                  <button
                    type="button"
                    onClick={() => onNavigate('threed')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-2xl transition-all flex items-center gap-2"
                  >
                    <Box className="w-4 h-4" />
                    <span>Launch Interactive 360° Studio</span>
                  </button>
                </div>
              )}
            </div>

            {/* Floor-by-Floor Vastu Compliance Summary Table (Exact match to reference dossier screenshot) */}
            <div className="p-5 bg-slate-900 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <span>Floor-by-Floor Vastu Compliance Summary</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-400 font-semibold normal-case">
                      Multi-Level Breakdown
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Structural alignment across all residential tiers
                  </p>
                </div>

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('vastu_analysis')}
                    className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                  >
                    <span>Full Vastu Audit</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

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
                          <td className="py-3 px-3 font-semibold text-white">{floorTitle}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`font-mono font-bold text-sm tabular-nums ${
                                score >= 90
                                  ? 'text-emerald-400'
                                  : score >= 75
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {score}%
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-300 font-mono text-[11px]">
                            <span className="text-emerald-400 font-bold">{compliant} Compliant</span>
                            <span className="text-slate-500"> · </span>
                            <span className="text-amber-400">{partial} Partial</span>
                            <span className="text-slate-500"> · </span>
                            <span className={nonCompliant > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                              {nonCompliant} Deviations
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-600/50">
                              {assessment}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-300 text-[11px] tabular-nums">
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
        )}

        {/* =========================================================================
            PAGE 4: 8-DIRECTION VASTU MATRIX & ACTIONABLE REMEDIES
            ========================================================================= */}
        {activePreviewPage === 'page4_vastu' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm animate-in fade-in">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  Dossier Page 4
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  8-Direction Vastu Shastra Allocation Matrix &amp; Remedies
                </h3>
              </div>
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-mono font-bold">
                Overall Grade: {vastu.grade} ({vastu.overallScore}%)
              </span>
            </div>

            {/* 8 Directions Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
              <div className="p-3.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-900 text-xs uppercase tracking-wider">
                Directional Deity, Element &amp; Current Plan Allocation
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Direction</th>
                      <th className="py-2.5 px-3">Element / Deity</th>
                      <th className="py-2.5 px-3">Ideal Rooms</th>
                      <th className="py-2.5 px-3">Allocated in Plan</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {vastu.zones.map((z) => (
                      <tr key={z.direction} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {COMPASS_LABELS[z.direction]} ({z.direction})
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{z.element}</td>
                        <td className="py-2.5 px-3 text-slate-500">{z.idealFor.join(', ')}</td>
                        <td className="py-2.5 px-3 font-semibold text-sky-700">
                          {z.currentRooms.length > 0 ? z.currentRooms.join(', ') : 'Open Yard / Setback'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                              z.complianceStatus === 'compliant'
                                ? 'bg-emerald-100 text-emerald-800'
                                : z.complianceStatus === 'partial'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {z.complianceStatus.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Remedies Checklist */}
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Actionable Vastu Remedies &amp; Placement Enhancements</span>
              </h4>
              <div className="space-y-2 text-xs">
                {vastu.remedies.map((rem, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white border border-slate-200 rounded-lg flex items-start gap-2.5 text-slate-700 shadow-sm"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{rem}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
