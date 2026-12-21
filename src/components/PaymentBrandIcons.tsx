import React from 'react';
import { MarketPayoutMethod, PaymentMethod } from '../utils/farmLogic';

interface BrandIconProps {
  className?: string;
}

export const EasyPaisaLogo: React.FC<BrandIconProps> = ({ className = 'w-11 h-11' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`${className} shrink-0 drop-shadow-sm`}
    role="img"
    aria-label="EasyPaisa"
  >
    <defs>
      <linearGradient id="epBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00C853" />
        <stop offset="55%" stopColor="#00A859" />
        <stop offset="100%" stopColor="#007E33" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#epBg)" stroke="#E5F9EC" strokeWidth="2.5" />
    {/* Iconic stylized EasyPaisa lowercase 'e' loop */}
    <path
      d="M44.5 34.2H22.8c.5 5.2 4.3 8.8 10.1 8.8 3.9 0 7.1-1.3 9.7-3.4l3.5 5.1c-3.4 2.9-8 4.6-13.7 4.6-10.7 0-17.8-7.2-17.8-17.4 0-10 7.1-17.5 17.1-17.5 9.9 0 15.8 6.8 15.8 16.4 0 1.2-.1 2.4-.3 3.4Zm-21.5-5.7h15.7c-.2-4.8-3.2-7.9-7.6-7.9-4.2 0-7.4 3.1-8.1 7.9Z"
      fill="#FFFFFF"
    />
    {/* Signature accent swoosh dot */}
    <path d="M16 50.5c5.8 2.8 16.6 4.4 29.8 1" stroke="#A7F3D0" strokeWidth="2.8" strokeLinecap="round" fill="none" />
  </svg>
);

export const JazzCashLogo: React.FC<BrandIconProps> = ({ className = 'w-11 h-11' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`${className} shrink-0 drop-shadow-sm`}
    role="img"
    aria-label="JazzCash"
  >
    <defs>
      <linearGradient id="jcBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1F1F24" />
        <stop offset="100%" stopColor="#09090B" />
      </linearGradient>
      <linearGradient id="jcRed" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#E11D48" />
        <stop offset="100%" stopColor="#C8102E" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#jcBg)" stroke="#FACC15" strokeWidth="2.5" />
    {/* Signature Jazz red sweeping arc */}
    <path d="M10 17c12-7 32-8 44-1" stroke="url(#jcRed)" strokeWidth="4" strokeLinecap="round" fill="none" />
    <text
      x="32"
      y="34"
      textAnchor="middle"
      fill="#FACC15"
      fontFamily="'Outfit', system-ui, sans-serif"
      fontWeight="900"
      fontSize="16"
      letterSpacing="-0.4"
    >
      Jazz
    </text>
    <rect x="10" y="39" width="44" height="14" rx="7" fill="url(#jcRed)" />
    <text
      x="32"
      y="49.5"
      textAnchor="middle"
      fill="#FFFFFF"
      fontFamily="'Outfit', system-ui, sans-serif"
      fontWeight="900"
      fontSize="10.5"
      letterSpacing="0.4"
    >
      CASH
    </text>
  </svg>
);

export const BankTransferLogo: React.FC<BrandIconProps> = ({ className = 'w-11 h-11' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`${className} shrink-0 drop-shadow-sm`}
    role="img"
    aria-label="Bank Transfer"
  >
    <defs>
      <linearGradient id="bkBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0F766E" />
        <stop offset="55%" stopColor="#0D5C56" />
        <stop offset="100%" stopColor="#063B37" />
      </linearGradient>
      <linearGradient id="bkGold" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFF099" />
        <stop offset="50%" stopColor="#F5BD2C" />
        <stop offset="100%" stopColor="#B87A00" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#bkBg)" stroke="url(#bkGold)" strokeWidth="2.5" />
    {/* Pediment roof */}
    <polygon points="32,12 12,24 52,24" fill="url(#bkGold)" />
    <circle cx="32" cy="19.5" r="2.2" fill="#063B37" />
    {/* Architrave */}
    <rect x="13" y="25.5" width="38" height="3.5" rx="1.2" fill="#FEF3C7" />
    {/* Four classical columns */}
    <rect x="17" y="30.5" width="4.5" height="15.5" rx="1" fill="#FFFFFF" />
    <rect x="25.5" y="30.5" width="4.5" height="15.5" rx="1" fill="#FFFFFF" />
    <rect x="34" y="30.5" width="4.5" height="15.5" rx="1" fill="#FFFFFF" />
    <rect x="42.5" y="30.5" width="4.5" height="15.5" rx="1" fill="#FFFFFF" />
    {/* Stepped plinth */}
    <rect x="13" y="47" width="38" height="3.5" rx="1" fill="url(#bkGold)" />
    <rect x="10" y="51.5" width="44" height="3.5" rx="1.5" fill="#FEF3C7" />
  </svg>
);

export const PaymentBrandIcon: React.FC<{
  method: MarketPayoutMethod | PaymentMethod;
  className?: string;
}> = ({ method, className = 'w-11 h-11' }) => {
  if (method === 'JazzCash') {
    return <JazzCashLogo className={className} />;
  }
  if (method === 'Bank Transfer') {
    return <BankTransferLogo className={className} />;
  }
  return <EasyPaisaLogo className={className} />;
};
