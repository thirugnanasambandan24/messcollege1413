import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ChefHat, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROLE_HOME = {
  STUDENT: '/student/dashboard',
  ADMIN: '/admin/dashboard',
  STAFF: '/staff/dashboard',
};

export default function LoginPage() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const expired = new URLSearchParams(location.search).get('expired') === '1';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both your ID/email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser = await login(identifier.trim(), password);
      showToast(`Welcome back, ${loggedUser.full_name}!`);
      navigate(ROLE_HOME[loggedUser.role] || '/', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.detail || 'Login failed. Please verify your credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (id, pwd) => {
    setIdentifier(id);
    setPassword(pwd);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 bg-slate-900 text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600">
              <ChefHat className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">CampusMess</h1>
              <p className="text-xs text-emerald-400 font-medium">Hostel Mess Management System</p>
            </div>
          </div>

          <div className="mt-12 max-w-lg">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Smart Meal Booking &amp; QR Verification for Campus Hostels
            </h2>
            <p className="mt-4 text-slate-300 text-base leading-relaxed">
              Reserve daily breakfast, lunch, evening snacks, and dinner in seconds, get tamper-proof QR meal passes,
              and streamline counter collection for hostel students and mess staff.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-800 pt-8">
          <div className="rounded-xl bg-slate-800/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Authorized Only</p>
            <p className="mt-1 text-sm text-slate-300">Admin-verified hostel student accounts prevent misuse.</p>
          </div>
          <div className="rounded-xl bg-slate-800/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">QR Pass</p>
            <p className="mt-1 text-sm text-slate-300">Single-use HMAC-signed tokens block duplicate scans.</p>
          </div>
          <div className="rounded-xl bg-slate-800/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Zero Waste</p>
            <p className="mt-1 text-sm text-slate-300">Accurate headcount analytics and meal quota limits.</p>
          </div>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="card-surface p-7 sm:p-9">
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4" />
              Secure Portal Sign In
            </div>
            <h3 className="mt-2 text-2xl font-bold text-slate-900">Sign in to your account</h3>
            <p className="mt-1 text-sm text-slate-500">
              Use your registered Student ID, Staff ID, Admin Code, or Email.
            </p>

            {expired && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Your session has expired. Please sign in again.
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Student / Staff ID or Email
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. STU2026001 or admin@college.edu"
                    className="input-field pl-10"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field pl-10 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Quick Demo Credentials
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('STU2026001', 'Student@123')}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800"
                >
                  Student Demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('STAFF001', 'Staff@123')}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800"
                >
                  Staff Demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('ADMIN001', 'Admin@123')}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800"
                >
                  Admin Demo
                </button>
              </div>
              <p className="mt-3 text-[11px] text-slate-400 text-center">
                Self-registration is disabled. Contact the Hostel Office for new student accounts.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
