import React, { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';
import { apiRequest } from '../../services/api';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest('/notifications')
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const markRead = async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          {items.filter((n) => !n.is_read).length} unread notifications
        </p>
        <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
          <CheckCheck className="w-4 h-4 text-emerald-600" />
          Mark All Read
        </button>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="glass-card p-10 text-center text-slate-500 text-sm">
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`glass-card p-4 flex items-start justify-between gap-4 border-l-4 ${
                n.is_read ? 'border-slate-300 opacity-80' : 'border-care-royal bg-sky-50/70'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-cyan-100 text-care-royal shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-slate-900">{n.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="btn-secondary text-xs py-1 px-2.5 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
