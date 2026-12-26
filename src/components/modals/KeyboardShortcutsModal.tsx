import React from 'react';
import { Keyboard, X, ArrowRight } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose
}) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: '1', action: 'Dashboard', desc: 'Return to Executive Dashboard' },
    { key: '2', action: '2D Floor Plan', desc: 'Open CAD Drafting Canvas' },
    { key: '3', action: '3D Studio', desc: 'Switch to 3D BIM House Visualization' },
    { key: '4', action: 'Vastu Analysis', desc: 'View 8-Direction Vedic Report' },
    { key: '5', action: 'New Project', desc: 'Launch Plot Setup Stepper' },
    { key: '6', action: 'My Projects', desc: 'Browse Saved Residential Plans' },
    { key: '7', action: 'Reports', desc: 'Generate Architectural PDF' },
    { key: 'C', action: 'AI Copilot', desc: 'Toggle Gemini House-Planning Copilot' },
    { key: 'S', action: 'Settings', desc: 'Open Units & CAD Preferences' },
    { key: '?', action: 'Shortcuts Guide', desc: 'Show / hide this hotkeys modal' },
    { key: 'Esc', action: 'Close Modal', desc: 'Close any open drawer or panel' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150 font-sans">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg flex flex-col shadow-2xl overflow-hidden text-slate-800">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">System Keyboard Shortcuts</h2>
              <p className="text-[11px] text-slate-500">Every key works directly across the application</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 font-mono">
            Navigation Hotkeys
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {shortcuts.map((sc) => (
              <div
                key={sc.key}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{sc.action}</div>
                  <div className="text-[10px] text-slate-500">{sc.desc}</div>
                </div>
                <kbd className="px-2 py-1 bg-white border border-slate-300 rounded shadow-sm font-mono text-[11px] font-bold text-emerald-800 shrink-0 ml-2">
                  {sc.key}
                </kbd>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <span>Tip: Press <strong>?</strong> anywhere in the app to toggle this quick reference.</span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
