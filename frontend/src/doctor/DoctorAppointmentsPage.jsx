import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Check, CheckCircle2, MapPin, Video, X } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function DoctorAppointmentsPage() {
  const { t, tName, tClinic, tStatus } = useLanguage();
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [notes, setNotes] = useState('');

  const load = () => {
    setLoading(true);
    const qs = filter === 'all' ? '' : `?status=${filter}`;
    apiRequest(`/appointments${qs}`)
      .then(setAppointments)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [filter]);

  const updateStatus = async (id, status, extra = {}) => {
    setError('');
    try {
      await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...extra }),
      });
      setRescheduleTarget(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'accepted', 'rescheduled', 'completed', 'rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize transition ${
              filter === st
                ? 'bg-care-royal text-white shadow'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-cyan-300'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading appointments..." />
      ) : appointments.length === 0 ? (
        <div className="glass-card p-10 text-center text-slate-500 text-sm">No appointments in this category.</div>
      ) : (
        <div className="space-y-3">
          {appointments.map((a) => (
            <div key={a.id} className="glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-care-royal">{a.appointment_code}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-50 text-cyan-800 capitalize">
                    {tStatus(a.status)}
                  </span>
                  <span className="text-xs text-slate-500 capitalize">
                    {a.consultation_type.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="font-display font-bold text-slate-900">
                  {tName(a.patient_name)} <span className="text-xs font-normal text-slate-500">({a.patient_code})</span>
                </h3>
                <p className="text-xs text-slate-600">{a.reason}</p>
                {a.consultation_type === 'in_person' && a.clinic_address && (
                  <p className="text-xs text-teal-800 bg-teal-50/80 border border-teal-200 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      <strong>{tClinic(a.clinic_name || a.doctor_hospital)}:</strong> {a.clinic_address}
                      {a.clinic_city ? `, ${a.clinic_city}` : ''}
                      {a.clinic_state ? `, ${a.clinic_state}` : ''}
                      {a.clinic_pincode ? ` - ${a.clinic_pincode}` : ''}
                    </span>
                  </p>
                )}
                <p className="text-xs font-semibold text-slate-800">
                  Scheduled: {a.appointment_date} at {a.appointment_time}
                  {' • '}
                  <span className={a.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'}>
                    {a.payment_status === 'paid'
                      ? `Paid (INR ${a.consultation_fee} • ${a.transaction_id || 'UPI'})`
                      : `Payment Pending (INR ${a.consultation_fee})`}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {a.consultation_type === 'online' && ['pending', 'accepted', 'rescheduled'].includes(a.status) && (
                  <Link
                    to={`/doctor/video/${a.appointment_code}`}
                    className="btn-teal text-xs py-2 px-3"
                  >
                    <Video className="w-3.5 h-3.5" /> {t('startVideoCall')}
                  </Link>
                )}
                {a.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, 'accepted')}
                      className="btn-teal text-xs py-2 px-3"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, 'rejected')}
                      className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}
                {['pending', 'accepted', 'rescheduled'].includes(a.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(a);
                        setNewDate(a.appointment_date);
                        setNewTime(a.appointment_time);
                        setNotes(a.doctor_notes || '');
                      }}
                      className="btn-secondary text-xs py-2 px-3"
                    >
                      <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(a.id, 'completed')}
                      className="btn-primary text-xs py-2 px-3"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-900">
              Reschedule {rescheduleTarget.appointment_code}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Date</label>
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Time (HH:MM)</label>
                <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Note to Patient</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  updateStatus(rescheduleTarget.id, 'rescheduled', {
                    appointment_date: newDate,
                    appointment_time: newTime,
                    doctor_notes: notes,
                  })
                }
                className="btn-primary text-xs"
              >
                Save New Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
