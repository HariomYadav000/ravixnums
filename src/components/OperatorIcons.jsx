import React from 'react';

export function OrangeLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#FF7900" />
    </svg>
  );
}

export function SfrLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#E2001A" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">SFR</text>
    </svg>
  );
}

export function BouyguesLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#0099CC" />
      <path d="M7 6h6a4 4 0 0 1 0 8H7V6z" fill="#FFFFFF" />
      <path d="M7 11h7a3.5 3.5 0 0 1 0 7H7v-7z" fill="#FFFFFF" />
    </svg>
  );
}

export function BaseLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#003399" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="8" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">BASE</text>
    </svg>
  );
}

export function ProximusLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#5C2D91" />
      <circle cx="12" cy="12" r="5" fill="#FFFFFF" />
    </svg>
  );
}

export function TelenetLogo({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#FFCC00" />
      <text x="12" y="16" fill="#000000" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">T</text>
    </svg>
  );
}

export function OperatorIcon({ code, className = "w-4 h-4" }) {
  switch (code) {
    case 'Orange':
    case 'Orange Belgium':
      return <OrangeLogo className={className} />;
    case 'SFR':
      return <SfrLogo className={className} />;
    case 'Bouygues':
      return <BouyguesLogo className={className} />;
    case 'BASE':
      return <BaseLogo className={className} />;
    case 'Proximus':
      return <ProximusLogo className={className} />;
    case 'Telenet':
      return <TelenetLogo className={className} />;
    default:
      return null;
  }
}
