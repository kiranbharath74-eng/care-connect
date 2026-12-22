import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { CareConnectLogoSVG } from './CareConnectLogo3D';
import LanguageToggle from './LanguageToggle';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();

  const NAV_LINKS = [
    { to: '/about', label: t('navAbout') },
    { to: '/services', label: t('navServices') },
    { to: '/doctors', label: t('navDoctors') },
    { to: '/contact', label: t('navContact') },
  ];

  const portalPath = user ? `/${user.role}/dashboard` : '/login';

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-lg border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <CareConnectLogoSVG size={40} />
          <div className="leading-tight">
            <span className="font-display font-extrabold text-lg bg-gradient-to-r from-care-navy via-care-royal to-care-teal bg-clip-text text-transparent">
              CARE CONNECT
            </span>
            <span className="block text-[10px] font-medium text-slate-500">
              {t('brandSubtitle')}
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-cyan-50 text-care-royal font-semibold'
                    : 'text-slate-600 hover:text-care-navy hover:bg-slate-100/70'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <LanguageToggle />
          {isAuthenticated ? (
            <Link to={portalPath} className="btn-primary text-xs py-2">
              {t('openPortal')}
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary text-xs py-2">
                {t('login')}
              </Link>
              <Link to="/register" className="btn-primary text-xs py-2">
                {t('registerPatient')}
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <LanguageToggle />
          </div>
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-cyan-50"
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="flex gap-2 pt-2 border-t border-slate-100">
            <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary flex-1 text-xs">
              {t('login')}
            </Link>
            <Link to="/register" onClick={() => setOpen(false)} className="btn-primary flex-1 text-xs">
              {t('registerPatient')}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
