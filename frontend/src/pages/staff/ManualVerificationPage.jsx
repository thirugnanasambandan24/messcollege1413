import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Search } from 'lucide-react';
import { verificationAPI } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function ManualVerificationPage() {
  const { showToast } = useToast();
  const [bookingRef, setBookingRef] = useState('');
  const [expectedMeal, setExpectedMeal] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!bookingRef.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const { data } = await verificationAPI.manual({
        booking_reference: bookingRef.trim(),
        expected_meal_type: expectedMeal || null,
      });
      setResult(data);
      if (!data.valid) showToast(data.message, 'error');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Lookup failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!result?.booking?.id) return;
    setConfirming(true);
    try {
      const { data } = await verificationAPI.confirm(result.booking.id, {
        verification_method: 'MANUAL',
        expected_meal_type: expectedMeal || null,
      });
      setResult(data);
      showToast(data.message);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Confirmation failed', 'error');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manual Booking Verification</h1>
        <p className="text-sm text-slate-500">
          Enter a student&apos;s Booking Reference ID (e.g. MESS-261208-XXXX) to verify and issue food.
        </p>
      </div>

      <form onSubmit={handleLookup} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Booking Reference ID
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                placeholder="MESS-261208-0001"
                className="input-field pl-9 font-mono uppercase"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Meal Filter
            </label>
            <select
              value={expectedMeal}
              onChange={(e) => setExpectedMeal(e.target.value)}
              className="input-field"
            >
              <option value="">Any Meal</option>
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="SNACKS">Snacks</option>
              <option value="DINNER">Dinner</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-navy w-full py-3">
          <Search className="h-4 w-4" />
          {loading ? 'Looking up booking...' : 'Retrieve Booking Details'}
        </button>
      </form>

      {result && (
        <div className="card-surface p-6 space-y-5">
          <div
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              result.valid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {result.valid ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            )}
            <p className="text-sm font-medium">{result.message}</p>
          </div>

          {result.booking && (
            <div className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Student</p>
                <p className="font-bold text-slate-900">{result.booking.student?.full_name}</p>
                <p className="text-xs text-slate-500">{result.booking.student?.student_id}</p>
              </div>
              <div className="text-right">
                <StatusBadge status={result.booking.status} />
                <p className="text-xs text-slate-500 mt-1">{result.booking.booking_date}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Hostel Location</p>
                <p className="font-semibold text-slate-900">
                  {result.booking.student?.hostel_name} • {result.booking.student?.hostel_block} • Room{' '}
                  {result.booking.student?.room_number}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Meal</p>
                <p className="font-semibold text-slate-900">
                  {result.booking.meal_type} — {result.booking.menu?.food_name}
                </p>
              </div>
            </div>
          )}

          {result.can_collect && (
            <button onClick={handleConfirm} disabled={confirming} className="btn-primary w-full py-3.5">
              <CheckCircle2 className="h-5 w-5" />
              {confirming ? 'Confirming...' : 'Confirm Food Collection'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
