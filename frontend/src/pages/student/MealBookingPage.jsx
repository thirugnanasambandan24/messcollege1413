import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Clock, ShieldCheck, Utensils } from 'lucide-react';
import { bookingAPI, menuAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function MealBookingPage() {
  const { menuId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [menus, setMenus] = useState([]);
  const [selectedMenuId, setSelectedMenuId] = useState(menuId ? Number(menuId) : null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const { data } = await menuAPI.list({ start_date: today });
        setMenus(data);
        if (!menuId && data.length > 0) {
          const firstOpen = data.find((m) => m.booking_open && !m.my_booking_id) || data[0];
          setSelectedMenuId(firstOpen.id);
        }
      } catch {
        showToast('Failed to load menus for booking', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [menuId, showToast]);

  const selectedMenu = menus.find((m) => m.id === Number(selectedMenuId));

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedMenu) return;
    setSubmitting(true);
    try {
      const { data } = await bookingAPI.create({
        menu_id: selectedMenu.id,
        notes: notes.trim() || null,
      });
      showToast('Meal booked successfully! QR pass generated.');
      navigate(`/student/bookings/${data.id}/confirmed`, { state: { booking: data } });
    } catch (err) {
      showToast(err.response?.data?.detail || 'Unable to complete booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing meal booking..." />;

  return (
    <div className="max-w-3xl space-y-6">
      <button onClick={() => navigate(-1)} className="btn-secondary px-3 py-1.5 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </button>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Book Hostel Meal</h1>
        <p className="text-sm text-slate-500">
          Review the meal menu, booking deadline, and collection timing before confirming.
        </p>
      </div>

      <form onSubmit={handleBook} className="card-surface p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Select Meal Slot</label>
          <select
            value={selectedMenuId || ''}
            onChange={(e) => setSelectedMenuId(Number(e.target.value))}
            className="input-field"
          >
            {menus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.menu_date} • {m.meal_type} — {m.food_name}{' '}
                {m.my_booking_id ? '(Already Booked)' : m.booking_open ? '(Open)' : '(Closed)'}
              </option>
            ))}
          </select>
        </div>

        {selectedMenu && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  {selectedMenu.meal_type} • {selectedMenu.menu_date}
                </span>
                <h2 className="text-xl font-bold text-slate-900">{selectedMenu.food_name}</h2>
              </div>
              <span className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                {selectedMenu.available_quantity !== null
                  ? `${selectedMenu.available_quantity} portions available`
                  : 'Unlimited portions'}
              </span>
            </div>

            {selectedMenu.description && <p className="text-sm text-slate-600">{selectedMenu.description}</p>}

            {selectedMenu.items?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedMenu.items.map((it) => (
                  <span
                    key={it.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <Utensils className="h-3 w-3 text-emerald-700" />
                    {it.item_name} ({it.dietary_tag})
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" />
                <div>
                  <p className="text-slate-500">Booking Window</p>
                  <p className="font-semibold text-slate-900">
                    {String(selectedMenu.booking_start_time).slice(0, 5)} –{' '}
                    {String(selectedMenu.booking_deadline).slice(0, 5)}
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                <div>
                  <p className="text-slate-500">Mess Collection Window</p>
                  <p className="font-semibold text-slate-900">
                    {String(selectedMenu.collection_start_time).slice(0, 5)} –{' '}
                    {String(selectedMenu.collection_end_time).slice(0, 5)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Dietary / Special Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Less spicy, no onion"
            className="input-field"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !selectedMenu || !selectedMenu.booking_open || Boolean(selectedMenu.my_booking_id)}
          className="btn-primary w-full py-3"
        >
          <CalendarCheck className="h-4 w-4" />
          {selectedMenu?.my_booking_id
            ? 'Already Booked for This Meal'
            : !selectedMenu?.booking_open
            ? 'Booking Window Closed'
            : submitting
            ? 'Confirming Reservation...'
            : 'Confirm & Generate QR Pass'}
        </button>
      </form>
    </div>
  );
}
