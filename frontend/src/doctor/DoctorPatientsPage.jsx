import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function DoctorPatientsPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { tName, tStatus } = useLanguage();

  useEffect(() => {
    setLoading(true);
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    apiRequest(`/doctor/patients${qs}`)
      .then((res) => setPatients(res.items || []))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div className="space-y-5">
      <div className="glass-card p-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">My Consulted Patients</h2>
          <p className="text-xs text-slate-500">Patients who have booked appointments with you</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient name, ID, village..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading patient list..." />
      ) : patients.length === 0 ? (
        <div className="glass-card p-10 text-center text-slate-500 text-sm">No patients found.</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {patients.map((p) => (
            <div key={p.patient_id} className="glass-card p-5 space-y-3 card-3d">
              <div className="flex items-center gap-3">
                <UserAvatar
                  avatarUrl={p.avatar_url}
                  name={p.full_name}
                  className="w-12 h-12 rounded-2xl ring-2 ring-cyan-200"
                />
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-slate-900 truncate">{tName(p.full_name)}</h3>
                  <p className="text-xs font-mono text-care-royal">{p.patient_code}</p>
                </div>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <p><span className="font-semibold">Age / Gender:</span> {p.age ?? 'N/A'} yrs &bull; {p.gender}</p>
                <p><span className="font-semibold">Location:</span> {p.village}, {p.city}</p>
                <p><span className="font-semibold">Phone:</span> {p.phone}</p>
                <p><span className="font-semibold">Last Appointment:</span> {p.last_appointment_date} ({tStatus(p.last_appointment_status)})</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
