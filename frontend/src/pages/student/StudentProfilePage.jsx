import React, { useState } from 'react';
import { Building2, Mail, Phone, UserCheck } from 'lucide-react';
import { authAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/StatusBadge';

export default function StudentProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [mobile, setMobile] = useState(user?.mobile_number || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateProfile({ mobile_number: mobile, gender });
      await refreshUser();
      showToast('Profile details updated');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Student Profile</h1>
        <p className="text-sm text-slate-500">
          Hostel and registration records are verified by administration. You may update permitted contact fields.
        </p>
      </div>

      <div className="card-surface p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-700 text-xl font-bold text-white">
              {user?.full_name?.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.full_name}</h2>
              <p className="text-sm text-slate-500">
                {user?.identifier} • Reg: {user?.register_number}
              </p>
            </div>
          </div>
          <StatusBadge status={user?.account_status || 'ACTIVE'} />
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> Email Address
            </p>
            <p className="mt-1 font-semibold text-slate-900">{user?.email}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" /> Department &amp; Year
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {user?.department} • Year {user?.year_of_study}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 sm:col-span-2">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Hostel Allocation
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {user?.hostel_name} • {user?.hostel_block} • Room {user?.room_number}
            </p>
          </div>
        </div>
      </div>

      <div className="card-surface p-6">
        <h3 className="text-base font-bold text-slate-900 mb-4">Update Permitted Details</h3>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" /> Mobile Number
                </span>
              </label>
              <input
                type="text"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="input-field">
                <option value="">Not Specified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
