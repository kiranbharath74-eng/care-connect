import React, { useEffect, useState } from 'react';
import { MessageSquareReply } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [status, setStatus] = useState('resolved');
  const [responseText, setResponseText] = useState('');

  const load = () => {
    setLoading(true);
    apiRequest('/admin/support')
      .then(setTickets)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    await apiRequest(`/admin/support/${editing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, admin_response: responseText }),
    });
    setEditing(null);
    load();
  };

  if (loading) return <LoadingSpinner label="Loading support requests..." />;

  return (
    <div className="space-y-4">
      {tickets.map((t) => (
        <div key={t.id} className="glass-card p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-slate-900">{t.subject}</h3>
              <p className="text-xs text-slate-500">
                From: {t.name} ({t.email}) {t.phone ? `• ${t.phone}` : ''}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                t.status === 'resolved'
                  ? 'bg-emerald-100 text-emerald-800'
                  : t.status === 'in_progress'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
              }`}
            >
              {t.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-sm text-slate-700">{t.message}</p>
          {t.admin_response && (
            <p className="text-xs bg-sky-50 text-sky-900 p-3 rounded-xl border border-sky-100">
              <strong>Admin Response:</strong> {t.admin_response}
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setEditing(t);
                setStatus(t.status);
                setResponseText(t.admin_response || '');
              }}
              className="btn-secondary text-xs py-1.5"
            >
              <MessageSquareReply className="w-3.5 h-3.5" /> Respond / Update Status
            </button>
          </div>
        </div>
      ))}

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="glass-card max-w-md w-full p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-900">Respond to Ticket #{editing.id}</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Response</label>
              <textarea
                rows={3}
                required
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary text-xs">
                Save Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
