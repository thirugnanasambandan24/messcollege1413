import React, { useEffect, useState } from 'react';
import { Download, FileBarChart } from 'lucide-react';
import { reportAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import { useToast } from '../../context/ToastContext';

export default function ReportsPage() {
  const { showToast } = useToast();
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgoStr = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [reportMode, setReportMode] = useState('daily');
  const [targetDate, setTargetDate] = useState(todayStr);
  const [startDate, setStartDate] = useState(weekAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = async (fmt = 'json') => {
    const isFile = fmt !== 'json';
    if (!isFile) setLoading(true);
    try {
      let res;
      if (reportMode === 'daily') {
        res = await reportAPI.daily({ target_date: targetDate, format: fmt });
      } else if (reportMode === 'weekly') {
        res = await reportAPI.weekly({ end_date: endDate, format: fmt });
      } else if (reportMode === 'monthly') {
        const [y, m] = targetDate.split('-');
        res = await reportAPI.monthly({ year: Number(y), month: Number(m), format: fmt });
      } else {
        res = await reportAPI.mealSummary({
          start_date: startDate,
          end_date: endDate,
          report_type: reportMode,
          format: fmt,
        });
      }

      if (isFile) {
        const url = URL.createObjectURL(res.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = `campusmess_${reportMode}_report.${fmt}`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Downloaded ${fmt.toUpperCase()} report`);
      } else {
        setReportData(res.data);
      }
    } catch {
      showToast('Failed to generate report', 'error');
    } finally {
      if (!isFile) setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport('json');
  }, [reportMode, targetDate, startDate, endDate]);

  const rows = reportData?.rows || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const summary = reportData?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Exports</h1>
          <p className="text-sm text-slate-500">
            Generate daily, weekly, monthly, collection, uncollected food, participation, and hostel reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={() => fetchReport('csv')} className="btn-secondary">
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button onClick={() => fetchReport('xlsx')} className="btn-primary">
            <Download className="h-4 w-4" /> Export Excel (.xlsx)
          </button>
        </div>
      </div>

      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select value={reportMode} onChange={(e) => setReportMode(e.target.value)} className="input-field sm:col-span-2">
          <option value="daily">Daily Meal Booking Report</option>
          <option value="weekly">Weekly Booking Report</option>
          <option value="monthly">Monthly Booking Report</option>
          <option value="summary">Meal-wise Summary Report</option>
          <option value="collection">Meal Collection Report</option>
          <option value="uncollected">Uncollected Food Report</option>
          <option value="participation">Student Participation Report</option>
          <option value="hostel">Hostel-wise Booking Report</option>
        </select>

        {['daily', 'monthly'].includes(reportMode) ? (
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="input-field" />
        ) : (
          <>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
          </>
        )}
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Object.entries(summary).map(([k, v]) => (
          <div key={k} className="card-surface p-4">
            <p className="text-[11px] font-semibold uppercase text-slate-500">{k.replace(/_/g, ' ')}</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{String(v)}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Building report..." />
      ) : rows.length === 0 ? (
        <div className="card-surface p-12 text-center text-slate-500">
          <FileBarChart className="h-10 w-10 mx-auto text-slate-300 mb-2" />
          No report rows found for the selected range.
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="px-4 py-3 whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {columns.map((c) => (
                      <td key={c} className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {String(r[c] ?? '')}
                      </td>
                    ))}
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
