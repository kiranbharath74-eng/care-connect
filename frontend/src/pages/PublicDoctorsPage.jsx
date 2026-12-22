import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, WifiOff } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import AllIndiaClinicsDirectory from '../components/AllIndiaClinicsDirectory';
import DoctorCard3D from '../components/DoctorCard3D';
import LoadingSpinner from '../components/LoadingSpinner';
import { apiRequest } from '../services/api';
import { loadOfflineCache, saveOfflineCache } from '../services/offlineCache';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

const SPECIALIZATIONS = [
  'All',
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Orthopedic Specialist',
  'Neurologist',
  'Gynecologist',
  'ENT Specialist',
];

export default function PublicDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('All');
  const [loading, setLoading] = useState(true);
  const [usingCache, setUsingCache] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);

  const { user } = useAuth();
  const { t, tName, tSpec, tClinic } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: '1', page_size: '24' });
    if (search.trim()) params.set('search', search.trim());
    if (specialization !== 'All') params.set('specialization', specialization);

    apiRequest(`/public/doctors?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setDoctors(res.items || []);
        setUsingCache(false);
        if (!search.trim() && specialization === 'All') {
          saveOfflineCache('public_doctors', res.items || []);
        }
      })
      .catch(() => {
        if (!active) return;
        const cached = loadOfflineCache('public_doctors');
        if (cached?.data) {
          setDoctors(cached.data);
          setUsingCache(true);
        }
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [search, specialization]);

  const handleBook = (doc) => {
    if (user?.role === 'patient') {
      navigate(`/patient/appointments?doctorId=${doc.id}`);
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-slate-900">
              {t('findDoctorsTitle')}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {t('findDoctorsSubtitle')}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchDoctorPlaceholder')}
                className="input-field pl-10"
              />
            </div>
            <select
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="input-field sm:w-52"
            >
              {SPECIALIZATIONS.map((s) => (
                <option key={s} value={s}>{tSpec(s)}</option>
              ))}
            </select>
          </div>
        </div>

        {usingCache && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            Showing previously cached public doctor directory while offline. Booking requires internet access.
          </div>
        )}

        <AllIndiaClinicsDirectory />

        {loading ? (
          <LoadingSpinner label="Fetching verified doctors..." />
        ) : doctors.length === 0 ? (
          <div className="glass-card p-10 text-center text-slate-500 text-sm">
            No doctors matched your search criteria.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doc) => (
              <DoctorCard3D
                key={doc.id}
                doctor={doc}
                onBook={handleBook}
                onViewDetails={setSelectedDoc}
              />
            ))}
          </div>
        )}

        {selectedDoc && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="glass-card max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-xl font-bold text-slate-900">{tName(selectedDoc.full_name)}</h3>
              <p className="text-sm font-semibold text-cyan-700">{tSpec(selectedDoc.specialization)}</p>
              <p className="text-xs text-slate-600">{selectedDoc.qualifications} &bull; Reg: {selectedDoc.registration_number}</p>
              <p className="text-sm text-slate-700">{selectedDoc.bio}</p>
              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl">
                <p><span className="font-semibold">Hospital/Clinic:</span> {tClinic(selectedDoc.hospital_clinic)}</p>
                <p><span className="font-semibold">Experience:</span> {selectedDoc.experience_years} {t('yearsExp')}</p>
                <p><span className="font-semibold">Consultation Fee:</span> INR {selectedDoc.consultation_fee}</p>
                <p><span className="font-semibold">Languages:</span> {selectedDoc.languages}</p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelectedDoc(null)} className="btn-secondary text-xs">
                  {t('close')}
                </button>
                <button type="button" onClick={() => handleBook(selectedDoc)} className="btn-primary text-xs">
                  {t('bookAppointment')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
