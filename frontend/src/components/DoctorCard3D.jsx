import React from 'react';
import { motion } from 'framer-motion';
import { BadgeCheck, Building2, Calendar, Clock, IndianRupee, Languages } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import UserAvatar from './UserAvatar';

export default function DoctorCard3D({ doctor, onBook, onViewDetails, actionLabel }) {
  const { t, tName, tSpec, tClinic } = useLanguage();

  return (
    <motion.div
      whileHover={{ y: -6, rotateX: 2, rotateY: -2 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className="glass-card p-5 flex flex-col justify-between card-3d"
    >
      <div>
        <div className="flex items-start gap-4">
          <UserAvatar
            avatarUrl={doctor.avatar_url}
            name={doctor.full_name}
            className="w-16 h-16 rounded-2xl ring-2 ring-cyan-400/50 shadow-md shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-display font-bold text-slate-900 text-base truncate">
                {tName(doctor.full_name)}
              </h3>
              {doctor.is_verified && (
                <span
                  title="Verified Medical Registration"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {t('verifiedBadge')}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-cyan-700 mt-0.5">{tSpec(doctor.specialization)}</p>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{doctor.qualifications}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-600 shrink-0" />
            <span className="truncate">{tClinic(doctor.hospital_clinic)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-teal-600" />
              {doctor.experience_years} {t('yearsExp')}
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-slate-800">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
              {doctor.consultation_fee}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="truncate">{doctor.languages}</span>
          </div>
        </div>

        {doctor.availability?.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-cyan-600" />
            <span>
              Available {doctor.availability.filter((a) => a.is_available).length} days/week
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        {onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(doctor)}
            className="btn-secondary flex-1 text-xs py-2"
          >
            {t('viewProfile')}
          </button>
        )}
        <button
          type="button"
          onClick={() => onBook(doctor)}
          className="btn-primary flex-1 text-xs py-2"
        >
          {actionLabel || t('bookAppointment')}
        </button>
      </div>
    </motion.div>
  );
}
