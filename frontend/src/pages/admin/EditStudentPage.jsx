import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { studentAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function EditStudentPage() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await studentAPI.get(studentId);
        setForm({ ...data, password: '' });
      } catch {
        showToast('Student not found', 'error');
        navigate('/admin/students');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [studentId, navigate, showToast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name,
        register_number: form.register_number,
        email: form.email,
        mobile_number: form.mobile_number,
        department: form.department,
        year_of_study: Number(form.year_of_study),
        hostel_name: form.hostel_name,
        hostel_block: form.hostel_block,
        room_number: form.room_number,
        gender: form.gender,
        account_status: form.account_status,
      };
      if (form.password) payload.password = form.password;
      await studentAPI.update(studentId, payload);
      showToast('Student details updated');
      navigate('/admin/students');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) return <LoadingSpinner label="Loading student record..." />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="max-w-3xl space-y-6">
      <button onClick={() => navigate('/admin/students')} className="btn-secondary px-3 py-1.5 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Students
      </button>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Edit Student: {form.student_id}</h1>
        <p className="text-sm text-slate-500">Update student details, hostel assignment, or account status.</p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input required value={form.full_name} onChange={set('full_name')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Register Number</label>
            <input required value={form.register_number} onChange={set('register_number')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" required value={form.email} onChange={set('email')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number</label>
            <input required value={form.mobile_number} onChange={set('mobile_number')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
            <input required value={form.department} onChange={set('department')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Year of Study</label>
            <select value={form.year_of_study} onChange={set('year_of_study')} className="input-field">
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Hostel Name</label>
            <input required value={form.hostel_name} onChange={set('hostel_name')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Hostel Block</label>
            <input required value={form.hostel_block} onChange={set('hostel_block')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Room Number</label>
            <input required value={form.room_number} onChange={set('room_number')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Account Status</label>
            <select value={form.account_status} onChange={set('account_status')} className="input-field">
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Reset Password (Optional)</label>
            <input
              type="password"
              value={form.password}
              onChange={set('password')}
              placeholder="Leave blank to keep existing password"
              className="input-field"
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
