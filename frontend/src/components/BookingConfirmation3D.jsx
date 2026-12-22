import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarCheck2, CheckCircle2, Sparkles, Video } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import CareConnectLogo3D from './CareConnectLogo3D';

export default function BookingConfirmation3D({ appointment, lowDataMode, onClose, onViewAppointments }) {
  const { t, tName, tClinic, tStatus } = useLanguage();
  const navigate = useNavigate();
  if (!appointment) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, rotateX: -12 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      className="glass-card p-6 md:p-8 text-center max-w-lg mx-auto border-2 border-emerald-200/80 shadow-card3d"
    >
      <div className="flex justify-center mb-2">
        <CareConnectLogo3D size={110} lowDataMode={lowDataMode} />
      </div>

      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.15, type: 'spring' }}
        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-xs border border-emerald-200 mb-3"
      >
        <CheckCircle2 className="w-4 h-4" />
        Appointment Saved to SQL Database
        <Sparkles className="w-3.5 h-3.5" />
      </motion.div>

      <h3 className="font-display text-2xl font-bold text-slate-900">Booking Confirmed!</h3>
      <p className="text-sm text-slate-600 mt-1">
        Your appointment request has been sent to <span className="font-semibold">{tName(appointment.doctor_name)}</span>.
      </p>

      <div className="mt-5 rounded-2xl bg-gradient-to-br from-sky-50 to-teal-50 border border-cyan-200/70 p-4 text-left space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-500">Appointment ID</span>
          <span className="font-mono font-bold text-care-royal">{appointment.appointment_code}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Doctor</span>
          <span className="font-semibold text-slate-800">{tName(appointment.doctor_name)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">{t('bookedSlotTimeLabel')}</span>
          <span className="font-semibold text-slate-800">
            {appointment.appointment_date} at {appointment.appointment_time}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Consultation Type</span>
          <span className="capitalize font-medium text-teal-700">
            {appointment.consultation_type === 'online' ? t('videoConsultation') : t('inPersonVisit')}
          </span>
        </div>
        {appointment.consultation_type === 'in_person' && appointment.clinic_address && (
          <div className="rounded-xl bg-white/80 border border-cyan-200 p-2.5 text-xs space-y-0.5">
            <p className="text-[11px] font-semibold text-slate-500">{t('visitLocationLabel')}</p>
            <p className="font-bold text-slate-900">{tClinic(appointment.clinic_name || appointment.doctor_hospital)}</p>
            <p className="text-slate-600">
              {appointment.clinic_address}
              {appointment.clinic_city ? `, ${appointment.clinic_city}` : ''}
              {appointment.clinic_state ? `, ${appointment.clinic_state}` : ''}
              {appointment.clinic_pincode ? ` - ${appointment.clinic_pincode}` : ''}
            </p>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-500">Payment</span>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            appointment.payment_status === 'paid'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}>
            {appointment.payment_status === 'paid'
              ? `${t('paidBadge')} (${appointment.transaction_id})`
              : t('paymentPendingBadge')}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Status</span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 capitalize">
            {tStatus(appointment.status)}
          </span>
        </div>
      </div>

      {appointment.consultation_type === 'online' && (
        <p className="mt-3 text-xs text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-xl px-3 py-2">
          <strong>Video Call Schedule:</strong> {t('joinAtScheduledTime')} ({appointment.appointment_date} at {appointment.appointment_time}).
        </p>
      )}

      <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center flex-wrap">
        {appointment.consultation_type === 'online' && (
          <button
            type="button"
            onClick={() => navigate(`/patient/video/${appointment.appointment_code}`)}
            className="btn-teal"
          >
            <Video className="w-4 h-4" />
            {t('joinVideoCall')}
          </button>
        )}
        <button type="button" onClick={onViewAppointments} className="btn-primary">
          <CalendarCheck2 className="w-4 h-4" />
          View My Appointments
        </button>
        <button type="button" onClick={onClose} className="btn-secondary">
          Book Another Slot
        </button>
      </div>
    </motion.div>
  );
}
