import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/audit-logs?limit=100')
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading security & medical record audit logs..." />;

  return (
    <div className="space-y-4">
      <div className="glass-card p-4 flex items-center gap-3">
        <ShieldCheck className="w-6 h-6 text-care-teal shrink-0" />
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">
            Medical Records & Security Access Audit
          </h2>
          <p className="text-xs text-slate-500">
            Immutable SQL audit trail of report previews, downloads, uploads, verifications, and logins
          </p>
        </div>
      </div>

      <div className="glass-card overflow-x-auto p-4">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2.5 pr-4">Timestamp</th>
              <th className="py-2.5 pr-4">Actor</th>
              <th className="py-2.5 pr-4">Action</th>
              <th className="py-2.5 pr-4">Resource</th>
              <th className="py-2.5 pr-4">Details</th>
              <th className="py-2.5">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="py-2.5 pr-4 font-semibold text-slate-900">
                  {l.actor_name} {l.actor_role ? `(${l.actor_role})` : ''}
                </td>
                <td className="py-2.5 pr-4 font-mono text-care-royal">{l.action}</td>
                <td className="py-2.5 pr-4">{l.resource_type} {l.resource_id ? `#${l.resource_id}` : ''}</td>
                <td className="py-2.5 pr-4 text-slate-600">{l.details || '-'}</td>
                <td className="py-2.5 font-mono text-slate-400">{l.ip_address || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
