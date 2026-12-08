import React, { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { notificationAPI } from '../services/api';
import { EmptyState, LoadingSpinner } from '../components/Feedback';
import { useToast } from '../context/ToastContext';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await notificationAPI.list();
      setItems(data.items || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      showToast('Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await notificationAPI.markRead(id);
    load();
  };

  const markAllRead = async () => {
    await notificationAPI.markAllRead();
    showToast('All notifications marked as read');
    load();
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">
            Booking confirmations, menu updates, deadlines, and collection alerts ({unreadCount} unread).
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary">
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You will see meal booking confirmations, menu updates, and reminders here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-surface p-4 flex items-start justify-between gap-4 ${
                !n.is_read ? 'border-l-4 border-l-emerald-600 bg-emerald-50/30' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 rounded-xl p-2 ${
                    !n.is_read ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{n.title}</h3>
                    {!n.is_read && (
                      <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {new Date(n.created_at).toLocaleString()} • {n.type}
                  </p>
                </div>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  className="btn-secondary px-3 py-1.5 text-xs shrink-0"
                >
                  <Check className="h-3.5 w-3.5" />
                  Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
