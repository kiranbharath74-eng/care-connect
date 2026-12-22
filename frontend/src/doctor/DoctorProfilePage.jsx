import React, { useEffect, useState } from 'react';
import { BadgeCheck, Calendar, CheckCircle2, Save } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function DoctorProfilePage() {
  const [doc, setDoc] = useState(null);
  const { t, tName, tSpec } = useLanguage();
  const [avail, setAvail] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    apiRequest('/doctor/profile')
      .then((d) => {
        setDoc(d);
        const mapped = DAY_NAMES.map((_, dow) => {
          const existing = d.availability?.find((a) => a.day_of_week === dow);
          return existing
            ? {
                day_of_week: dow,
                start_time: String(existing.start_time).slice(0, 5),
                end_time: String(existing.end_time).slice(0, 5),
                slot_duration_minutes: existing.slot_duration_minutes,
                is_available: existing.is_available,
              }
            : {
                day_of_week: dow,
                start_time: '09:00',
                end_time: '17:00',
                slot_duration_minutes: 30,
                is_available: false,
              };
        });
        setAvail(mapped);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const updated = await apiRequest('/doctor/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: doc.full_name,
          specialization: doc.specialization,
          qualifications: doc.qualifications,
          registration_number: doc.registration_number,
          experience_years: Number(doc.experience_years),
          consultation_fee: Number(doc.consultation_fee),
          hospital_clinic: doc.hospital_clinic,
          bio: doc.bio,
          languages: doc.languages,
        }),
      });
      setDoc(updated);
      setMsg('Doctor profile saved to SQL.');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const saveAvailability = async () => {
    setMsg('');
    setErr('');
    try {
      const updated = await apiRequest('/doctor/availability', {
        method: 'PUT',
        body: JSON.stringify(avail),
      });
      setDoc(updated);
      setMsg('Weekly availability schedule updated.');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor profile..." />;
  if (!doc) return <div className="glass-card p-6 text-rose-700">{err}</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="glass-card p-6 flex items-center gap-5">
        <UserAvatar
          avatarUrl={doc.avatar_url}
          name={doc.full_name}
          className="w-20 h-20 rounded-2xl ring-4 ring-cyan-100"
        />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-bold text-slate-900">{tName(doc.full_name)}</h2>
            {doc.is_verified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                <BadgeCheck className="w-4 h-4" /> {t('verifiedBadge')}
              </span>
            )}
          </div>
          <p className="text-sm font-semibold text-cyan-700">{tSpec(doc.specialization)}</p>
          <p className="text-xs text-slate-500">Reg No: {doc.registration_number} &bull; {doc.email}</p>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}
      {err && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <form onSubmit={saveProfile} className="glass-card p-6 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input value={doc.full_name} onChange={(e) => setDoc({ ...doc, full_name: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
          <input value={doc.specialization} onChange={(e) => setDoc({ ...doc, specialization: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Qualifications</label>
          <input value={doc.qualifications} onChange={(e) => setDoc({ ...doc, qualifications: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Medical Registration No.</label>
          <input value={doc.registration_number} onChange={(e) => setDoc({ ...doc, registration_number: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Experience (Years)</label>
          <input type="number" min={0} value={doc.experience_years} onChange={(e) => setDoc({ ...doc, experience_years: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation Fee (INR)</label>
          <input type="number" min={0} value={doc.consultation_fee} onChange={(e) => setDoc({ ...doc, consultation_fee: e.target.value })} className="input-field" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital / Clinic</label>
          <input value={doc.hospital_clinic} onChange={(e) => setDoc({ ...doc, hospital_clinic: e.target.value })} className="input-field" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Languages Spoken</label>
          <input value={doc.languages} onChange={(e) => setDoc({ ...doc, languages: e.target.value })} className="input-field" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
          <textarea rows={3} value={doc.bio || ''} onChange={(e) => setDoc({ ...doc, bio: e.target.value })} className="input-field" />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="btn-primary text-xs">
            <Save className="w-4 h-4" /> Save Doctor Details
          </button>
        </div>
      </form>

      {/* Weekly Availability */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-care-royal" /> Weekly Availability Schedule
          </h3>
          <button type="button" onClick={saveAvailability} className="btn-teal text-xs">
            <Save className="w-4 h-4" /> Save Schedule
          </button>
        </div>
        <div className="space-y-2">
          {avail.map((row, idx) => (
            <div key={row.day_of_week} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center p-3 rounded-xl bg-white border border-slate-200 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={row.is_available}
                  onChange={(e) => {
                    const copy = [...avail];
                    copy[idx] = { ...row, is_available: e.target.checked };
                    setAvail(copy);
                  }}
                  className="accent-care-teal"
                />
                {DAY_NAMES[row.day_of_week]}
              </label>
              <input
                type="time"
                value={row.start_time}
                disabled={!row.is_available}
                onChange={(e) => {
                  const copy = [...avail];
                  copy[idx] = { ...row, start_time: e.target.value };
                  setAvail(copy);
                }}
                className="input-field py-1.5"
              />
              <input
                type="time"
                value={row.end_time}
                disabled={!row.is_available}
                onChange={(e) => {
                  const copy = [...avail];
                  copy[idx] = { ...row, end_time: e.target.value };
                  setAvail(copy);
                }}
                className="input-field py-1.5"
              />
              <select
                value={row.slot_duration_minutes}
                disabled={!row.is_available}
                onChange={(e) => {
                  const copy = [...avail];
                  copy[idx] = { ...row, slot_duration_minutes: Number(e.target.value) };
                  setAvail(copy);
                }}
                className="input-field py-1.5"
              >
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min</option>
              </select>
              <span className={`text-right font-semibold ${row.is_available ? 'text-emerald-600' : 'text-slate-400'}`}>
                {row.is_available ? 'Working' : 'Off'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
