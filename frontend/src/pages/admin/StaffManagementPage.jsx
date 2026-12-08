import React, { useEffect, useState } from 'react';
import { Plus, Power, ShieldCheck, Trash2 } from 'lucide-react';
import { hostelAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function StaffManagementPage() {
  const { showToast } = useToast();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    staff_id: '',
    full_name: '',
    email: '',
    mobile_number: '',
    shift: 'FULL_DAY',
    counter_name: 'Counter 1 - Main Mess',
    password: 'Staff@123',
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await hostelAPI.listStaff();
      setStaff(data);
    } catch {
      showToast('Failed to load staff accounts', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await hostelAPI.createStaff(form);
      showToast('Mess staff account created');
      setForm({
        staff_id: '',
        full_name: '',
        email: '',
        mobile_number: '',
        shift: 'FULL_DAY',
        counter_name: 'Counter 1 - Main Mess',
        password: 'Staff@123',
      });
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to add staff', 'error');
    }
  };

  const toggleStatus = async (s) => {
    try {
      await hostelAPI.updateStaff(s.staff_id, { is_active: !s.is_active });
      showToast(`Staff ${s.staff_id} updated`);
      load();
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  const deleteStaff = async (s) => {
    try {
      await hostelAPI.deleteStaff(s.staff_id);
      showToast(`Staff ${s.staff_id} removed`);
      load();
    } catch {
      showToast('Delete failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading mess staff..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mess Staff Management</h1>
        <p className="text-sm text-slate-500">Authorize counter staff to scan and verify student meal collections.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="card-surface p-5 space-y-3 h-fit">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Add Staff Account
          </h2>
          <input
            required
            placeholder="Staff ID (e.g. STAFF003)"
            value={form.staff_id}
            onChange={(e) => setForm({ ...form, staff_id: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Full Name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="input-field"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Mobile Number"
            value={form.mobile_number}
            onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
            className="input-field"
          />
          <select
            value={form.shift}
            onChange={(e) => setForm({ ...form, shift: e.target.value })}
            className="input-field"
          >
            <option value="MORNING">MORNING</option>
            <option value="EVENING">EVENING</option>
            <option value="FULL_DAY">FULL_DAY</option>
          </select>
          <input
            required
            placeholder="Counter Name"
            value={form.counter_name}
            onChange={(e) => setForm({ ...form, counter_name: e.target.value })}
            className="input-field"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="input-field"
          />
          <button type="submit" className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            Add Mess Staff
          </button>
        </form>

        <div className="lg:col-span-2 card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Staff ID</th>
                  <th className="px-4 py-3">Name &amp; Email</th>
                  <th className="px-4 py-3">Counter &amp; Shift</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{s.staff_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.full_name}</p>
                      <p className="text-xs text-slate-500">{s.email} • {s.mobile_number}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {s.counter_name}
                      <br />
                      <span className="text-slate-500">{s.shift}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button onClick={() => toggleStatus(s)} className="btn-secondary px-2.5 py-1.5 text-xs">
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => deleteStaff(s)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700"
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
      </div>
    </div>
  );
}
