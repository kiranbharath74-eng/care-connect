import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Info, Save } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';

export default function DoctorConsultationsPage() {
  const [appointments, setAppointments] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    appointment_id: '',
    consultation_date: new Date().toISOString().slice(0, 10),
    clinical_notes: '',
    follow_up_date: '',
    follow_up_instructions: '',
    status: 'completed',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [appts, cons] = await Promise.all([
        apiRequest('/appointments'),
        apiRequest('/doctor/consultations'),
      ]);
      const eligible = (appts || []).filter((a) =>
        ['accepted', 'rescheduled', 'completed', 'pending'].includes(a.status)
      );
      setAppointments(eligible);
      setConsultations(cons || []);
      if (!form.appointment_id && eligible.length > 0) {
        setForm((f) => ({ ...f, appointment_id: eligible[0].id }));
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiRequest('/doctor/consultations', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          appointment_id: Number(form.appointment_id),
          follow_up_date: form.follow_up_date || null,
        }),
      });
      setMsg('Consultation notes saved and appointment status updated in SQL.');
      setForm((f) => ({ ...f, clinical_notes: '', follow_up_instructions: '' }));
      load();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading consultations..." />;

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-care-royal shrink-0 mt-0.5" />
        <span>
          <strong>Academic Prototype Notice:</strong> Record clinician-authored consultation summaries and follow-up guidance here. This system does not generate automated diagnoses or automated prescriptions.
        </span>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}
      {err && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <form onSubmit={handleSave} className="glass-card p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-care-royal" /> Record Consultation Notes
        </h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Appointment *</label>
            <select
              required
              value={form.appointment_id}
              onChange={(e) => setForm({ ...form, appointment_id: e.target.value })}
              className="input-field"
            >
              {appointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.appointment_code} — {a.patient_name} ({a.appointment_date} {a.appointment_time}) [{a.status}]
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation Date *</label>
            <input
              type="date"
              required
              value={form.consultation_date}
              onChange={(e) => setForm({ ...form, consultation_date: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Consultation Notes *</label>
          <textarea
            required
            rows={3}
            value={form.clinical_notes}
            onChange={(e) => setForm({ ...form, clinical_notes: e.target.value })}
            placeholder="Summarize patient discussion, observations, and non-automated care guidance..."
            className="input-field"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Date (Optional)</label>
            <input
              type="date"
              value={form.follow_up_date}
              onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="input-field"
            >
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Instructions</label>
            <input
              value={form.follow_up_instructions}
              onChange={(e) => setForm({ ...form, follow_up_instructions: e.target.value })}
              placeholder="e.g. Return if fever persists"
              className="input-field"
            />
          </div>
        </div>

        <button type="submit" className="btn-primary text-xs">
          <Save className="w-4 h-4" /> Save Consultation Record
        </button>
      </form>

      <div className="glass-card p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900">Recorded Consultations</h3>
        {consultations.length === 0 ? (
          <p className="text-sm text-slate-500">No consultation records yet.</p>
        ) : (
          <div className="space-y-3">
            {consultations.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5 text-sm">
                <div className="flex justify-between flex-wrap gap-2">
                  <span className="font-bold text-slate-900">
                    {c.patient_name} ({c.patient_code}) &bull; <span className="font-mono text-care-royal">{c.appointment_code}</span>
                  </span>
                  <span className="text-xs text-slate-500">{c.consultation_date}</span>
                </div>
                <p className="text-slate-700 text-xs">{c.clinical_notes}</p>
                {c.follow_up_instructions && (
                  <p className="text-xs text-teal-700">
                    Follow-up: {c.follow_up_instructions} {c.follow_up_date ? `(${c.follow_up_date})` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
