import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { verificationAPI } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function VerificationHistoryPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (dateFilter) params.target_date = dateFilter;
        const { data } = await verificationAPI.history(params);
        setRows(data);
      } catch {
        showToast('Failed to load verification history', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [statusFilter, dateFilter, showToast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Verification History</h1>
          <p className="text-sm text-slate-500">Audit trail of all QR scan and manual food verifications.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="input-field w-44"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-40"
          >
            <option value="">All Outcomes</option>
            <option value="SUCCESS">Success</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading verification logs..." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={History}
          title="No verification history matches"
          description="Try clearing filters to view all recent counter verifications."
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Meal</th>
                  <th className="px-4 py-3">Method &amp; Staff</th>
                  <th className="px-4 py-3">Status / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(r.verified_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {r.booking_reference || 'INVALID'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{r.student_name || '-'}</p>
                      <p className="text-xs text-slate-500">
                        {r.student_id_code} {r.hostel_info ? `• ${r.hostel_info}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {r.meal_type || '-'} {r.booking_date ? `(${r.booking_date})` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-semibold">{r.verification_method}</span>
                      <br />
                      {r.staff_name} ({r.staff_id_code})
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                      {r.rejection_reason && (
                        <p className="mt-1 text-xs text-rose-600">{r.rejection_reason}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
