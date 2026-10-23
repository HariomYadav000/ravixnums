import React from 'react';

export function OrangeLogo({ className = "w-5 h-5 object-contain" }) {
  return (
    <img 
      src="/orange-logo.webp" 
      alt="Orange" 
      className={`${className} rounded-[3px]`} 
      loading="eager"
    />
  );
}

export function BouyguesLogo({ className = "w-5 h-5 object-contain" }) {
  return (
    <img 
      src="/bouygues-logo.webp" 
      alt="Bouygues Telecom" 
      className={`${className} rounded-[3px] bg-white p-[1px]`} 
      loading="eager"
    />
  );
}

export function SfrLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#E2001A" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">SFR</text>
    </svg>
  );
}

export function BaseLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#003399" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="8" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">BASE</text>
    </svg>
  );
}

export function ProximusLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#5C2D91" />
      <circle cx="12" cy="12" r="5" fill="#FFFFFF" />
    </svg>
  );
}

export function TelenetLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#FFCC00" />
      <text x="12" y="16" fill="#000000" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">T</text>
    </svg>
  );
}

export function OperatorIcon({ code, className = "w-5 h-5" }) {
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
