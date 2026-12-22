import React from 'react';

export default function ECGLine({ className = '', stroke = '#06b6d4', height = 42 }) {
  return (
    <svg
      viewBox="0 0 420 60"
      fill="none"
      className={className}
      style={{ height }}
      aria-label="Animated ECG heartbeat line"
    >
      <defs>
        <linearGradient id="ecgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
          <stop offset="50%" stopColor={stroke} stopOpacity="1" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <path
        d="M0 32 L70 32 L85 24 L98 36 L112 32 L135 32 L148 10 L160 52 L173 18 L184 32 L215 32 L230 22 L242 36 L254 32 L285 32 L298 10 L310 52 L322 18 L334 32 L420 32"
        stroke="url(#ecgGrad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ecg-animate"
      />
    </svg>
  );
}
