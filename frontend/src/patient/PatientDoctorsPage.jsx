import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import DoctorCard3D from '../components/DoctorCard3D';
import AllIndiaClinicsDirectory from '../components/AllIndiaClinicsDirectory';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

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

export default function PatientDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('All');
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const { t, tName, tSpec, tClinic } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: '1', page_size: '30' });
    if (search.trim()) params.set('search', search.trim());
    if (specialization !== 'All') params.set('specialization', specialization);
    apiRequest(`/public/doctors?${params.toString()}`)
      .then((res) => setDoctors(res.items || []))
      .finally(() => setLoading(false));
  }, [search, specialization]);

  return (
    <div className="space-y-6">
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor name, clinic..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
          className="input-field w-full sm:w-64"
        >
          {SPECIALIZATIONS.map((s) => (
            <option key={s} value={s}>{tSpec(s)}</option>
          ))}
        </select>
      </div>

      <AllIndiaClinicsDirectory />

      {loading ? (
        <LoadingSpinner label="Loading specialist directory..." />
      ) : doctors.length === 0 ? (
        <div className="glass-card p-10 text-center text-slate-500 text-sm">
          No matching doctors found.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map((doc) => (
            <DoctorCard3D
              key={doc.id}
              doctor={doc}
              onBook={(d) => navigate(`/patient/appointments?doctorId=${d.id}`)}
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
            <p className="text-xs text-slate-600">
              {selectedDoc.qualifications} &bull; Reg: {selectedDoc.registration_number}
            </p>
            <p className="text-sm text-slate-700">{selectedDoc.bio}</p>
            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 text-slate-600">
              <p><span className="font-semibold">Clinic:</span> {tClinic(selectedDoc.hospital_clinic)}</p>
              <p><span className="font-semibold">Fee:</span> INR {selectedDoc.consultation_fee}</p>
              <p><span className="font-semibold">Languages:</span> {selectedDoc.languages}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedDoc(null)} className="btn-secondary text-xs">
                {t('close')}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/patient/appointments?doctorId=${selectedDoc.id}`)}
                className="btn-primary text-xs"
              >
                {t('bookAppointment')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
