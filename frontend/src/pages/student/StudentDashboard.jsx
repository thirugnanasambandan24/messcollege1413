import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Calendar, CheckCircle2, ClipboardList, QrCode, UtensilsCrossed } from 'lucide-react';
import { dashboardAPI } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import MealCard from '../../components/MealCard';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function StudentDashboard() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await dashboardAPI.student();
        setData(res.data);
      } catch {
        showToast('Failed to load student dashboard', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showToast]);

  if (loading) return <LoadingSpinner label="Loading your mess dashboard..." />;
  if (!data) return null;

  const { student, today_menus, upcoming_bookings, recent_history } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-slate-900 p-6 sm:p-7 text-white shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
            <Building2 className="h-3.5 w-3.5" />
            {student.hostel_name} • {student.hostel_block} • Room {student.room_number}
          </span>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {student.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Student ID: <span className="font-semibold text-white">{student.student_id}</span> • Today:{' '}
            <span className="font-semibold text-white">{data.today}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/student/menu" className="btn-primary">
            <UtensilsCrossed className="h-4 w-4" />
            Explore Menus
          </Link>
          <Link
            to="/student/bookings"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            <QrCode className="h-4 w-4" />
            My Bookings
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Available Today</span>
            <UtensilsCrossed className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.available_meals_today}</p>
          <p className="mt-1 text-xs text-slate-500">Meals open for booking</p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Booked Today</span>
            <Calendar className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.total_meals_booked_today}</p>
          <p className="mt-1 text-xs text-slate-500">Active today reservations</p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Collected Today</span>
            <CheckCircle2 className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.meals_collected_today}</p>
          <p className="mt-1 text-xs text-slate-500">Verified at mess counter</p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Pending Collection</span>
            <ClipboardList className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.pending_collections_today}</p>
          <p className="mt-1 text-xs text-slate-500">Ready with QR pass</p>
        </div>
      </div>

      {/* Today's 4 Meal Cards */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Today&apos;s Hostel Mess Menu</h2>
            <p className="text-xs text-slate-500">Breakfast, Lunch, Evening Snacks, and Dinner</p>
          </div>
          <Link to="/student/menu" className="text-sm font-semibold text-emerald-700 hover:text-emerald-800">
            View Weekly Schedule &rarr;
          </Link>
        </div>

        {today_menus.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No active menus published for today"
            description="Check upcoming dates in the Daily Menu page."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {today_menus.map((menu) => (
              <MealCard
                key={menu.id}
                menu={menu}
                onBook={(m) => navigate(`/student/book/${m.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Bookings & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Upcoming Bookings &amp; QR Passes</h2>
            <Link to="/student/bookings" className="text-xs font-semibold text-emerald-700">
              View all
            </Link>
          </div>
          {upcoming_bookings.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No upcoming confirmed bookings.</p>
          ) : (
            <div className="space-y-3">
              {upcoming_bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{b.meal_type}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {b.menu?.food_name} • {b.booking_date}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5">{b.booking_reference}</p>
                  </div>
                  <Link to={`/student/bookings/${b.id}/qr`} className="btn-secondary px-3 py-1.5 text-xs">
                    <QrCode className="h-3.5 w-3.5" />
                    QR
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Recent Booking History</h2>
            <Link to="/student/bookings" className="text-xs font-semibold text-emerald-700">
              Full history
            </Link>
          </div>
          {recent_history.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No booking history yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_history.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {b.meal_type} — {b.menu?.food_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.booking_date} • Ref: {b.booking_reference}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
