import React, { useEffect, useState } from 'react';
import { BadgeCheck, Search, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function ManageDoctorsPage({ verifyMode = false }) {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { t, tName, tSpec, tClinic } = useLanguage();

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    apiRequest(`/admin/doctors?${params.toString()}`)
      .then((list) => {
        setDoctors(verifyMode ? [...list].sort((a, b) => Number(a.is_verified) - Number(b.is_verified)) : list);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [search, verifyMode]);

  const toggleVerify = async (doc) => {
    await apiRequest(`/admin/doctors/${doc.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ is_verified: !doc.is_verified }),
    });
    load();
  };

  const toggleActive = async (doc) => {
    await apiRequest(`/admin/users/${doc.user_id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !doc.is_active }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">
            {verifyMode ? 'Verify Doctor Credentials' : 'Manage Doctors'}
          </h2>
          <p className="text-xs text-slate-500">
            Review medical registration numbers, verify specialists, and manage account access
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor, specialization, MCI..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading doctor accounts..." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {doctors.map((d) => (
            <div key={d.id} className="glass-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    avatarUrl={d.avatar_url}
                    name={d.full_name}
                    className="w-12 h-12 rounded-2xl"
                  />
                  <div>
                    <h3 className="font-display font-bold text-slate-900">{tName(d.full_name)}</h3>
                    <p className="text-xs font-semibold text-cyan-700">{tSpec(d.specialization)}</p>
                    <p className="text-[11px] text-slate-500">{d.qualifications}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    d.is_verified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {d.is_verified ? <BadgeCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  {d.is_verified ? t('verifiedBadge') : 'Unverified'}
                </span>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl space-y-1">
                <p><strong>Reg No:</strong> {d.registration_number}</p>
                <p><strong>Clinic:</strong> {tClinic(d.hospital_clinic)}</p>
                <p><strong>Experience:</strong> {d.experience_years} {t('yearsExp')} &bull; <strong>Fee:</strong> INR {d.consultation_fee}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => toggleVerify(d)}
                  className={d.is_verified ? 'btn-secondary text-xs py-1.5' : 'btn-teal text-xs py-1.5'}
                >
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {d.is_verified ? 'Revoke Verification' : 'Verify Doctor'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(d)}
                  className={`text-xs py-1.5 px-3 rounded-xl border font-semibold inline-flex items-center gap-1 ${
                    d.is_active
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {d.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                  {d.is_active ? 'Disable Account' : 'Enable Account'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
