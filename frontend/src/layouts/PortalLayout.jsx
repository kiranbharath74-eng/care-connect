import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, WifiOff, X } from 'lucide-react';
import { CareConnectLogoSVG } from '../components/CareConnectLogo3D';
import LanguageToggle from '../components/LanguageToggle';
import NetworkStatusPill from '../components/NetworkStatusPill';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function PortalLayout({ title, roleLabel, navItems, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t, tName } = useLanguage();
  const { isOnline } = useNetworkStatus();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <CareConnectLogoSVG size={38} />
          <div className="leading-tight">
            <span className="font-display font-extrabold text-base text-white block tracking-tight">
              CARE CONNECT
            </span>
            <span className="text-[11px] text-cyan-200 font-medium uppercase tracking-wider">
              {roleLabel}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden text-white/80 hover:text-white"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-white text-care-navy shadow-md font-semibold'
                    : 'text-cyan-100/90 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-3 px-2">
          <UserAvatar
            avatarUrl={user?.avatar_url}
            name={user?.full_name || 'User'}
            className="w-9 h-9 rounded-xl ring-2 ring-cyan-300/60"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{tName(user?.full_name)}</p>
            <p className="text-[11px] text-cyan-200 truncate">
              {user?.patient_code ? `${user.patient_code} • ID #${user.id}` : `ID #${user?.id}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-100 hover:bg-rose-500/35 border border-rose-300/20 transition"
        >
          <LogOut className="w-4 h-4" />
          {t('logout')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-sky-50 via-indigo-50/40 to-emerald-50/50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 glass-panel-dark z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] glass-panel-dark z-10 flex flex-col">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-bold text-lg sm:text-xl text-slate-900 truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            <LanguageToggle />
            <NetworkStatusPill />
          </div>
        </header>

        {!isOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 text-xs text-amber-900 flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              You are offline. Online appointment booking, real-time messaging, and database updates require an active internet connection.
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
