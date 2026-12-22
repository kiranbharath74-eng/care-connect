import React, { useEffect, useState } from 'react';
import { Download, Eye, FileText, X } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

/**
 * Patient view-only Medical Reports page (Preview & Download only).
 * Uploading, editing, and deleting reports is restricted to Doctor & Admin portals.
 */
export default function UploadReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const { t, tCat } = useLanguage();

  useEffect(() => {
    setLoading(true);
    apiRequest('/reports')
      .then(setReports)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (report, inline = false) => {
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
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <h2 className="font-display text-xl font-bold text-slate-900">
          {t('patientReportsTitle')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">{t('patientReportsSubtitle')}</p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="glass-card p-6 space-y-4">
        {loading ? (
          <LoadingSpinner label="Loading reports..." />
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-500">No medical reports available yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reports.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-cyan-50 text-care-royal shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-slate-900 truncate">{r.title}</h4>
                    <span className="inline-block text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-semibold mt-0.5">
                      {tCat(r.category)}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-500 space-y-0.5">
                  <p className="truncate">{r.file_name}</p>
                  <p>
                    {(r.file_size_bytes / 1024).toFixed(1)} KB
                    {r.is_compressed ? ' • Compressed' : ''}
                  </p>
                  <p>{new Date(r.uploaded_at).toLocaleDateString()}</p>
                  {r.notes && <p className="text-slate-600 italic">{r.notes}</p>}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDownload(r, true)}
                    className="btn-secondary flex-1 text-xs py-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> {t('preview')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(r, false)}
                    className="btn-primary flex-1 text-xs py-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> {t('download')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {preview.report.mime_type === 'application/pdf' ? (
              <iframe title="Report PDF Preview" src={preview.url} className="w-full h-[70vh] rounded-xl border" />
            ) : (
              <img src={preview.url} alt={preview.report.title} className="max-h-[70vh] mx-auto rounded-xl object-contain" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
