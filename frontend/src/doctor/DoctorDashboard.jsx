import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileUp,
  MessageSquare,
  Users,
  Video,
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function DoctorDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const { t, tName, tSpec, tClinic, tStatus } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/doctor/dashboard')
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading Doctor Dashboard..." />;
  if (err) return <div className="glass-card p-6 text-rose-700 text-sm">{err}</div>;

  const { doctor, stats, pending_list, recent_activity } = data;
  const cards = [
    { to: '/doctor/patients', label: t('totalPatients'), val: stats.total_patients, icon: Users, grad: 'from-blue-600 to-cyan-500' },
    { to: '/doctor/appointments', label: t('todaysAppointments'), val: stats.todays_appointments, icon: Clock, grad: 'from-cyan-600 to-teal-500' },
    { to: '/doctor/appointments', label: t('upcomingConfirmed'), val: stats.upcoming_appointments, icon: CalendarCheck, grad: 'from-indigo-600 to-sky-500' },
    { to: '/doctor/appointments', label: t('pendingRequests'), val: stats.pending_requests, icon: CalendarClock, grad: 'from-amber-500 to-orange-500' },
    { to: '/doctor/consultations', label: t('completedConsultations'), val: stats.completed_consultations, icon: CheckCircle2, grad: 'from-emerald-600 to-teal-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-panel-dark rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar
            avatarUrl={doctor.avatar_url}
            name={doctor.full_name}
            className="w-16 h-16 rounded-2xl ring-2 ring-cyan-300"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-cyan-200 uppercase tracking-wider">
                {tSpec(doctor.specialization)}
              </span>
              {doctor.is_verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[11px] font-semibold">
                  <BadgeCheck className="w-3.5 h-3.5" /> {t('verifiedBadge')}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">{tName(doctor.full_name)}</h2>
            <p className="text-xs text-cyan-100/80">{tClinic(doctor.hospital_clinic)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/doctor/appointments" className="btn-teal text-xs">
            {t('navAppointments')} ({stats.pending_requests})
          </Link>
          <Link to="/doctor/reports" className="btn-secondary text-xs">
            <FileUp className="w-3.5 h-3.5 text-care-royal" />
            {t('uploadReport')}
          </Link>
          <Link to="/doctor/messages" className="btn-secondary text-xs">
            <MessageSquare className="w-3.5 h-3.5 text-care-teal" />
            {t('navMessages')}
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} to={c.to} className="block">
              <motion.div
                whileHover={{ y: -4 }}
                className="glass-card p-4 card-3d flex items-center justify-between cursor-pointer hover:border-cyan-300 transition"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">{c.label}</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">{c.val}</p>
                </div>
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.grad} text-white flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
              </motion.div>
            </Link>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-slate-900">Pending Appointment Requests</h3>
            <Link to="/doctor/appointments" className="text-xs font-semibold text-care-royal hover:underline">
              Review All
            </Link>
          </div>
          {pending_list.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No pending requests.</p>
          ) : (
            pending_list.map((a) => (
              <div
                key={a.id}
                onClick={() => navigate('/doctor/appointments')}
                className="p-3 rounded-xl bg-white border border-slate-200/80 hover:border-cyan-300 transition text-xs flex justify-between gap-3 cursor-pointer"
              >
                <div>
                  <p className="font-bold text-slate-900">{tName(a.patient_name)} ({a.patient_code})</p>
                  <p className="text-slate-600 mt-0.5">{a.reason}</p>
                  {a.consultation_type === 'online' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/doctor/video/${a.appointment_code}`);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-care-teal hover:underline"
                    >
                      <Video className="w-3.5 h-3.5" /> {t('startVideoCall')}
                    </button>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold text-care-royal">{a.appointment_date}</p>
                  <p className="text-slate-500">{a.appointment_time}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-slate-900">Recent Patient Activity</h3>
            <Link to="/doctor/consultations" className="text-xs font-semibold text-care-royal hover:underline">
              {t('navConsultations')}
            </Link>
          </div>
          {recent_activity.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No recent activity.</p>
          ) : (
            recent_activity.map((a) => (
              <Link
                key={a.id}
                to="/doctor/appointments"
                className="p-3 rounded-xl bg-white border border-slate-200/80 hover:border-cyan-300 transition text-xs flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {tName(a.patient_name)} &bull; <span className="font-mono text-care-royal">{a.appointment_code}</span>
                  </p>
                  <p className="text-slate-500">{a.appointment_date} at {a.appointment_time}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-care-royal font-semibold capitalize">
                  {tStatus(a.status)}
                </span>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
