import React, { useState } from 'react';
import { UserProfile } from '../../types';
import { saveUserProfile, DEFAULT_USER } from '../../services/storage';
import { UserCheck, Lock, Mail, User, X, Sparkles } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  onUpdateUser: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateUser
}) => {
  if (!isOpen) return null;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState<string>(currentUser.name);
  const [email, setEmail] = useState<string>(currentUser.email);
  const [role, setRole] = useState<UserProfile['role']>(currentUser.role);
  const [password, setPassword] = useState<string>('••••••••');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      ...currentUser,
      name: name.trim() || 'Sahana C J',
      email: email.trim() || 'sahanacj990@gmail.com',
      role
    };
    saveUserProfile(updated);
    onUpdateUser(updated);
    onClose();
  };

  const handleDemoLogin = (demoRole: UserProfile['role'], demoName: string, demoEmail: string) => {
    const demoUser: UserProfile = {
      id: `usr-${Date.now()}`,
      name: demoName,
      email: demoEmail,
      role: demoRole,
      preferredUnit: 'ft',
      currency: 'INR'
    };
    saveUserProfile(demoUser);
    onUpdateUser(demoUser);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden text-xs text-slate-300">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {mode === 'login' ? 'Architect Account Login' : 'Register New Account'}
              </h2>
              <p className="text-[11px] text-slate-400">ArchPlan 3D Identity & Project Sync</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Demo Access Bar */}
        <div className="p-3 bg-slate-950/60 border-b border-slate-800">
          <p className="text-[10px] text-slate-400 uppercase font-mono tracking-wider mb-2">
            Instant Demo Profiles
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleDemoLogin('Architect', 'Sahana C J (Lead Architect)', 'sahanacj990@gmail.com')}
              className="p-2 bg-slate-800 hover:bg-blue-600/20 text-slate-200 hover:text-blue-400 border border-slate-700/60 rounded-lg text-left transition-colors"
            >
              <div className="font-semibold text-[11px]">Architect Sahana</div>
              <div className="text-[10px] text-slate-400">Full CAD & BIM Permissions</div>
            </button>
            <button
              onClick={() => handleDemoLogin('Client', 'Dr. Anand Rao (Client)', 'anand.rao@example.com')}
              className="p-2 bg-slate-800 hover:bg-blue-600/20 text-slate-200 hover:text-blue-400 border border-slate-700/60 rounded-lg text-left transition-colors"
            >
              <div className="font-semibold text-[11px]">Residential Client</div>
              <div className="text-[10px] text-slate-400">Review & 3D Walkthrough</div>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-slate-400 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  placeholder="Sahana C J"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-slate-400 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
                placeholder="sahanacj990@gmail.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Professional Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
            >
              <option value="Architect">Architect / BIM Designer</option>
              <option value="Civil Engineer">Civil Engineer</option>
              <option value="Student">BCA Final Year Student</option>
              <option value="Client">Residential Home Client</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold transition-colors mt-2"
          >
            {mode === 'login' ? 'Sign In to Workspace' : 'Create Architect Profile'}
          </button>

          <div className="text-center pt-2 text-[11px] text-slate-400">
            {mode === 'login' ? (
              <span>
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-blue-400 hover:underline font-medium"
                >
                  Register here
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-blue-400 hover:underline font-medium"
                >
                  Sign in
                </button>
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
