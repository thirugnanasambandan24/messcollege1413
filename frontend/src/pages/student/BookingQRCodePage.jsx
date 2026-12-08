import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ShieldCheck } from 'lucide-react';
import { bookingAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function BookingQRCodePage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await bookingAPI.get(bookingId);
        setBooking(data);
      } catch (err) {
        showToast(err.response?.data?.detail || 'Unable to load QR pass', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [bookingId, showToast]);

  const downloadQR = async () => {
    try {
      const res = await bookingAPI.downloadQr(booking.id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${booking.booking_reference}-qr.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Download failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Generating QR pass..." />;
  if (!booking) return null;

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <button onClick={() => navigate(-1)} className="btn-secondary px-3 py-1.5 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </button>

      <div className="card-surface overflow-hidden">
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Official Mess Meal Pass
            </p>
            <h1 className="mt-1 text-xl font-bold">{booking.meal_type}</h1>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        <div className="p-6 text-center space-y-5">
          <div className="inline-block rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
            {booking.qr_image_data_url ? (
              <img src={booking.qr_image_data_url} alt="Meal QR Code" className="h-56 w-56 mx-auto" />
            ) : (
              <p className="py-16 text-sm text-slate-400">QR unavailable</p>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 text-left text-sm grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">Booking ID</p>
              <p className="font-mono font-bold text-slate-900">{booking.booking_reference}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Booking Date</p>
              <p className="font-semibold text-slate-900">{booking.booking_date}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Student Name</p>
              <p className="font-semibold text-slate-900">{booking.student?.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Student ID</p>
              <p className="font-semibold text-slate-900">{booking.student?.student_id}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-slate-500">Menu &amp; Collection Timing</p>
              <p className="font-semibold text-slate-900">
                {booking.menu?.food_name} ({String(booking.menu?.collection_start_time).slice(0, 5)} –{' '}
                {String(booking.menu?.collection_end_time).slice(0, 5)})
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Opaque signed token — zero personal data embedded in QR
          </div>

          <button onClick={downloadQR} className="btn-primary w-full py-3">
            <Download className="h-4 w-4" />
            Download QR Pass (PNG)
          </button>
        </div>
      </div>
    </div>
  );
}
