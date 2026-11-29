import React from 'react';

interface BrandLogoProps {
  className?: string;
  logoUrl?: string;
  brandName?: string;
  accentColor?: string;
}

function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/svg+xml') ||
    trimmed.startsWith('https://')
  );
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'w-9 h-9',
  logoUrl,
  brandName = 'SunMedX',
  accentColor = '#0B7CB8',
}) => {
  if (isSafeImageSrc(logoUrl)) {
    return (
      <img
        src={logoUrl}
        alt={`${brandName} Logo`}
        className={`shrink-0 rounded-xl object-contain bg-white/95 p-0.5 shadow-xs ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label={`${brandName} Logo`}
    >
      <defs>
        <linearGradient id="sunmedxLogoGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="55%" stopColor={accentColor || '#0B7CB8'} />
          <stop offset="100%" stopColor="#075985" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#sunmedxLogoGrad)" />
      <rect x="3" y="3" width="58" height="58" rx="15" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
      <path
        d="M26 15a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H38v11a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V38H15a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h11V15Z"
        fill="rgba(255,255,255,0.18)"
      />
      <path
        d="M14 33h9l4.2-9.5L33 41l4.8-11 2.7 3H50"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="47.5" cy="16.5" r="4.5" fill="#FBBF24" />
    </svg>
  );
};
