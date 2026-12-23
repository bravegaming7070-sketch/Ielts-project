import React from 'react';

export const BrandLogo: React.FC<{ size?: number; showText?: boolean }> = ({
  size = 36,
  showText = true,
}) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lbLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff4d4d" />
          <stop offset="100%" stopColor="#cc0000" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#lbLogoGrad)" />
      <path
        d="M11 11.5H16.5V24.5H26.5V29H11V11.5Z"
        fill="#ffffff"
      />
      <path
        d="M21 11.5H26.2C28.8 11.5 30.5 13 30.5 15.2C30.5 16.7 29.6 17.8 28.2 18.3C29.8 18.8 30.8 20.1 30.8 21.8C30.8 24.1 29 25.5 26.2 25.5H21V21.5H25.7C26.7 21.5 27.3 21 27.3 20.2C27.3 19.4 26.7 19 25.7 19H21V11.5Z"
        fill="#ffe4e4"
      />
    </svg>
    {showText && (
      <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.03em', color: 'var(--lb-ink)' }}>
        Lexi<span style={{ color: 'var(--lb-red)' }}>Band</span>
      </span>
    )}
  </span>
);
