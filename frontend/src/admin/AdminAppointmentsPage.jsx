import React, { useEffect, useState } from 'react';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function AdminAppointmentsPage() {
  const { t, tName, tSpec, tClinic, tStatus } = useLanguage();
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [status, setStatus] = useState('all');
  const [doctorId, setDoctorId] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    apiRequest('/admin/doctors').then(setDoctors).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    if (doctorId) params.set('doctor_id', doctorId);
    if (dateFilter) params.set('date', dateFilter);
    apiRequest(`/admin/appointments?${params.toString()}`)
      .then(setAppointments)
      .finally(() => setLoading(false));
  }, [status, doctorId, dateFilter]);

  return (
    <div className="space-y-5">
      <div className="glass-card p-4 grid sm:grid-cols-4 gap-3">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="input-field">
          <option value="">All Doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>{tName(d.full_name)}</option>
          ))}
        </select>

        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="input-field" />

        <button
          type="button"
          onClick={() => {
            setStatus('all');
            setDoctorId('');
            setDateFilter('');
          }}
          className="btn-secondary text-xs"
        >
          Reset Filters
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading all appointments..." />
      ) : (
        <div className="glass-card overflow-x-auto p-4">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs">
                <th className="py-2.5 pr-4">Code</th>
                <th className="py-2.5 pr-4">Patient</th>
                <th className="py-2.5 pr-4">Doctor</th>
                <th className="py-2.5 pr-4">Date & Time</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 pr-4 font-mono text-xs text-care-royal font-semibold">{a.appointment_code}</td>
                  <td className="py-3 pr-4">{tName(a.patient_name)}</td>
                  <td className="py-3 pr-4">{tName(a.doctor_name)}</td>
                  <td className="py-3 pr-4 text-xs">{a.appointment_date} {a.appointment_time}</td>
                  <td className="py-3 pr-4">
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 text-xs font-semibold capitalize">
                      {tStatus(a.status)}
                    </span>
                    <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      a.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {a.payment_status === 'paid' ? 'Paid' : 'Pending'}
                    </span>
                  </td>
                  <td className="py-3">
                    <button type="button" onClick={() => setSelected(a)} className="text-xs font-semibold text-care-royal hover:underline">
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-2 text-xs">
            <h3 className="font-display font-bold text-lg text-slate-900">{selected.appointment_code}</h3>
            <p><strong>Patient:</strong> {tName(selected.patient_name)} ({selected.patient_code})</p>
            <p><strong>Doctor:</strong> {tName(selected.doctor_name)} ({tSpec(selected.doctor_specialization)})</p>
            <p><strong>Schedule:</strong> {selected.appointment_date} at {selected.appointment_time}</p>
            <p><strong>Type:</strong> {selected.consultation_type}</p>
            {selected.consultation_type === 'in_person' && selected.clinic_address && (
              <p>
                <strong>{t('visitLocationLabel')}:</strong>{' '}
                {tClinic(selected.clinic_name || selected.doctor_hospital)} — {selected.clinic_address}
                {selected.clinic_city ? `, ${selected.clinic_city}` : ''}
                {selected.clinic_state ? `, ${selected.clinic_state}` : ''}
                {selected.clinic_pincode ? ` - ${selected.clinic_pincode}` : ''}
              </p>
            )}
            <p><strong>Reason:</strong> {selected.reason}</p>
            {selected.doctor_notes && <p><strong>Doctor Notes:</strong> {selected.doctor_notes}</p>}
            <div className="pt-3 flex justify-end">
              <button type="button" onClick={() => setSelected(null)} className="btn-primary text-xs">
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
