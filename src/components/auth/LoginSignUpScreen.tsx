import React, { useState } from 'react';
import { UserProfile } from '../../types';
import {
  authenticateUser,
  registerUserAccount,
  resetUserPassword,
  getRememberedCredentials
} from '../../services/storage';
import {
  Building2,
  Lock,
  Mail,
  User,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ArrowLeft
} from 'lucide-react';
import { APP_IMAGES } from '../../assets/projectImages';

interface LoginSignUpScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  currentUser: UserProfile;
}

type AuthViewMode = 'login' | 'register' | 'forgot_password';

export const LoginSignUpScreen: React.FC<LoginSignUpScreenProps> = ({
  onLoginSuccess
}) => {
  const remembered = getRememberedCredentials();

  const [mode, setMode] = useState<AuthViewMode>('login');

  // Login & Register fields ONLY (No house-planning or plot inputs)
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>(remembered.email || 'sahanacj08@gmail.com');
  const [password, setPassword] = useState<string>('password123');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(remembered.rememberMe);

  // Password visibility toggles
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState<string>(remembered.email || '');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');

  // Validation & feedback messages
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>('');
  const [formSuccess, setFormSuccess] = useState<string>('');

  const switchMode = (nextMode: AuthViewMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError('');
    setFormSuccess('');
    if (nextMode === 'register') {
      setPassword('');
      setConfirmPassword('');
    } else if (nextMode === 'forgot_password') {
      setResetEmail(email);
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    const errs: Record<string, string> = {};

    if (!validateEmail(email)) {
      errs.email = 'Enter a valid email address (e.g., name@domain.com).';
    }
    if (!password || password.length < 4) {
      errs.password = 'Please enter your account password.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    const result = authenticateUser(email, password, rememberMe);
    if (!result.ok || !result.user) {
      setFormError(result.error || 'Unable to sign in. Please verify your credentials.');
      return;
    }

    onLoginSuccess(result.user);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    const errs: Record<string, string> = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Please enter your full name.';
    }
    if (!validateEmail(email)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 6) {
      errs.password = 'Password must contain at least 6 characters.';
    }
    if (confirmPassword !== password) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    const result = registerUserAccount(fullName, email, password);
    if (!result.ok || !result.user) {
      setFormError(result.error || 'Registration failed. Please check your details.');
      return;
    }

    onLoginSuccess(result.user);
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    const errs: Record<string, string> = {};

    if (!validateEmail(resetEmail)) {
      errs.resetEmail = 'Please enter a valid registered email address.';
    }
    if (!newPassword || newPassword.length < 6) {
      errs.newPassword = 'New password must be at least 6 characters.';
    }
    if (confirmNewPassword !== newPassword) {
      errs.confirmNewPassword = 'Confirm password does not match new password.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    const res = resetUserPassword(resetEmail, newPassword);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }

    setEmail(resetEmail);
    setPassword(newPassword);
    setMode('login');
    setFormSuccess(res.message);
  };

  return (
    <div className="relative w-full min-h-screen flex flex-col justify-between overflow-x-hidden overflow-y-auto font-sans bg-stone-950">
      {/* Full-Screen Architectural Villa & Blueprint Background Image (Unique to Login, Zero Blue Color) */}
      <img
        src={APP_IMAGES.loginVillaHero}
        alt="NIVASA Architectural Villa & Blueprint Studio"
        referrerPolicy="no-referrer"
        onError={(e) => {
          const target = e.currentTarget;
          if (!target.dataset.fallback) {
            target.dataset.fallback = 'true';
            target.src = APP_IMAGES.welcomeArchitectBg;
          }
        }}
        className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
      />
      {/* Warm-neutral contrast overlay across the background photo so the centered card stands out crisply — zero blue tint */}
      <div className="fixed inset-0 bg-gradient-to-b from-black/55 via-black/40 to-black/75 pointer-events-none" />

      {/* Spacer for balanced vertical centering */}
      <div className="h-2 shrink-0" />

      {/* Centered Middle Login / Sign Up Focal Stack on the Background Image */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        {/* Centered NIVASA Brand Header & Project Description */}
        <div className="text-center mb-5 max-w-md">
          <div className="inline-flex items-center gap-2.5 bg-white/95 backdrop-blur-md px-4 py-2 rounded-2xl shadow-lg border border-stone-200/90 mb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="text-left">
              <h1 className="text-base font-extrabold tracking-tight text-neutral-900 leading-none">
                NIVASA
              </h1>
              <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                Vastu 2D &amp; 3D Home Planner
              </p>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight drop-shadow-md">
            A smarter way to shape your home.
          </h2>
        </div>

        {/* Centered Authentication Card */}
        <div className="w-full max-w-[430px] bg-white/95 backdrop-blur-md rounded-3xl p-6 sm:p-8 shadow-[0_25px_60px_-12px_rgba(0,0,0,0.55)] border border-white/70 text-neutral-900">
          {/* Mode Segmented Switcher */}
          {mode !== 'forgot_password' && (
            <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-2xl border border-stone-200 mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  mode === 'login'
                    ? 'bg-white text-neutral-900 shadow-sm border border-stone-200/80'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  mode === 'register'
                    ? 'bg-white text-neutral-900 shadow-sm border border-stone-200/80'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Header Copy */}
          <div className="mb-6">
            {mode === 'login' && (
              <>
                <h2 className="text-2xl font-extrabold text-neutral-900 tracking-tight">
                  Welcome back
                </h2>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  Sign in with your email and password to open your NIVASA workspace.
                </p>
              </>
            )}
            {mode === 'register' && (
              <>
                <h2 className="text-2xl font-extrabold text-neutral-900 tracking-tight">
                  Create your account
                </h2>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  Register to create, save, and export Vastu 2D &amp; 3D house plans.
                </p>
              </>
            )}
            {mode === 'forgot_password' && (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 mb-3"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
                <h2 className="text-2xl font-extrabold text-neutral-900 tracking-tight">
                  Reset password
                </h2>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  Enter your registered email address and choose a new password.
                </p>
              </>
            )}
          </div>

          {/* Feedback Banners */}
          {formError && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* 1. SIGN IN FORM — Strictly Email + Password */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Email Address
                </label>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.email
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <Mail className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: '' });
                    }}
                    placeholder="architect@nivasa.studio"
                    className="w-full bg-transparent px-3 py-3 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1.5 text-[11px] font-medium text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="text-xs font-bold text-neutral-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot_password')}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.password
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <Lock className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: '' });
                    }}
                    placeholder="Enter your password"
                    className="w-full bg-transparent px-3 py-3 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg transition-colors shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1.5 text-[11px] font-medium text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-medium text-neutral-600">Remember me</span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-xl font-bold text-sm transition-all duration-150 shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-3 border-t border-stone-100 text-center text-xs text-neutral-500">
                Don&apos;t have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  Create Account
                </button>
              </div>
            </form>
          )}

          {/* 2. REGISTRATION FORM — Strictly Full Name, Email, Password, Confirm Password */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="reg-fullname" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Full Name
                </label>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.fullName
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <User className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="reg-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: '' });
                    }}
                    placeholder="Enter your full name"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                {fieldErrors.fullName && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Email Address
                </label>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.email
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <Mail className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: '' });
                    }}
                    placeholder="you@example.com"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Password
                </label>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.password
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <Lock className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: '' });
                    }}
                    placeholder="Create a password (min. 6 chars)"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg transition-colors shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Confirm Password
                </label>
                <div
                  className={`group flex items-center rounded-xl border bg-stone-50 px-3.5 transition-all duration-200 focus-within:bg-white focus-within:ring-4 ${
                    fieldErrors.confirmPassword
                      ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/10'
                      : 'border-stone-200 hover:border-stone-300 focus-within:border-emerald-600 focus-within:ring-emerald-600/10'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 transition-colors shrink-0" />
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) setFieldErrors({ ...fieldErrors, confirmPassword: '' });
                    }}
                    placeholder="Re-enter your password"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg transition-colors shrink-0"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 mt-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-xl font-bold text-sm transition-all duration-150 shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-3 border-t border-stone-100 text-center text-xs text-neutral-500">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {/* 3. FORGOT PASSWORD RESET FORM */}
          {mode === 'forgot_password' && (
            <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Registered Email Address
                </label>
                <div className="group flex items-center rounded-xl border border-stone-200 bg-stone-50 px-3.5 transition-all focus-within:bg-white focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/10">
                  <Mail className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 shrink-0" />
                  <input
                    id="reset-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your account email"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                {fieldErrors.resetEmail && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.resetEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="reset-new-pw" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  New Password
                </label>
                <div className="group flex items-center rounded-xl border border-stone-200 bg-stone-50 px-3.5 transition-all focus-within:bg-white focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/10">
                  <KeyRound className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 shrink-0" />
                  <input
                    id="reset-new-pw"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-neutral-400 hover:text-neutral-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.newPassword && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.newPassword}</p>
                )}
              </div>

              <div>
                <label htmlFor="reset-confirm-pw" className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Confirm New Password
                </label>
                <div className="group flex items-center rounded-xl border border-stone-200 bg-stone-50 px-3.5 transition-all focus-within:bg-white focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/10">
                  <ShieldCheck className="w-4 h-4 text-neutral-400 group-focus-within:text-emerald-600 shrink-0" />
                  <input
                    id="reset-confirm-pw"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                  />
                </div>
                {fieldErrors.confirmNewPassword && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.confirmNewPassword}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition-all shadow-md shadow-emerald-600/20"
              >
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Subtle Centered Footer Credits over Background Image */}
      <footer className="relative z-10 px-4 py-3.5 text-center text-xs text-stone-200 border-t border-white/15 bg-black/35 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <span>
            Project Done By: <strong className="text-white">Sahana.C.J &amp; Shruthi.M</strong>
          </span>
          <span className="hidden sm:inline text-white/40">•</span>
          <span>
            Guides: <strong className="text-emerald-300">Prof. Sindhu &amp; Prof. Sowmya.B.S</strong>
          </span>
        </div>
      </footer>
    </div>
  );
};
