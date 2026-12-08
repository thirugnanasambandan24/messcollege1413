import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Download, QrCode } from 'lucide-react';
import { bookingAPI } from '../../services/api';
import { LoadingSpinner } from '../../components/Feedback';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [booking, setBooking] = useState(location.state?.booking || null);
  const [loading, setLoading] = useState(!location.state?.booking);

  useEffect(() => {
    if (booking) return;
    const load = async () => {
      try {
        const { data } = await bookingAPI.get(bookingId);
        setBooking(data);
      } catch {
        showToast('Could not load booking confirmation', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [booking, bookingId, showToast]);

  const handleDownloadQr = async () => {
    try {
      const res = await bookingAPI.downloadQr(booking.id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${booking.booking_reference}-qr.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Failed to download QR image', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading confirmation..." />;
  if (!booking) return null;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="card-surface p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Meal Booking Confirmed!</h1>
        <p className="mt-1 text-sm text-slate-500">
          Present this QR pass at the hostel mess counter during the collection window.
        </p>

        <div className="mt-6 flex justify-center">
          {booking.qr_image_data_url && (
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
              <img src={booking.qr_image_data_url} alt="Booking QR Code" className="h-52 w-52" />
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-left text-sm">
          <div>
            <p className="text-xs text-slate-500">Booking ID</p>
            <p className="font-mono font-bold text-slate-900">{booking.booking_reference}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Status</p>
            <div className="mt-0.5">
              <StatusBadge status={booking.status} />
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500">Meal &amp; Date</p>
            <p className="font-semibold text-slate-900">
              {booking.meal_type} • {booking.booking_date}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Food Item</p>
            <p className="font-semibold text-slate-900">{booking.menu?.food_name}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={handleDownloadQr} className="btn-primary">
            <Download className="h-4 w-4" />
            Download QR Code
          </button>
          <Link to={`/student/bookings/${booking.id}/qr`} className="btn-navy">
            <QrCode className="h-4 w-4" />
            Open Full QR Pass
          </Link>
          <Link to="/student/bookings" className="btn-secondary">
            My Bookings
          </Link>
        </div>
      </div>
    </div>
  );
}
