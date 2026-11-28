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

export function SwisscomLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#001155" />
      <path d="M12 4C7.58 4 4 7.58 4 12C4 16.42 7.58 20 12 20C16.42 20 20 16.42 20 12" stroke="#FF0000" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3" fill="#FFFFFF" />
    </svg>
  );
}

export function SunriseLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#E60000" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="8" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">SUN</text>
    </svg>
  );
}

export function SaltLogo({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="4" fill="#000000" />
      <text x="12" y="16" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">Salt.</text>
    </svg>
  );
}

export function CountryFlag({ code, className = "w-5 h-3.5 rounded-[2px] shrink-0 shadow-sm" }) {
  switch (code) {
    case 'FR':
      return (
        <svg className={className} viewBox="0 0 3 2" aria-label="France">
          <rect width="1" height="2" x="0" fill="#002395" />
          <rect width="1" height="2" x="1" fill="#FFFFFF" />
          <rect width="1" height="2" x="2" fill="#ED2939" />
        </svg>
      );
    case 'BE':
      return (
        <svg className={className} viewBox="0 0 3 2" aria-label="Belgique">
          <rect width="1" height="2" x="0" fill="#000000" />
          <rect width="1" height="2" x="1" fill="#FAE042" />
          <rect width="1" height="2" x="2" fill="#ED2939" />
        </svg>
      );
    case 'CH':
      return (
        <svg className={className} viewBox="0 0 2 2" aria-label="Suisse">
          <rect width="2" height="2" fill="#FF0000" />
          <rect x="0.82" y="0.38" width="0.36" height="1.24" fill="#FFFFFF" />
          <rect x="0.38" y="0.82" width="1.24" height="0.36" fill="#FFFFFF" />
        </svg>
      );
    default:
      return null;
  }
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
    case 'Swisscom':
      return <SwisscomLogo className={className} />;
    case 'Sunrise':
      return <SunriseLogo className={className} />;
    case 'Salt':
      return <SaltLogo className={className} />;
    default:
      return null;
  }
}
