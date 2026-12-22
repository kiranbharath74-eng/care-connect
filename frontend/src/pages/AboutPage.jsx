import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, Globe2, HeartHandshake, MapPin, ShieldCheck, Wifi } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import CareConnectLogo3D from '../components/CareConnectLogo3D';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

export default function AboutPage() {
  const { lowDataMode } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <section className="glass-panel-dark rounded-3xl p-8 sm:p-12 text-white grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-cyan-100 text-xs font-semibold">
              <HeartHandshake className="w-4 h-4 text-emerald-300" />
              {t('aboutBadge')}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
              {t('aboutTitle')}
            </h1>
            <p className="text-cyan-100/90 leading-relaxed">
              {t('aboutIntro')}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/doctors" className="btn-teal">{t('browseDoctors')}</Link>
              <Link to="/register" className="btn-secondary">{t('registerAsPatient')}</Link>
            </div>
          </div>
          <div className="md:col-span-4 flex justify-center">
            <CareConnectLogo3D size={190} lowDataMode={lowDataMode} />
          </div>
        </section>

        <section className="grid md:grid-cols-2 gap-6">
          <motion.div whileHover={{ y: -4 }} className="glass-card p-7">
            <Compass className="w-8 h-8 text-care-royal mb-3" />
            <h2 className="font-display text-xl font-bold text-slate-900">{t('ourMission')}</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {t('ourMissionDesc')}
            </p>
          </motion.div>

          <motion.div whileHover={{ y: -4 }} className="glass-card p-7">
            <Globe2 className="w-8 h-8 text-care-teal mb-3" />
            <h2 className="font-display text-xl font-bold text-slate-900">{t('ourVision')}</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {t('ourVisionDesc')}
            </p>
          </motion.div>
        </section>

        <section className="glass-card p-8 space-y-6">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {t('ruralChallengeTitle')}
          </h2>
          <div className="grid sm:grid-cols-3 gap-5 text-sm">
            <div className="rounded-2xl bg-sky-50/80 p-5 border border-sky-100">
              <MapPin className="w-6 h-6 text-care-royal mb-2" />
              <h3 className="font-bold text-slate-900">{t('ch1Title')}</h3>
              <p className="text-slate-600 mt-1">{t('ch1Desc')}</p>
            </div>
            <div className="rounded-2xl bg-teal-50/80 p-5 border border-teal-100">
              <Wifi className="w-6 h-6 text-care-teal mb-2" />
              <h3 className="font-bold text-slate-900">{t('ch2Title')}</h3>
              <p className="text-slate-600 mt-1">{t('ch2Desc')}</p>
            </div>
            <div className="rounded-2xl bg-indigo-50/80 p-5 border border-indigo-100">
              <ShieldCheck className="w-6 h-6 text-indigo-600 mb-2" />
              <h3 className="font-bold text-slate-900">{t('ch3Title')}</h3>
              <p className="text-slate-600 mt-1">{t('ch3Desc')}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
