import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { studentAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AddStudentPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    student_id: '',
    full_name: '',
    register_number: '',
    email: '',
    mobile_number: '',
    department: 'Computer Science',
    year_of_study: 1,
    hostel_name: 'Emerald Boys Hostel',
    hostel_block: 'Block A',
    room_number: '101',
    gender: 'Male',
    account_status: 'ACTIVE',
    password: 'Student@123',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await studentAPI.create({ ...form, year_of_study: Number(form.year_of_study) });
      showToast('Student account created successfully');
      navigate('/admin/students');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to register student', 'error');
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="max-w-3xl space-y-6">
      <button onClick={() => navigate('/admin/students')} className="btn-secondary px-3 py-1.5 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Students
      </button>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Register New Hostel Student</h1>
        <p className="text-sm text-slate-500">Only admin-registered students can log in and book meals.</p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Student ID *</label>
            <input required value={form.student_id} onChange={set('student_id')} placeholder="STU2026050" className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Register Number *</label>
            <input required value={form.register_number} onChange={set('register_number')} placeholder="REG2026050" className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
            <input required value={form.full_name} onChange={set('full_name')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email Address *</label>
            <input type="email" required value={form.email} onChange={set('email')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number *</label>
            <input required value={form.mobile_number} onChange={set('mobile_number')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Department *</label>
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
            <select value={form.gender} onChange={set('gender')} className="input-field">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Hostel Name *</label>
            <input required value={form.hostel_name} onChange={set('hostel_name')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Hostel Block *</label>
            <input required value={form.hostel_block} onChange={set('hostel_block')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Room Number *</label>
            <input required value={form.room_number} onChange={set('room_number')} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Initial Password *</label>
            <input type="password" required minLength={6} value={form.password} onChange={set('password')} className="input-field" />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          <UserPlus className="h-4 w-4" />
          {saving ? 'Registering...' : 'Create Student Account'}
        </button>
      </form>
    </div>
  );
}
