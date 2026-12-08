import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Clock, QrCode, Utensils } from 'lucide-react';
import StatusBadge from './StatusBadge';

const MEAL_FALLBACK_IMG = {
  BREAKFAST: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=800&auto=format&fit=crop',
  LUNCH: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800&auto=format&fit=crop',
  SNACKS: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop',
  DINNER: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop',
};

export default function MealCard({ menu, onBook }) {
  const alreadyBooked = Boolean(menu.my_booking_id);
  const itemsList = menu.items || [];

  return (
    <div className="card-surface overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-44 bg-slate-200">
        <img
          src={menu.image_url || MEAL_FALLBACK_IMG[menu.meal_type]}
          alt={menu.food_name}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur">
            {menu.meal_type}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          {alreadyBooked ? (
            <StatusBadge status={menu.my_booking_status} />
          ) : menu.booking_open ? (
            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              Open
            </span>
          ) : (
            <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-semibold text-white">
              Closed
            </span>
          )}
        </div>
        <div className="absolute bottom-3 left-3 right-3 text-white">
          <h3 className="text-base font-bold leading-snug line-clamp-1">{menu.food_name}</h3>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          {menu.description && <p className="text-xs text-slate-600 line-clamp-2">{menu.description}</p>}

          {itemsList.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {itemsList.map((it) => (
                <span
                  key={it.id || it.item_name}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  <Utensils className="h-3 w-3 text-emerald-700" />
                  {it.item_name}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Book by {String(menu.booking_deadline).slice(0, 5)}</span>
            </div>
            <div className="text-right font-medium text-slate-700">
              {menu.available_quantity !== null && menu.available_quantity !== undefined
                ? `${menu.available_quantity} left`
                : 'Unlimited'}
            </div>
          </div>
        </div>

        <div>
          {alreadyBooked ? (
            <Link
              to={`/student/bookings/${menu.my_booking_id}/qr`}
              className="btn-navy w-full py-2.5"
            >
              <QrCode className="h-4 w-4" />
              View QR Pass ({menu.my_booking_reference})
            </Link>
          ) : menu.booking_open ? (
            onBook ? (
              <button onClick={() => onBook(menu)} className="btn-primary w-full py-2.5">
                <CalendarCheck className="h-4 w-4" />
                Book Meal
              </button>
            ) : (
              <Link to={`/student/book/${menu.id}`} className="btn-primary w-full py-2.5">
                <CalendarCheck className="h-4 w-4" />
                Book Meal
              </Link>
            )
          ) : (
            <button disabled className="btn-secondary w-full py-2.5 opacity-60 cursor-not-allowed">
              Booking Closed / Unavailable
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
