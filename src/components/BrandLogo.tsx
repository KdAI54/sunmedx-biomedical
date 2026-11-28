import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-label="SunMedX Biomedical Services Logo"
  >
    <defs>
      <linearGradient id="sunmedxLogoGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0EA5E9" />
        <stop offset="55%" stopColor="#0B7CB8" />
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
