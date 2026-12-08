import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, QrCode, XCircle } from 'lucide-react';
import { bookingAPI } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [mealFilter, setMealFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (mealFilter) params.meal_type = mealFilter;
      const { data } = await bookingAPI.my(params);
      setBookings(data.items || []);
      setTotal(data.total || 0);
    } catch {
      showToast('Failed to load your bookings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, mealFilter]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await bookingAPI.cancel(cancelTarget.id, 'Cancelled by student');
      showToast(`Booking ${cancelTarget.booking_reference} cancelled`);
      setCancelTarget(null);
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not cancel booking', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Meal Bookings</h1>
          <p className="text-sm text-slate-500">Total records: {total}. Open QR passes or cancel before deadlines.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="input-field w-40"
          >
            <option value="">All Meals</option>
            <option value="BREAKFAST">Breakfast</option>
            <option value="LUNCH">Lunch</option>
            <option value="SNACKS">Snacks</option>
            <option value="DINNER">Dinner</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-40"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COLLECTED">Collected</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading booking history..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No meal bookings found"
          description="Reserve your daily meals from the menu to generate QR passes."
          action={
            <Link to="/student/menu" className="btn-primary">
              Browse Daily Menu
            </Link>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Booking Ref</th>
                  <th className="px-4 py-3.5">Date &amp; Meal</th>
                  <th className="px-4 py-3.5">Menu</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900">
                      {b.booking_reference}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{b.meal_type}</p>
                      <p className="text-xs text-slate-500">{b.booking_date}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{b.menu?.food_name}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/student/bookings/${b.id}/qr`}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR Pass
                        </Link>
                        {b.status === 'CONFIRMED' && (
                          <button
                            onClick={() => setCancelTarget(b)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        title="Cancel Meal Booking?"
        message={`Are you sure you want to cancel ${cancelTarget?.meal_type} (${cancelTarget?.booking_reference}) for ${cancelTarget?.booking_date}?`}
        confirmLabel="Yes, Cancel Booking"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
