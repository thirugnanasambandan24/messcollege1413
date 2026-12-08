import React, { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { bookingAPI } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function BookingManagementPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    booking_date: '',
    meal_type: '',
    status: '',
    student_id: '',
    collection_status: '',
  });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const { data } = await bookingAPI.listAll(params);
      setBookings(data.items || []);
      setTotal(data.total || 0);
    } catch {
      showToast('Failed to load bookings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, filters]);

  const handleAdminCancel = async (b) => {
    try {
      await bookingAPI.cancel(b.id, 'Cancelled by admin');
      showToast(`Cancelled ${b.booking_reference}`);
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Cancel failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Booking Management</h1>
        <p className="text-sm text-slate-500">Filter and audit all student meal reservations ({total} total).</p>
      </div>

      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="date"
          value={filters.booking_date}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, booking_date: e.target.value });
          }}
          className="input-field"
        />
        <select
          value={filters.meal_type}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, meal_type: e.target.value });
          }}
          className="input-field"
        >
          <option value="">All Meals</option>
          <option value="BREAKFAST">Breakfast</option>
          <option value="LUNCH">Lunch</option>
          <option value="SNACKS">Snacks</option>
          <option value="DINNER">Dinner</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, status: e.target.value });
          }}
          className="input-field"
        >
          <option value="">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COLLECTED">Collected</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
        <select
          value={filters.collection_status}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, collection_status: e.target.value });
          }}
          className="input-field"
        >
          <option value="">Collection: All</option>
          <option value="COLLECTED">Collected Only</option>
          <option value="UNCOLLECTED">Uncollected Only</option>
        </select>
        <input
          type="text"
          placeholder="Student ID (e.g. STU2026)"
          value={filters.student_id}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, student_id: e.target.value });
          }}
          className="input-field"
        />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No matching bookings" description="Adjust filters to view records." />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Date &amp; Meal</th>
                  <th className="px-4 py-3">Food</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold">{b.booking_reference}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.student?.full_name}</p>
                      <p className="text-xs text-slate-500">
                        {b.student?.student_id} • {b.student?.hostel_block}/{b.student?.room_number}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold">{b.meal_type}</span>
                      <br />
                      {b.booking_date}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{b.menu?.food_name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {b.status === 'CONFIRMED' && (
                        <button
                          onClick={() => handleAdminCancel(b)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>Page {page} of {Math.max(1, Math.ceil(total / 20))}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary px-3 py-1 text-xs">
                Previous
              </button>
              <button
                disabled={page * 20 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-3 py-1 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
