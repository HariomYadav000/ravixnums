import React from 'react';

export function OrangeLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-[#FF6600] p-[3px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <div className="w-full h-full rounded-[4px] border-[1.5px] border-white flex items-center justify-center">
        <div className="w-1.5 h-1.5 bg-white/80 rounded-full" />
      </div>
    </div>
  );
}

export function BouyguesLogo({ className = "w-7 h-7 object-contain" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[3px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <img
        src="/bouygues-logo.webp"
        alt="Bouygues Telecom"
        className="w-full h-full object-contain"
        loading="eager"
      />
    </div>
  );
}

export function SfrLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[2px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <rect width="24" height="24" rx="5" fill="#E2001A" />
        <text x="12" y="15.5" fill="#FFFFFF" fontSize="9.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">SFR</text>
      </svg>
    </div>
  );
}

export function BaseLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[2px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="7" width="20" height="10" rx="2" fill="#00A59B" />
        <text x="12" y="14.5" fill="#FFFFFF" fontSize="6.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif" letterSpacing="0.3">BASE</text>
      </svg>
    </div>
  );
}

export function ProximusLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[3px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <path d="M6.5 6.5C8.5 4.5 11.5 6 12 9.5C12.5 6 15.5 4.5 17.5 6.5C19.5 8.5 18 11.5 14.5 12C18 12.5 19.5 15.5 17.5 17.5C15.5 19.5 12.5 18 12 14.5C11.5 18 8.5 19.5 6.5 17.5C4.5 15.5 6 12.5 9.5 12C6 11.5 4.5 8.5 6.5 6.5Z" stroke="#5C2D91" strokeWidth="2.4" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function TelenetLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-[#FFC800] p-[2.5px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#FFFFFF" />
        <circle cx="8.5" cy="10" r="1.5" fill="#FFC800" />
        <path d="M13.5 10H16.5" stroke="#FFC800" strokeWidth="2" strokeLinecap="round" />
        <path d="M8 13.5C9.5 16 14.5 16 16 13.5" stroke="#FFC800" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function SwisscomLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[2px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <path d="M12.5 3C9.5 5 8.5 8.5 10.5 11.5C12.5 14.5 11 18.5 8 20.5C6.5 17.5 6.5 13.5 9 10.5C11.5 7.5 10.5 4.5 12.5 3Z" fill="#E2001A" />
        <path d="M12.5 3C16.5 4.5 18.5 9 16.5 14C15 17.5 12 20 8.5 20.5C11.5 18 12.5 14.5 11 11.5C9.5 8.5 10.5 5 12.5 3Z" fill="#0066CC" />
      </svg>
    </div>
  );
}

export function SunriseLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[2px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.5" stroke="#DA291C" strokeWidth="2.2" fill="#FFFFFF" />
        <path d="M3.8 13.5H20.2C19.5 17.5 16.1 20.5 12 20.5C7.9 20.5 4.5 17.5 3.8 13.5Z" fill="#DA291C" />
      </svg>
    </div>
  );
}

export function SaltLogo({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded-lg bg-white p-[2px] flex items-center justify-center overflow-hidden shadow-sm`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <text x="12" y="18" fill="#111111" fontSize="18" fontWeight="900" textAnchor="middle" fontFamily="Georgia, serif">S</text>
      </svg>
    </div>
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
    case 'Orange Belgique':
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
