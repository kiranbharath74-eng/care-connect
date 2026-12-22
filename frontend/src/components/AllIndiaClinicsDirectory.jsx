import React, { useEffect, useState } from 'react';
import { Building2, Clock, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function AllIndiaClinicsDirectory() {
  const { t, tClinic } = useLanguage();
  const [hospital, setHospital] = useState(null);

  useEffect(() => {
    apiRequest('/public/clinics')
      .then((res) => {
        setHospital((res.items || [])[0] || null);
      })
      .catch(() => {});
  }, []);

  if (!hospital) return null;

  return (
    <div className="glass-card p-5 border border-teal-200/80 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-care-teal shrink-0" />
            {t('allIndiaClinicsHeading')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('allIndiaClinicsSub')}</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold text-xs self-start sm:self-auto">
          {hospital.city}, {hospital.state}
        </span>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="space-y-1">
          <p className="font-display font-bold text-slate-900 text-sm flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-care-royal shrink-0" />
            {tClinic(hospital.name)}
          </p>
          <p className="text-slate-700">
            {hospital.address}, {hospital.city}, {hospital.state} - <strong>{hospital.pincode}</strong>
          </p>
          {hospital.landmark && (
            <p className="text-[11px] text-slate-500">Landmark: {hospital.landmark}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-care-royal font-semibold">
            <Phone className="w-3.5 h-3.5" /> {hospital.phone}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 text-teal-800 font-semibold">
            <Clock className="w-3.5 h-3.5" /> {hospital.timings}
          </span>
        </div>
      </div>
    </div>
  );
}
