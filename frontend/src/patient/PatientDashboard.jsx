import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  FileText,
  MessageSquare,
  Search,
  Stethoscope,
  User,
  Video,
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

function StatCard({ label, value, icon: Icon, gradient, to }) {
  return (
    <Link to={to} className="block focus:outline-none">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -4 }}
        className="glass-card p-5 card-3d flex items-center justify-between cursor-pointer hover:border-cyan-300 transition"
      >
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} text-white flex items-center justify-center shadow-md`}>
          <Icon className="w-6 h-6" />
        </div>
      </motion.div>
    </Link>
  );
}

export default function PatientDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { t, tName, tSpec, tStatus, tCat } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/patient/dashboard')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading Patient Dashboard..." />;
  if (error) return <div className="glass-card p-6 text-rose-700 text-sm">{error}</div>;

  const { patient, stats, upcoming_list, recent_reports, recent_messages } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="glass-panel-dark rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <UserAvatar
            avatarUrl={patient.avatar_url}
            name={patient.full_name}
            className="w-16 h-16 rounded-2xl ring-2 ring-cyan-300 shadow-lg"
          />
          <div>
            <span className="text-xs font-semibold text-cyan-200 uppercase tracking-wider">
              {t('userIdLabel')} #{patient.user_id} &bull; {patient.patient_code} &bull; {patient.village}, {patient.state}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
              {t('welcome')}, {tName(patient.full_name)}
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/patient/appointments" className="btn-teal text-xs">
            <CalendarCheck className="w-4 h-4" />
            {t('bookAppointment')}
          </Link>
          <Link to="/patient/reports" className="btn-secondary text-xs">
            <FileText className="w-4 h-4 text-care-royal" />
            {t('viewReports')}
          </Link>
        </div>
      </div>

      {/* Clickable SQL Stats */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard to="/patient/appointments" label={t('totalAppointments')} value={stats.total_appointments} icon={Stethoscope} gradient="from-blue-600 to-cyan-500" />
        <StatCard to="/patient/appointments" label={t('upcomingConfirmed')} value={stats.upcoming_appointments} icon={CalendarCheck} gradient="from-cyan-600 to-teal-500" />
        <StatCard to="/patient/records" label={t('completedVisits')} value={stats.completed_consultations} icon={CheckCircle2} gradient="from-emerald-600 to-teal-500" />
        <StatCard to="/patient/appointments" label={t('pendingRequests')} value={stats.pending_appointments} icon={CalendarClock} gradient="from-indigo-600 to-sky-500" />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Link to="/patient/doctors" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <Search className="w-4 h-4 text-care-royal shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navDoctors')}</span>
        </Link>
        <Link to="/patient/appointments" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <CalendarCheck className="w-4 h-4 text-care-teal shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navAppointments')}</span>
        </Link>
        <Link to="/patient/messages" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <MessageSquare className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navMessages')}</span>
        </Link>
        <Link to="/patient/reports" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <FileText className="w-4 h-4 text-sky-600 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navMedicalReports')}</span>
        </Link>
        <Link to="/patient/records" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navMedicalRecords')}</span>
        </Link>
        <Link to="/patient/profile" className="glass-card p-3.5 hover:border-cyan-300 transition flex items-center gap-2.5">
          <User className="w-4 h-4 text-slate-700 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">{t('navMyProfile')}</span>
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming Appointments */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-slate-900">Upcoming & Pending</h3>
            <Link to="/patient/appointments" className="text-xs font-semibold text-care-royal hover:underline">
              View All
            </Link>
          </div>
          {upcoming_list.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No upcoming appointments scheduled.</p>
          ) : (
            <div className="space-y-3">
              {upcoming_list.map((a) => (
                <div
                  key={a.id}
                  onClick={() => navigate('/patient/appointments')}
                  className="p-3 rounded-xl bg-white/80 border border-slate-200/80 hover:border-cyan-300 transition text-xs cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{tName(a.doctor_name)}</span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-care-royal font-semibold capitalize">
                      {tStatus(a.status)}
                    </span>
                  </div>
                  <p className="text-slate-500 mt-0.5">{tSpec(a.doctor_specialization)}</p>
                  <p className="text-slate-700 font-medium mt-1">
                    {a.appointment_date} at {a.appointment_time} ({a.appointment_code})
                  </p>
                  {a.consultation_type === 'online' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/patient/video/${a.appointment_code}`);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-care-teal hover:underline"
                    >
                      <Video className="w-3.5 h-3.5" /> {t('joinVideoCall')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Messages */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-slate-900">Recent Messages</h3>
            <Link to="/patient/messages" className="text-xs font-semibold text-care-royal hover:underline">
              Open Chat
            </Link>
          </div>
          {recent_messages.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No recent conversations.</p>
          ) : (
            <div className="space-y-3">
              {recent_messages.map((m) => (
                <Link
                  key={m.conversation_id}
                  to="/patient/messages"
                  className="block p-3 rounded-xl bg-white/80 border border-slate-200/80 hover:border-cyan-300 transition text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{tName(m.doctor_name)}</span>
                    {m.unread_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-care-royal text-white text-[10px] font-bold">
                        {m.unread_count} new
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 truncate mt-1">{m.last_message}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Medical Reports */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-slate-900">Recent Medical Reports</h3>
            <Link to="/patient/reports" className="text-xs font-semibold text-care-royal hover:underline">
              View All
            </Link>
          </div>
          {recent_reports.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No medical reports available yet.</p>
          ) : (
            <div className="space-y-3">
              {recent_reports.map((r) => (
                <Link
                  key={r.id}
                  to="/patient/reports"
                  className="block p-3 rounded-xl bg-white/80 border border-slate-200/80 hover:border-cyan-300 transition text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{r.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-semibold shrink-0">
                      {tCat(r.category)}
                    </span>
                  </div>
                  <p className="text-slate-500 mt-1">
                    {(r.file_size_bytes / 1024).toFixed(1)} KB &bull; {new Date(r.uploaded_at).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
