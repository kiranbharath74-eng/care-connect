import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';

const PIE_COLORS = ['#1d4ed8', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#64748b'];

export default function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Generating SQL Analytics..." />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="glass-card p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Total Users</p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1">{data.totals.total_users}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Total Appointments</p>
          <p className="font-display text-3xl font-extrabold text-care-royal mt-1">{data.totals.total_appointments}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Consultations Recorded</p>
          <p className="font-display text-3xl font-extrabold text-care-teal mt-1">{data.totals.total_consultations_recorded}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h3 className="font-display font-bold text-slate-900 mb-4">Monthly Appointments (Online vs In-Person)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_appointments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="online" name="Online" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                <Bar dataKey="in_person" name="In-Person" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="font-display font-bold text-slate-900 mb-4">Patient & Doctor Registrations</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.registrations_by_month}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="patients" name="Patients" stroke="#0d9488" strokeWidth={3} />
                <Line type="monotone" dataKey="doctors" name="Doctors" stroke="#1d4ed8" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="font-display font-bold text-slate-900 mb-4">Appointment Status Breakdown</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.status_breakdown} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={95} label>
                  {data.status_breakdown.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="font-display font-bold text-slate-900 mb-4">Demand by Specialization</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.specialization_demand} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="specialization" width={135} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="appointments" fill="#0d9488" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
