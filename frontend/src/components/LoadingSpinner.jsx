import React from 'react';
import { CareConnectLogoSVG } from './CareConnectLogo3D';

export default function LoadingSpinner({ label = 'Loading CARE CONNECT...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="relative flex items-center justify-center">
        <div className="w-16 h-16 rounded-full border-4 border-cyan-100 border-t-cyan-500 animate-spin" />
        <div className="absolute">
          <CareConnectLogoSVG size={34} />
        </div>
      </div>
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
