import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, CheckCircle2, Clock, Users, Utensils, XCircle } from 'lucide-react';
import { dashboardAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

const PIE_COLORS = ['#0F172A', '#047857', '#D97706', '#0284C7'];

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await dashboardAPI.admin({ target_date: targetDate });
        setData(res.data);
      } catch {
        showToast('Failed to load admin analytics', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [targetDate, showToast]);

  if (loading) return <LoadingSpinner label="Loading analytics dashboard..." />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Analytics Dashboard</h1>
          <p className="text-sm text-slate-500">Real-time hostel student registrations, bookings, and collection efficiency.</p>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-500" />
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="input-field w-44"
          />
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="card-surface p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 flex items-center justify-between">
            Registered <Users className="h-4 w-4 text-slate-700" />
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.total_registered_students}</p>
          <p className="text-xs text-emerald-700 font-medium">{data.active_students} active</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 flex items-center justify-between">
            Bookings Today <Utensils className="h-4 w-4 text-emerald-700" />
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{data.total_bookings_today}</p>
          <p className="text-xs text-slate-500">
            B:{data.breakfast_bookings} L:{data.lunch_bookings} S:{data.snacks_bookings} D:{data.dinner_bookings}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 flex items-center justify-between">
            Collected <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{data.total_meals_collected}</p>
          <p className="text-xs text-slate-500">{data.collection_percentage}% collection rate</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 flex items-center justify-between">
            Pending <Clock className="h-4 w-4 text-amber-600" />
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{data.pending_collections}</p>
          <p className="text-xs text-slate-500">Awaiting verification</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 flex items-center justify-between">
            Cancelled <XCircle className="h-4 w-4 text-rose-600" />
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-600">{data.cancelled_bookings}</p>
          <p className="text-xs text-slate-500">{data.expired_bookings} expired</p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Daily Booking &amp; Collection Trend (7 Days)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="booked" name="Booked" fill="#0F172A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#047857" radius={[6, 6, 0, 0]} />
                <Bar dataKey="cancelled" name="Cancelled" fill="#E11D48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Meal-wise Booking Distribution ({data.target_date})</h2>
          <div className="h-72 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.meal_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {data.meal_distribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Weekly Meal Breakdown</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weekly_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="BREAKFAST" stackId="a" fill="#0F172A" />
                <Bar dataKey="LUNCH" stackId="a" fill="#047857" />
                <Bar dataKey="SNACKS" stackId="a" fill="#D97706" />
                <Bar dataKey="DINNER" stackId="a" fill="#0284C7" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Monthly Summary &amp; Student Participation</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.student_participation_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="participation_pct"
                  name="Participation (%)"
                  stroke="#047857"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="students"
                  name="Unique Students"
                  stroke="#0F172A"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="card-surface p-5">
        <h2 className="text-base font-bold text-slate-900 mb-4">30-Day Weekly Comparison</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthly_chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="booked" name="Total Booked" fill="#1E293B" radius={[6, 6, 0, 0]} />
              <Bar dataKey="collected" name="Total Collected" fill="#059669" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
