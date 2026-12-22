import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  HeartPulse,
  MapPin,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import CareConnectLogo3D from '../components/CareConnectLogo3D';
import ECGLine from '../components/ECGLine';
import FloatingMedicalScene3D from '../components/FloatingMedicalScene3D';
import PublicNavbar from '../components/PublicNavbar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

export default function LaunchPage() {
  const { user, isAuthenticated, lowDataMode } = useAuth();
  const { t, tClinic } = useLanguage();

  const portalPath = user ? `/${user.role}/dashboard` : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-sky-50 via-indigo-50/40 to-emerald-50/50">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative w-full rounded-3xl glass-panel-dark text-white p-7 sm:p-10 lg:p-12 overflow-hidden shadow-card3d"
        >
          <FloatingMedicalScene3D lowDataMode={lowDataMode} />

          <div className="relative z-10 space-y-7">
            <div className="grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 flex justify-center">
                <CareConnectLogo3D size={190} lowDataMode={lowDataMode} />
              </div>

              <div className="lg:col-span-8 space-y-3 text-center lg:text-left">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 text-cyan-100 text-xs font-semibold border border-white/20">
                  <HeartPulse className="w-3.5 h-3.5 text-emerald-300" />
                  {t('heroBadge')}
                </span>
                <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight">
                  CARE CONNECT
                </h1>
                <p className="text-cyan-100/90 text-sm sm:text-base max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                  {t('heroTagline')}
                </p>

                <div className="pt-2 flex flex-wrap gap-3 justify-center lg:justify-start">
                  {isAuthenticated ? (
                    <Link to={portalPath} className="btn-teal px-6 py-3 text-sm shadow-lg">
                      {t('openPortal')}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <Link to="/login" className="btn-teal px-6 py-3 text-sm shadow-lg">
                      {t('proceedToLogin')}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-semibold transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    {t('registerPatient')}
                  </Link>
                  <Link
                    to="/doctors"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900/40 hover:bg-slate-900/60 text-cyan-100 border border-white/15 text-sm font-semibold transition"
                  >
                    <Search className="w-4 h-4" />
                    {t('navDoctors')}
                  </Link>
                </div>
              </div>
            </div>

            <div className="bg-slate-950/35 rounded-2xl px-4 py-2.5 border border-white/10">
              <ECGLine className="w-full" stroke="#2dd4bf" height={42} />
            </div>

            {/* Main Hospital & Verified Network Highlight */}
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/uploads/avatars/doctor_1.jpg"
                  onError={(e) => {
                    e.currentTarget.src = '/assets/default-avatar.svg';
                  }}
                  alt="CARE CONNECT Specialist"
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-cyan-300/70 shrink-0"
                />
                <div>
                  <p className="text-xs uppercase tracking-wider text-cyan-200 font-semibold">
                    {t('heroNetwork')}
                  </p>
                  <p className="font-display font-bold text-base">{t('heroNetworkDesc')}</p>
                  <p className="text-xs text-cyan-100/80 mt-0.5">{t('heroNetworkSub')}</p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/35 border border-white/15 text-xs text-cyan-100 shrink-0">
                <MapPin className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{tClinic('CARE CONNECT Main Hospital, Bengaluru')}</span>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5 text-xs">
              <div className="rounded-xl bg-white/10 p-4 border border-white/10">
                <Stethoscope className="w-4 h-4 text-cyan-300 mb-1.5" />
                <p className="font-semibold text-sm">{t('hl1Title')}</p>
                <p className="text-cyan-100/75 mt-1">{t('hl1Sub')}</p>
              </div>
              <div className="rounded-xl bg-white/10 p-4 border border-white/10">
                <Activity className="w-4 h-4 text-emerald-300 mb-1.5" />
                <p className="font-semibold text-sm">{t('hl2Title')}</p>
                <p className="text-cyan-100/75 mt-1">{t('hl2Sub')}</p>
              </div>
              <div className="rounded-xl bg-white/10 p-4 border border-white/10">
                <ShieldCheck className="w-4 h-4 text-sky-300 mb-1.5" />
                <p className="font-semibold text-sm">{t('hl3Title')}</p>
                <p className="text-cyan-100/75 mt-1">{t('hl3Sub')}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
