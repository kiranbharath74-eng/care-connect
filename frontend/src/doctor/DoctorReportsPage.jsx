import React, { useEffect, useState } from 'react';
import { Download, Eye, FileText, X } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';

export default function DoctorReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    apiRequest('/reports')
      .then(setReports)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const accessFile = async (report, inline) => {
    try {
      const res = await apiRequest(`/reports/${report.id}/download?inline=${inline}`, {
        rawResponse: true,
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (inline) {
        setPreview({ url, report });
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = report.file_name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      setErr(e.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading authorized patient reports..." />;

  return (
    <div className="space-y-5">
      <div className="glass-card p-4">
        <h2 className="font-display font-bold text-lg text-slate-900">
          Authorized Patient Medical Reports
        </h2>
        <p className="text-xs text-slate-500">
          Access is restricted to patients with whom you have an appointment relationship. Every access is recorded in the audit trail.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{err}</div>}

      {reports.length === 0 ? (
        <div className="glass-card p-10 text-center text-slate-500 text-sm">
          No patient reports available for your assigned patients yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((r) => (
            <div key={r.id} className="glass-card p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <FileText className="w-5 h-5 text-care-royal shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm text-slate-900 truncate">{r.title}</h3>
                  <p className="text-xs font-medium text-cyan-700">
                    {r.patient_name} ({r.patient_code})
                  </p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-semibold">
                    {r.category}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Uploaded {new Date(r.uploaded_at).toLocaleDateString()} &bull; {(r.file_size_bytes / 1024).toFixed(1)} KB
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => accessFile(r, true)} className="btn-secondary flex-1 text-xs py-1.5">
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
                <button type="button" onClick={() => accessFile(r, false)} className="btn-primary flex-1 text-xs py-1.5">
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-3xl w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-slate-900">{preview.report.title}</h3>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(preview.url);
                  setPreview(null);
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {preview.report.mime_type === 'application/pdf' ? (
              <iframe title="Preview" src={preview.url} className="w-full h-[70vh] rounded-xl border" />
            ) : (
              <img src={preview.url} alt={preview.report.title} className="max-h-[70vh] mx-auto rounded-xl object-contain" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
