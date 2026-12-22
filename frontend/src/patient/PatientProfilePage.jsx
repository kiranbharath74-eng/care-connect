import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Save } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

function isValidIndianMobile(raw) {
  const cleaned = (raw || '').replace(/[\s\-()]+/g, '');
  return /^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned);
}

export default function PatientProfilePage() {
  const { setUser } = useAuth();
  const { t, tName } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    apiRequest('/patient/profile')
      .then(setProfile)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const calcAge = (dob) => {
    if (!dob) return 'N/A';
    const d = new Date(dob);
    const diff = Date.now() - d.getTime();
    return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    if (!isValidIndianMobile(profile.phone)) {
      setErr(t('indianMobileError'));
      return;
    }
    setSaving(true);
    try {
      const updated = await apiRequest('/patient/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: profile.full_name,
          phone: profile.phone,
          date_of_birth: profile.date_of_birth || null,
          gender: profile.gender,
          address: profile.address,
          village: profile.village,
          city: profile.city,
          state: profile.state,
          blood_group: profile.blood_group,
          emergency_contact: profile.emergency_contact,
        }),
      });
      setProfile(updated);
      setUser((prev) => (prev ? { ...prev, full_name: updated.full_name } : prev));
      setMsg('Profile updated in SQL database.');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest('/patient/profile/avatar', { method: 'POST', body: fd });
      setProfile((p) => ({ ...p, avatar_url: res.avatar_url }));
      setUser((prev) => (prev ? { ...prev, avatar_url: res.avatar_url } : prev));
      setMsg('Profile photograph updated.');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading profile..." />;
  if (!profile) return <div className="glass-card p-6 text-rose-700">{err}</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="relative w-24 h-24 shrink-0">
          <UserAvatar
            avatarUrl={profile.avatar_url}
            name={profile.full_name}
            className="w-24 h-24 rounded-2xl ring-4 ring-cyan-100 shadow-md text-2xl"
          />
          <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-care-royal text-white shadow cursor-pointer hover:brightness-110" title="Optional photo upload">
            <Camera className="w-4 h-4" />
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} className="hidden" />
          </label>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-care-royal text-xs font-semibold">
              {t('userIdLabel')} #{profile.user_id}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-xs font-mono font-semibold">
              {profile.patient_code}
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">{tName(profile.full_name)}</h2>
          <p className="text-sm text-slate-500">
            Age: {calcAge(profile.date_of_birth)} &bull; {profile.gender} &bull; {profile.email}
          </p>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}
      {err && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <form onSubmit={handleSave} className="glass-card p-6 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input
            value={profile.full_name}
            onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
          <input
            value={profile.phone}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
          <input
            type="date"
            value={profile.date_of_birth || ''}
            onChange={(e) => setProfile({ ...profile, date_of_birth: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
          <select
            value={profile.gender}
            onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
            className="input-field"
          >
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group</label>
          <input
            value={profile.blood_group || ''}
            onChange={(e) => setProfile({ ...profile, blood_group: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
          <input
            value={profile.emergency_contact || ''}
            onChange={(e) => setProfile({ ...profile, emergency_contact: e.target.value })}
            className="input-field"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
          <input
            value={profile.address}
            onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Village</label>
          <input
            value={profile.village}
            onChange={(e) => setProfile({ ...profile, village: e.target.value })}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
          <input
            value={profile.city}
            onChange={(e) => setProfile({ ...profile, city: e.target.value })}
            className="input-field"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
          <input
            value={profile.state}
            onChange={(e) => setProfile({ ...profile, state: e.target.value })}
            className="input-field"
          />
        </div>
        <div className="sm:col-span-2 pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
