import React from 'react';
import { Wifi, WifiOff, Zap } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function NetworkStatusPill({ compact = false }) {
  const { isOnline, effectiveType } = useNetworkStatus();
  const { lowDataMode, toggleLowDataMode } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
          isOnline
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-rose-50 text-rose-700 border-rose-200'
        }`}
        title={
          isOnline
            ? `Connected (${effectiveType?.toUpperCase() || 'Online'})`
            : 'Offline — cached public info only'
        }
      >
        {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
        {!compact && <span>{isOnline ? t('online') : t('offline')}</span>}
      </span>

      <button
        type="button"
        onClick={() => toggleLowDataMode()}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
          lowDataMode
            ? 'bg-amber-50 text-amber-800 border-amber-300'
            : 'bg-white/80 text-slate-600 border-slate-200 hover:border-cyan-300'
        }`}
        title="Toggle Low-Data Mode for slow rural internet connections"
      >
        <Zap className={`w-3.5 h-3.5 ${lowDataMode ? 'text-amber-600' : 'text-cyan-600'}`} />
        <span>{lowDataMode ? t('lowDataOn') : compact ? t('lowDataShort') : t('lowDataMode')}</span>
      </button>
    </div>
  );
}
