import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  BadgeCheck,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  LifeBuoy,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const { t } = useLanguage();

  useEffect(() => {
    apiRequest('/admin/dashboard')
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading Admin Analytics..." />;
  if (err) return <div className="glass-card p-6 text-rose-700 text-sm">{err}</div>;

  const { stats, monthly_appointments } = data;
  const statCards = [
    { to: '/admin/patients', label: t('totalPatients'), value: stats.total_patients, icon: Users, grad: 'from-blue-600 to-cyan-500' },
    { to: '/admin/doctors', label: t('totalDoctors'), value: stats.total_doctors, icon: Stethoscope, grad: 'from-cyan-600 to-teal-500' },
    { to: '/admin/verify-doctors', label: t('verifiedDoctors'), value: stats.verified_doctors, icon: BadgeCheck, grad: 'from-emerald-600 to-teal-500' },
    { to: '/admin/appointments', label: t('totalAppointments'), value: stats.total_appointments, icon: CalendarCheck, grad: 'from-indigo-600 to-sky-500' },
    { to: '/admin/appointments', label: t('completedVisits'), value: stats.completed_appointments, icon: CheckCircle2, grad: 'from-teal-600 to-emerald-500' },
    { to: '/admin/appointments', label: t('pendingRequests'), value: stats.pending_appointments, icon: CalendarClock, grad: 'from-amber-500 to-orange-500' },
    { to: '/admin/analytics', label: t('registeredUsers'), value: stats.registered_users, icon: Activity, grad: 'from-sky-600 to-indigo-500' },
    { to: '/admin/support', label: t('openSupportTickets'), value: stats.open_support_requests, icon: LifeBuoy, grad: 'from-rose-500 to-amber-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} to={c.to} className="block">
              <motion.div
                whileHover={{ y: -4 }}
                className="glass-card p-5 card-3d flex items-center justify-between cursor-pointer hover:border-cyan-300 transition"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">{c.label}</p>
                  <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">{c.value}</p>
                </div>
                <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${c.grad} text-white flex items-center justify-center shadow`}>
                  <Icon className="w-5 h-5" />
                </div>
              </motion.div>
            </Link>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Monthly Appointment Statistics (SQL Live Data)
              </h2>
              <p className="text-xs text-slate-500">Aggregated directly from PostgreSQL/SQL appointments table</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-semibold text-care-royal hover:underline">
              {t('navAnalytics')} &rarr;
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_appointments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="total" name="Total Appointments" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 glass-card p-6 space-y-2.5">
          <h3 className="font-display font-bold text-lg text-slate-900">Administrative Actions</h3>
          <Link to="/admin/verify-doctors" className="block p-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs sm:text-sm font-semibold text-care-navy transition">
            {t('navVerifyDoctors')} ({stats.total_doctors - stats.verified_doctors} pending)
          </Link>
          <Link to="/admin/patients" className="block p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 transition">
            {t('navManagePatients')} ({stats.total_patients})
          </Link>
          <Link to="/admin/reports" className="block p-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs sm:text-sm font-semibold text-indigo-900 transition">
            {t('navManageReports')}
          </Link>
          <Link to="/admin/appointments" className="block p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 transition">
            {t('navAppointments')} ({stats.total_appointments})
          </Link>
          <Link to="/admin/support" className="block p-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs sm:text-sm font-semibold text-amber-900 transition">
            {t('navSupport')} ({stats.open_support_requests} open)
          </Link>
          <Link to="/admin/audit-logs" className="block p-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-xs sm:text-sm font-semibold text-teal-900 transition">
            {t('navAudit')}
          </Link>
        </div>
      </div>
    </div>
  );
}
