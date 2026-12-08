import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Power, Trash2, UtensilsCrossed } from 'lucide-react';
import { menuAPI } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function MenuManagementPage() {
  const { showToast } = useToast();
  const [menus, setMenus] = useState([]);
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const params = { include_inactive: true };
      if (dateFilter) params.menu_date = dateFilter;
      const { data } = await menuAPI.list(params);
      setMenus(data);
    } catch {
      showToast('Failed to load menus', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [dateFilter]);

  const toggleActive = async (menu) => {
    try {
      await menuAPI.update(menu.id, { is_active: !menu.is_active });
      showToast(`${menu.food_name} ${!menu.is_active ? 'activated' : 'deactivated'}`);
      load();
    } catch {
      showToast('Failed to update menu status', 'error');
    }
  };

  const deleteMenu = async (menu) => {
    try {
      const { data } = await menuAPI.remove(menu.id);
      showToast(data.message);
      load();
    } catch {
      showToast('Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Food Menu Management</h1>
          <p className="text-sm text-slate-500">Configure daily meal items, timings, availability, and booking limits.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="input-field w-44"
          />
          <Link to="/admin/menus/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Food Menu
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading menus..." />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No menus configured"
          description="Create daily menus for Breakfast, Lunch, Snacks, and Dinner."
          action={
            <Link to="/admin/menus/new" className="btn-primary">
              Add First Menu
            </Link>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Date &amp; Meal</th>
                  <th className="px-4 py-3">Food Name</th>
                  <th className="px-4 py-3">Book Window</th>
                  <th className="px-4 py-3">Collection Window</th>
                  <th className="px-4 py-3">Quota</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {menus.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{m.menu_date}</p>
                      <p className="text-xs font-bold text-emerald-700">{m.meal_type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{m.food_name}</p>
                      <p className="text-xs text-slate-500">{m.items?.length || 0} items</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {String(m.booking_start_time).slice(0, 5)} – {String(m.booking_deadline).slice(0, 5)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {String(m.collection_start_time).slice(0, 5)} – {String(m.collection_end_time).slice(0, 5)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {m.available_quantity !== null ? `${m.available_quantity} / ${m.max_quantity}` : 'Unlimited'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          m.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {m.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          onClick={() => toggleActive(m)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title="Toggle active"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => deleteMenu(m)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-100"
                          title="Delete menu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
