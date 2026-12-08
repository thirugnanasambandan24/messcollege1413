import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, History, KeyRound, ScanLine, Utensils } from 'lucide-react';
import { dashboardAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function StaffDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await dashboardAPI.staff();
        setData(res.data);
      } catch {
        showToast('Failed to load staff dashboard', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading counter dashboard..." />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-slate-900 p-6 sm:p-7 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
            <Utensils className="h-3.5 w-3.5" />
            Active Session: {data.current_meal_session} • {data.current_date}
          </span>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold">Mess Verification Counter</h1>
          <p className="mt-1 text-sm text-slate-300">
            Scan student meal QR codes or enter booking references to confirm food collection.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/staff/scanner" className="btn-primary py-3 px-5">
            <ScanLine className="h-4 w-4" />
            Launch QR Scanner
          </Link>
          <Link
            to="/staff/manual"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
          >
            <KeyRound className="h-4 w-4" />
            Manual Lookup
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Bookings Today</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.total_bookings_today}</p>
          <p className="mt-1 text-xs text-slate-500">All 4 sessions combined</p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase text-slate-500">Verified Collections</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{data.verified_collections_today}</p>
          <p className="mt-1 text-xs text-slate-500">Meals served today</p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase text-slate-500">Pending Collections</p>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">{data.pending_collections_today}</p>
          <p className="mt-1 text-xs text-slate-500">Awaiting counter check-in</p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">{data.current_meal_session} Session</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.session_collected} / {data.session_bookings}
          </p>
          <p className="mt-1 text-xs text-slate-500">Collected in active session</p>
        </div>
      </div>

      <div className="card-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-700" />
            Recent Verification Activity
          </h2>
          <Link to="/staff/history" className="text-xs font-semibold text-emerald-700 hover:underline">
            View Full History &rarr;
          </Link>
        </div>

        {data.recent_verifications.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No verification records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Meal</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_verifications.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(v.verified_at).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {v.booking_reference || 'N/A'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{v.student_name || 'Unknown'}</p>
                      <p className="text-xs text-slate-500">{v.student_id_code} {v.hostel_info ? `• ${v.hostel_info}` : ''}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{v.meal_type || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{v.verification_method}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={v.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
