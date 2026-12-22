import React from 'react';
import { User } from 'lucide-react';
import { resolveAssetUrl } from '../services/api';

/**
 * Renders the user's photo when avatar_url is set, or a clean no-image
 * initials/icon badge (used for newly registered patients without a photo).
 */
export default function UserAvatar({ avatarUrl, name = 'User', className = 'w-10 h-10 rounded-xl' }) {
  if (avatarUrl) {
    return (
      <img
        src={resolveAssetUrl(avatarUrl)}
        alt={name}
        loading="lazy"
        className={`${className} object-cover bg-slate-100`}
      />
    );
  }

  const initials = (name || 'U')
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div
      aria-label={name}
      className={`${className} bg-gradient-to-br from-care-navy via-care-royal to-care-teal text-white font-display font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {initials || <User className="w-4 h-4" />}
    </div>
  );
}
