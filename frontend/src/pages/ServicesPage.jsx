import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  FileUp,
  History,
  MessageSquareHeart,
  Stethoscope,
  Wifi,
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import { useLanguage } from '../hooks/useLanguage';

const SERVICES_CONTENT = {
  en: [
    {
      icon: Stethoscope,
      title: 'Online Doctor Consultation',
      desc: 'Connect with verified General Physicians, Cardiologists, Pediatricians, Gynecologists, and more from your home or village kiosk.',
      color: 'from-blue-600 to-cyan-500',
    },
    {
      icon: CalendarClock,
      title: '3D Appointment Booking',
      desc: 'Pick available dates on an interactive 3D calendar with real-time slot checks that prevent double-booking conflicts.',
      color: 'from-cyan-600 to-teal-500',
    },
    {
      icon: MessageSquareHeart,
      title: 'Real-Time Doctor Messaging',
      desc: 'Direct WebSocket-backed conversations between patients and doctors with unread alerts and persisted history.',
      color: 'from-teal-600 to-emerald-500',
    },
    {
      icon: FileUp,
      title: 'Authorized Medical Report Management',
      desc: 'Verified doctors and administrators upload and update PDF, JPG, and PNG reports with compression while patients view and download safely.',
      color: 'from-indigo-600 to-sky-500',
    },
    {
      icon: History,
      title: 'Chronological Medical History',
      desc: 'Review every past appointment, consultation note, follow-up date, and medical document in one clean timeline.',
      color: 'from-sky-600 to-cyan-500',
    },
    {
      icon: Wifi,
      title: 'Rural Low-Data Accessibility',
      desc: 'Built-in Low-Data Mode disables heavy 3D assets, compresses images, and caches public pages for slow rural networks.',
      color: 'from-emerald-600 to-teal-500',
    },
  ],
  kn: [
    {
      icon: Stethoscope,
      title: 'ಆನ್‌ಲೈನ್ ವೈದ್ಯರ ಸಮಾಲೋಚನೆ',
      desc: 'ನಿಮ್ಮ ಗ್ರಾಮ ಅಥವಾ ಮನೆಯಿಂದಲೇ ಸಾಮಾನ್ಯ ವೈದ್ಯರು, ಹೃದ್ರೋಗ ತಜ್ಞರು, ಮಕ್ಕಳ ತಜ್ಞರು ಮತ್ತು ಸ್ತ್ರೀರೋಗ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.',
      color: 'from-blue-600 to-cyan-500',
    },
    {
      icon: CalendarClock,
      title: '3D ನೇಮಕಾತಿ ಬುಕಿಂಗ್',
      desc: 'ಸಂವಾದಾತ್ಮಕ 3D ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ಲಭ್ಯವಿರುವ ದಿನಾಂಕಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಡಬಲ್-ಬುಕಿಂಗ್ ತಡೆಯಿರಿ.',
      color: 'from-cyan-600 to-teal-500',
    },
    {
      icon: MessageSquareHeart,
      title: 'ತತ್‌ಕ್ಷಣದ ವೈದ್ಯರ ಸಂದೇಶ ಸೇವೆ',
      desc: 'ರೋಗಿಗಳು ಮತ್ತು ವೈದ್ಯರ ನಡುವೆ ನೇರ ಸಂದೇಶ ಸಂವಾದ ಹಾಗೂ ಓದದ ಸಂದೇಶಗಳ ಸೂಚನೆಗಳು.',
      color: 'from-teal-600 to-emerald-500',
    },
    {
      icon: FileUp,
      title: 'ಅಧಿಕೃತ ವೈದ್ಯಕೀಯ ವರದಿ ನಿರ್ವಹಣೆ',
      desc: 'ವೈದ್ಯರು ಮತ್ತು ನಿರ್ವಾಹಕರು PDF, JPG, PNG ವರದಿಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮತ್ತು ಸಂಪಾದಿಸುತ್ತಾರೆ; ರೋಗಿಗಳು ಸುರಕ್ಷಿತವಾಗಿ ವೀಕ್ಷಿಸಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.',
      color: 'from-indigo-600 to-sky-500',
    },
    {
      icon: History,
      title: 'ಸಮಗ್ರ ವೈದ್ಯಕೀಯ ಇತಿಹಾಸ',
      desc: 'ಹಿಂದಿನ ಎಲ್ಲಾ ನೇಮಕಾತಿಗಳು, ಸಮಾಲೋಚನೆ ಟಿಪ್ಪಣಿಗಳು ಮತ್ತು ವರದಿಗಳನ್ನು ಒಂದೇ ಟೈಮ್‌ಲೈನ್‌ನಲ್ಲಿ ವೀಕ್ಷಿಸಿ.',
      color: 'from-sky-600 to-cyan-500',
    },
    {
      icon: Wifi,
      title: 'ಗ್ರಾಮೀಣ ಕಡಿಮೆ-ಡೇಟಾ ಸೌಲಭ್ಯ',
      desc: 'ನಿಧಾನಗತಿಯ ನೆಟ್‌ವರ್ಕ್‌ಗಾಗಿ ಕಡಿಮೆ ಡೇಟಾ ಮೋಡ್, ಚಿತ್ರ ಸಂಕುಚನ ಮತ್ತು ಆಫ್‌ಲೈನ್ ಕ್ಯಾಶ್ ಲಭ್ಯವಿದೆ.',
      color: 'from-emerald-600 to-teal-500',
    },
  ],
};

export default function ServicesPage() {
  const { language, t } = useLanguage();
  const list = SERVICES_CONTENT[language] || SERVICES_CONTENT.en;

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-100 text-care-royal">
            {t('servicesBadge')}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-3">
            {t('servicesTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            {t('servicesSubtitle')}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.map((srv) => {
            const Icon = srv.icon;
            return (
              <motion.div
                key={srv.title}
                whileHover={{ y: -5 }}
                className="glass-card p-6 card-3d flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${srv.color} text-white flex items-center justify-center shadow-md mb-4`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900">{srv.title}</h2>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{srv.desc}</p>
                </div>
                <Link
                  to="/register"
                  className="mt-5 text-xs font-bold text-care-royal hover:underline inline-block"
                >
                  {t('getStarted')} &rarr;
                </Link>
              </motion.div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
