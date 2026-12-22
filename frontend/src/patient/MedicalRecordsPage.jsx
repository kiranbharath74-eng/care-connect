import React, { useEffect, useState } from 'react';
import { Calendar, FileText, Printer, Stethoscope } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function MedicalRecordsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const { t, tName, tSpec, tStatus, tCat } = useLanguage();

  useEffect(() => {
    apiRequest('/patient/records')
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading medical history timeline..." />;
  if (err) return <div className="glass-card p-6 text-rose-700 text-sm">{err}</div>;

  const { patient, consultations, appointments, reports } = data;

  return (
    <div className="space-y-6">
      {/* Patient Summary */}
      <div className="glass-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-care-royal">{patient.patient_code} &bull; {t('userIdLabel')} #{patient.user_id}</span>
          <h2 className="font-display text-2xl font-bold text-slate-900">{tName(patient.full_name)}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {patient.gender} &bull; Blood Group: {patient.blood_group || 'N/A'} &bull; Village: {patient.village}, {patient.city}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-4 py-2 rounded-xl bg-sky-50 text-care-navy font-semibold">
            {appointments.length} Appointments
          </div>
          <div className="px-4 py-2 rounded-xl bg-emerald-50 text-emerald-800 font-semibold">
            {consultations.length} Consultations
          </div>
          <div className="px-4 py-2 rounded-xl bg-teal-50 text-teal-800 font-semibold">
            {reports.length} Reports
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary text-xs py-2 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('printPdf')}
          </button>
        </div>
      </div>

      {/* Consultation History Timeline */}
      <div className="glass-card p-6 space-y-5">
        <h3 className="font-display text-lg font-bold text-slate-900">
          Consultation & Appointment Timeline
        </h3>
        {consultations.length === 0 && appointments.length === 0 ? (
          <p className="text-sm text-slate-500">No medical history entries recorded yet.</p>
        ) : (
          <div className="relative pl-6 border-l-2 border-cyan-200 space-y-6">
            {consultations.map((c) => (
              <div key={`c-${c.id}`} className="relative">
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100 absolute -left-[31px] top-1.5" />
                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <Stethoscope className="w-4 h-4" /> Consultation Completed ({c.appointment_code})
                    </span>
                    <span className="text-xs text-slate-500">{c.consultation_date}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {tName(c.doctor_name)} <span className="text-cyan-700 font-medium">({tSpec(c.doctor_specialization)})</span>
                  </p>
                  <p className="text-sm text-slate-700">{c.clinical_notes}</p>
                  {c.follow_up_instructions && (
                    <p className="text-xs bg-sky-50 text-sky-900 p-2.5 rounded-xl border border-sky-100">
                      <span className="font-semibold">Follow-up:</span> {c.follow_up_instructions}{' '}
                      {c.follow_up_date ? `(Target: ${c.follow_up_date})` : ''}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {appointments
              .filter((a) => !consultations.some((c) => c.appointment_id === a.id))
              .map((a) => (
                <div key={`a-${a.id}`} className="relative">
                  <span className="w-3.5 h-3.5 rounded-full bg-cyan-500 ring-4 ring-cyan-100 absolute -left-[31px] top-1.5" />
                  <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-care-royal">
                        <Calendar className="w-4 h-4" /> Appointment ({a.appointment_code}) — {tStatus(a.status)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {a.appointment_date} at {a.appointment_time}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {tName(a.doctor_name)} ({tSpec(a.doctor_specialization)})
                    </p>
                    <p className="text-xs text-slate-600">{a.reason}</p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Uploaded Documents Summary */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900">Medical Documents</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {reports.map((r) => (
            <div key={r.id} className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-center gap-3 text-xs">
              <FileText className="w-5 h-5 text-care-teal shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{r.title}</p>
                <p className="text-slate-500">
                  {tCat(r.category)} &bull; {new Date(r.uploaded_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
