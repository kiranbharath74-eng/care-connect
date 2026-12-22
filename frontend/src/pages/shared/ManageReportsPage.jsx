import React, { useEffect, useState } from 'react';
import { Download, Eye, FileText, Pencil, Save, Trash2, UploadCloud, X } from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useLanguage } from '../../hooks/useLanguage';
import { apiRequest, uploadWithProgress } from '../../services/api';

const CATEGORIES = [
  'Blood Test',
  'X-ray',
  'MRI',
  'CT Scan',
  'Prescription',
  'Other Medical Reports',
];

export default function ManageReportsPage({ role = 'doctor' }) {
  const [reports, setReports] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Blood Test');
  const [notes, setNotes] = useState('');
  const [compressImage, setCompressImage] = useState(true);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const { t, tName, tCat } = useLanguage();

  const loadData = async () => {
    setLoading(true);
    try {
      const [repList, ptList] = await Promise.all([
        apiRequest('/reports'),
        role === 'admin'
          ? apiRequest('/admin/patients')
          : apiRequest('/doctor/patients').then((r) => r.items || []),
      ]);
      setReports(repList || []);
      setPatients(ptList || []);
      if (!selectedPatientId && ptList?.length > 0) {
        const firstId = ptList[0].id || ptList[0].patient_id;
        setSelectedPatientId(String(firstId));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [role]);

  const handleFilePick = (picked) => {
    if (!picked) return;
    setError('');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(picked.type)) {
      setError('Only PDF, JPG, and PNG files are allowed.');
      return;
    }
    setFile(picked);
    if (!title) {
      setTitle(picked.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedPatientId) {
      setError('Please select a patient first.');
      return;
    }
    if (!file) {
      setError('Please select or drop a PDF/image file first.');
      return;
    }
    setUploading(true);
    setProgress(0);
    setError('');
    try {
      const fd = new FormData();
      fd.append('patient_id', String(selectedPatientId));
      fd.append('title', title.trim());
      fd.append('category', category);
      fd.append('notes', notes.trim());
      fd.append('compress_image', String(compressImage));
      fd.append('file', file);
      await uploadWithProgress('/reports/upload', fd, setProgress);
      setFile(null);
      setTitle('');
      setNotes('');
      setProgress(0);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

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

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/reports/${id}`, { method: 'DELETE' });
      setReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('title', editing.title.trim());
      fd.append('category', editing.category);
      fd.append('notes', (editing.notes || '').trim());
      fd.append('compress_image', String(compressImage));
      if (editFile) {
        fd.append('file', editFile);
      }
      const updated = await apiRequest(`/reports/${editing.id}`, {
        method: 'PATCH',
        body: fd,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setEditing(null);
      setEditFile(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Upload Form (Doctor & Admin Only) */}
      <form onSubmit={handleUpload} className="glass-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            {t('manageReportsTitle')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('manageReportsSubtitle')}</p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFilePick(e.dataTransfer.files?.[0]);
          }}
          className={`border-2 border-dashed rounded-2xl p-7 text-center transition ${
            dragOver ? 'border-care-royal bg-sky-50' : 'border-cyan-200 bg-white/70'
          }`}
        >
          <UploadCloud className="w-10 h-10 text-care-royal mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            {file
              ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
              : 'Drag & drop PDF, JPG, or PNG document here'}
          </p>
          <label className="btn-secondary text-xs mt-3 cursor-pointer">
            Browse File
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('selectPatient')}
            </label>
            <select
              required
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="input-field"
            >
              {patients.length === 0 && <option value="">No authorized patients</option>}
              {patients.map((p) => {
                const pid = p.id || p.patient_id;
                return (
                  <option key={pid} value={pid}>
                    {tName(p.full_name)} ({p.patient_code})
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('categoryLabel')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{tCat(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('reportTitleLabel')}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Blood Test Report"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('notesLabel')}
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lab or report notes..."
              className="input-field"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={compressImage}
            onChange={(e) => setCompressImage(e.target.checked)}
            className="accent-care-teal"
          />
          Compress JPG/PNG images for low-bandwidth village viewing
        </label>

        {uploading && (
          <div className="space-y-1">
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-care-royal to-emerald-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">Uploading... {progress}%</p>
          </div>
        )}

        <div>
          <button type="submit" disabled={uploading || patients.length === 0} className="btn-primary">
            <UploadCloud className="w-4 h-4" />
            {uploading ? 'Uploading...' : t('uploadReport')}
          </button>
        </div>
      </form>

      {/* Reports Grid */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {t('navDoctorReports')}
        </h3>
        {loading ? (
          <LoadingSpinner label="Loading reports..." />
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-500">No medical reports found.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reports.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-xl bg-cyan-50 text-care-royal shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-slate-900 truncate">{r.title}</h4>
                    <p className="text-xs font-medium text-cyan-700 truncate">
                      {tName(r.patient_name)} ({r.patient_code})
                    </p>
                    <span className="inline-block text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-semibold mt-0.5">
                      {tCat(r.category)}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-500 space-y-0.5">
                  <p className="truncate">{r.file_name}</p>
                  <p>
                    {(r.file_size_bytes / 1024).toFixed(1)} KB &bull;{' '}
                    {new Date(r.uploaded_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1 flex-wrap">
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
                  <button
                    type="button"
                    onClick={() => {
                      setEditing({ ...r });
                      setEditFile(null);
                    }}
                    aria-label="Edit report"
                    title={t('edit')}
                    className="p-2 rounded-xl bg-sky-50 text-care-royal hover:bg-sky-100"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    aria-label="Delete report"
                    title={t('deleteLabel')}
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit PDF / Report Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="glass-card max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">{t('editPdfTitle')}</h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('reportTitleLabel')}</label>
              <input
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('categoryLabel')}</label>
              <select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{tCat(c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('notesLabel')}</label>
              <textarea
                rows={2}
                value={editing.notes || ''}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Replace PDF / Image File (Optional)
              </label>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png"
                onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                className="input-field text-xs"
              />
              <p className="text-[11px] text-slate-500 mt-1">Current: {editing.file_name}</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary text-xs">
                {t('cancel')}
              </button>
              <button type="submit" disabled={savingEdit} className="btn-primary text-xs">
                <Save className="w-3.5 h-3.5" />
                {savingEdit ? 'Saving...' : t('saveChanges')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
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
