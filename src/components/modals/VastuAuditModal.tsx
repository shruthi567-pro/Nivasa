import React from 'react';
import { Project } from '../../types';
import { calculateVastuAudit } from '../../services/vastuEngine';
import {
  Compass,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Info
} from 'lucide-react';

interface VastuAuditModalProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
  onOpenAICopilot: () => void;
}

export const VastuAuditModal: React.FC<VastuAuditModalProps> = ({
  project,
  isOpen,
  onClose,
  onOpenAICopilot
}) => {
  if (!isOpen) return null;

  const audit = calculateVastuAudit(project);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-xs text-slate-300">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Vastu Shastra Compliance Summary</h2>
              <p className="text-[11px] text-slate-400">
                Plot Facing: <strong>{project.plot.facing}</strong> · {audit.compliantElements.length} Compliant · {audit.partialElements.length} Partial · {audit.nonCompliantElements.length} Deviations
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

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-slate-950 border-2 border-emerald-500 flex flex-col items-center justify-center shrink-0">
                <span className="font-mono text-xl font-bold text-emerald-400">{audit.overallScore}%</span>
                <span className="text-[9px] text-slate-400 font-mono">Grade {audit.grade}</span>
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  Directional Vastu Evaluation ({audit.planningMode.toUpperCase()} Mode)
                </div>
                <p className="text-slate-400 mt-1 max-w-md">
                  Evaluated across main entrance, kitchen, master &amp; secondary bedrooms, toilets, pooja space, staircase, windows, setbacks, and floor stacking.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                onOpenAICopilot();
              }}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask Vastu Copilot</span>
            </button>
          </div>

          {/* 8-Direction Zone Matrix Grid */}
          <div>
            <h3 className="font-semibold text-white text-xs uppercase tracking-wider mb-2.5">
              8-Direction Zone Matrix
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {audit.zones.map(zone => (
                <div
                  key={zone.zone}
                  className="p-3 rounded-lg bg-slate-800/60 border border-slate-700/60 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-200">{zone.zone}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                        zone.complianceStatus === 'compliant'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : zone.complianceStatus === 'partial'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {zone.complianceStatus.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Current: <span className="text-sky-300 font-medium">{zone.currentRooms.join(', ')}</span>
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-1">
                    {zone.deviationExplanation || zone.recommendation}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-emerald-950/20 border border-emerald-900/40 rounded-xl">
              <h4 className="font-semibold text-emerald-400 flex items-center gap-1.5 mb-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Compliant Elements ({audit.compliantElements.length})</span>
              </h4>
              <ul className="space-y-1.5 text-slate-300">
                {audit.compliantElements.slice(0, 6).map((c) => (
                  <li key={c.id} className="flex items-start gap-1.5">
                    <span className="text-emerald-400">·</span>
                    <span><strong>{c.title}:</strong> {c.actualDirection}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 bg-amber-950/20 border border-amber-900/40 rounded-xl">
              <h4 className="font-semibold text-amber-400 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Improvement Suggestions</span>
              </h4>
              <ul className="space-y-1.5 text-slate-300">
                {audit.remedies.slice(0, 6).map((rem, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-amber-400">·</span>
                    <span>{rem}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-2 text-[10.5px] text-slate-400">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{audit.disclaimer}</span>
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-800 bg-slate-900 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
