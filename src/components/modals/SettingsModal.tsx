import React from 'react';
import { UserProfile, MeasurementUnit } from '../../types';
import { saveUserProfile } from '../../services/storage';
import { Settings, X, Save, Check } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateUser: (user: UserProfile) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser
}) => {
  if (!isOpen) return null;

  const handleUnitChange = (u: MeasurementUnit) => {
    const updated = { ...user, preferredUnit: u };
    saveUserProfile(updated);
    onUpdateUser(updated);
  };

  const handleCurrencyChange = (c: string) => {
    const updated = { ...user, currency: c };
    saveUserProfile(updated);
    onUpdateUser(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden text-xs text-slate-300">
        <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">System Settings & Preferences</h2>
              <p className="text-[11px] text-slate-400">Architectural units, currency & rendering defaults</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Measurement System</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleUnitChange('ft')}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  user.preferredUnit === 'ft'
                    ? 'bg-blue-600/20 border-blue-500 text-blue-400 font-semibold'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
                }`}
              >
                <div>
                  <div>Imperial Units (Feet & Inches)</div>
                  <div className="text-[10px] text-slate-400 font-normal">Standard Residential CAD</div>
                </div>
                {user.preferredUnit === 'ft' && <Check className="w-4 h-4 text-blue-400" />}
              </button>

              <button
                type="button"
                onClick={() => handleUnitChange('m')}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  user.preferredUnit === 'm'
                    ? 'bg-blue-600/20 border-blue-500 text-blue-400 font-semibold'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
                }`}
              >
                <div>
                  <div>Metric Units (Meters)</div>
                  <div className="text-[10px] text-slate-400 font-normal">SI Standard</div>
                </div>
                {user.preferredUnit === 'm' && <Check className="w-4 h-4 text-blue-400" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1.5">Cost Estimation Currency</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { code: 'INR', label: '₹ INR (Rupees)' },
                { code: 'USD', label: '$ USD (Dollars)' },
                { code: 'EUR', label: '€ EUR (Euros)' }
              ].map((curr) => (
                <button
                  key={curr.code}
                  type="button"
                  onClick={() => handleCurrencyChange(curr.code)}
                  className={`p-2 rounded-lg border text-center transition-colors ${
                    user.currency === curr.code
                      ? 'bg-blue-600/20 border-blue-500 text-blue-400 font-semibold'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
                  }`}
                >
                  {curr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-1.5 font-mono text-[11px]">
            <div className="text-slate-300 font-semibold font-sans">Project Specification Defaults:</div>
            <div className="flex justify-between text-slate-400">
              <span>Standard Wall Height:</span>
              <span className="text-slate-200">10.0 ft (3.05 m)</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Exterior Wall Thickness:</span>
              <span className="text-slate-200">9.0 in (0.23 m)</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Interior Partition Thickness:</span>
              <span className="text-slate-200">4.5 in (0.11 m)</span>
            </div>
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-800 bg-slate-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-colors"
          >
            Save & Apply
          </button>
        </div>
      </div>
    </div>
  );
};
