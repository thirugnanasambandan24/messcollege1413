import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Edit3, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { studentAPI } from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { EmptyState, LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function StudentManagementPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await studentAPI.list({
        search: search || undefined,
        account_status: statusFilter || undefined,
        page,
        page_size: 15,
      });
      setStudents(data.items || []);
      setTotal(data.total || 0);
    } catch {
      showToast('Failed to load students', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setImporting(true);
    try {
      const { data } = await studentAPI.importFile(formData);
      setImportResult(data);
      showToast(`Imported ${data.created_count} student(s). Skipped ${data.skipped_count}.`);
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Bulk import failed', 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await studentAPI.downloadTemplate();
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student_import_template.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Failed to download template', 'error');
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    try {
      await studentAPI.remove(deleteTarget.student_id, false);
      showToast(`Student ${deleteTarget.student_id} deactivated`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Action failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500">
            Admin-controlled hostel student registry ({total} total students).
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={handleDownloadTemplate} className="btn-secondary text-xs">
            <Download className="h-4 w-4" />
            CSV Template
          </button>
          <label className="btn-navy text-xs cursor-pointer">
            <Upload className="h-4 w-4" />
            {importing ? 'Importing...' : 'Import CSV / Excel'}
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleImportFile} className="hidden" />
          </label>
          <Link to="/admin/students/new" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Add Student
          </Link>
        </div>
      </div>

      {importResult && (
        <div className="card-surface p-4 bg-emerald-50/60 border-emerald-200 text-sm">
          <p className="font-semibold text-emerald-900">
            Bulk Import Summary: {importResult.created_count} created, {importResult.skipped_count} skipped out of{' '}
            {importResult.total_rows} rows.
          </p>
          {importResult.errors?.length > 0 && (
            <ul className="mt-2 list-disc list-inside text-xs text-rose-700 space-y-0.5">
              {importResult.errors.slice(0, 5).map((er, i) => (
                <li key={i}>
                  Row {er.row} ({er.identifier}): {er.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSearch} className="card-surface p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Student ID, Register No, Name, Department, Block, or Room..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="input-field sm:w-44"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <button type="submit" className="btn-navy">
          Search
        </button>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading students..." />
      ) : students.length === 0 ? (
        <EmptyState icon={Users} title="No students match your search" description="Add a student or clear filters." />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Student ID / Reg</th>
                  <th className="px-4 py-3">Name &amp; Contact</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Hostel &amp; Room</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-slate-900">{s.student_id}</p>
                      <p className="text-xs text-slate-500">{s.register_number}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.full_name}</p>
                      <p className="text-xs text-slate-500">{s.email} • {s.mobile_number}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {s.department} (Yr {s.year_of_study})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {s.hostel_name}
                      <br />
                      {s.hostel_block} • Room {s.room_number}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.account_status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <Link
                          to={`/admin/students/${s.student_id}/edit`}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Link>
                        {s.account_status === 'ACTIVE' && (
                          <button
                            onClick={() => setDeleteTarget(s)}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-100"
                            title="Deactivate student"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {page} of {Math.max(1, Math.ceil(total / 15))}
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary px-3 py-1 text-xs">
                Previous
              </button>
              <button
                disabled={page * 15 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-3 py-1 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title="Deactivate Student Account?"
        message={`Deactivating ${deleteTarget?.full_name} (${deleteTarget?.student_id}) will block their login and meal bookings.`}
        confirmLabel="Deactivate"
        onConfirm={handleDeactivate}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
