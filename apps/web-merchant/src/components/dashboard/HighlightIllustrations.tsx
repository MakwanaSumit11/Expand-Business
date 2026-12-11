export function SalesCoinIllustration() {
  return (
    <svg
      width="94"
      height="82"
      viewBox="0 0 94 82"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="coinGlow" cx="55%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="coinRim" x1="16" y1="12" x2="78" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="coinFace" x1="22" y1="18" x2="72" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="56" cy="48" r="34" fill="url(#coinGlow)" />
      {/* Back coin */}
      <ellipse cx="43" cy="50" rx="24" ry="23" transform="rotate(-18 43 50)" fill="#D97706" fillOpacity="0.45" />
      {/* Front coin */}
      <ellipse cx="53" cy="47" rx="29" ry="28" transform="rotate(-12 53 47)" fill="url(#coinRim)" />
      <ellipse cx="57" cy="46" rx="24" ry="23" transform="rotate(-12 57 46)" fill="url(#coinFace)" />
      <ellipse
        cx="57"
        cy="46"
        rx="19.5"
        ry="18.5"
        transform="rotate(-12 57 46)"
        stroke="#FEF9C3"
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />
      <text
        x="57"
        y="54"
        textAnchor="middle"
        fill="#78350F"
        fillOpacity="0.75"
        fontSize="23"
        fontWeight="800"
        transform="rotate(-12 57 46)"
      >
        ₹
      </text>
      {/* Sparkles */}
      <path d="M26 22L28 17L30 22L35 24L30 26L28 31L26 26L21 24L26 22Z" fill="#F59E0B" fillOpacity="0.75" />
      <circle cx="80" cy="20" r="2.5" fill="#FBBF24" />
    </svg>
  );
}

export function OrdersBagIllustration() {
  return (
    <svg
      width="92"
      height="82"
      viewBox="0 0 92 82"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-2"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="bagGlow" cx="55%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#EC4899" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bagFront" x1="26" y1="22" x2="76" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#BE185D" />
        </linearGradient>
        <linearGradient id="bagSide" x1="18" y1="28" x2="32" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#9D174D" />
        </linearGradient>
      </defs>
      <circle cx="52" cy="50" r="32" fill="url(#bagGlow)" />
      {/* Receipt peek */}
      <rect x="44" y="13" width="20" height="22" rx="2.5" transform="rotate(8 44 13)" fill="#FFFFFF" stroke="#FBCFE8" strokeWidth="1.2" />
      <line x1="48" y1="19" x2="58" y2="20" stroke="#F472B6" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="47" y1="23" x2="55" y2="24" stroke="#FBCFE8" strokeWidth="1.5" strokeLinecap="round" />
      {/* Back handle */}
      <path d="M37 29C37 18 53 16 55 26" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
      {/* Left fold */}
      <path d="M20 31L29 26L33 80H21L20 31Z" fill="url(#bagSide)" />
      {/* Front panel */}
      <path d="M29 26L73 20L78 80H31L29 26Z" fill="url(#bagFront)" />
      <path d="M29 26L73 20L66 17L23 23L29 26Z" fill="#831843" fillOpacity="0.35" />
      {/* Checkmark emblem on bag */}
      <circle cx="53" cy="52" r="10" fill="#FFFFFF" fillOpacity="0.22" />
      <path d="M49 52L52 55L58 49" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Front handle */}
      <path d="M42 31C42 20 58 18 60 28" stroke="#FFFFFF" strokeWidth="2.75" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.2" fill="#F472B6" fillOpacity="0.8" />
    </svg>
  );
}

export function CustomersAvatarIllustration() {
  return (
    <svg
      width="94"
      height="82"
      viewBox="0 0 94 82"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-2"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="custGlow" cx="55%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="shirtFront" x1="34" y1="48" x2="78" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <radialGradient id="faceGrad" cx="55" cy="27" r="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE5D0" />
          <stop offset="70%" stopColor="#F1C2A5" />
          <stop offset="100%" stopColor="#D39675" />
        </radialGradient>
      </defs>
      <circle cx="56" cy="48" r="32" fill="url(#custGlow)" />
      {/* Secondary guest silhouette */}
      <circle cx="30" cy="37" r="9.5" fill="#BAE6FD" />
      <path d="M16 78C16 64 22 57 30 57C38 57 44 64 44 78H16Z" fill="#7DD3FC" />
      {/* Main guest */}
      <path d="M33 80C33 61 42 51 57 51C72 51 81 61 81 80H33Z" fill="url(#shirtFront)" />
      <ellipse cx="57" cy="52" rx="6" ry="3" fill="#075985" fillOpacity="0.25" />
      <circle cx="57" cy="32" r="14.5" fill="url(#faceGrad)" />
      <path
        d="M42.5 31C42.5 20 49 14 58 14C67 14 71.5 21 71.5 30C68.5 25 63.5 23 57 23C50.5 23 45.5 26 42.5 31Z"
        fill="#3B2314"
      />
      {/* Friendly heart/star badge */}
      <circle cx="77" cy="24" r="7" fill="#FFFFFF" />
      <path d="M77 20.5L78.1 22.8L80.6 23.1L78.8 24.9L79.2 27.4L77 26.2L74.8 27.4L75.2 24.9L73.4 23.1L75.9 22.8L77 20.5Z" fill="#F59E0B" />
    </svg>
  );
}

export function RewardsGiftIllustration() {
  return (
    <svg
      width="96"
      height="82"
      viewBox="0 0 96 82"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-3"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="giftGlow" cx="55%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="boxFront" x1="34" y1="34" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id="boxSide" x1="22" y1="36" x2="38" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
      </defs>
      <circle cx="54" cy="48" r="33" fill="url(#giftGlow)" />
      {/* Left face */}
      <path d="M25 36L43 42L46 80H28L25 36Z" fill="url(#boxSide)" />
      {/* Front face */}
      <path d="M43 42L80 30L82 80H46L43 42Z" fill="url(#boxFront)" />
      {/* Lid */}
      <path d="M22 30L61 18L83 25L43 38L22 30Z" fill="#C4B5FD" />
      <path d="M22 30L43 38L43 44L23 36L22 30Z" fill="#6D28D9" />
      <path d="M43 38L83 25L83 31L43 44V38Z" fill="#7C3AED" />
      {/* Gold ribbons */}
      <path d="M33 39L38 41L40 80H35L33 39Z" fill="#FBBF24" />
      <path d="M60 36L66 34L68 80H62L60 36Z" fill="#F59E0B" />
      {/* Bow */}
      <path d="M49 24C43 14 33 17 37 25C40 29 48 27 49 24Z" fill="#FCD34D" />
      <path d="M51 24C56 13 67 16 63 23C60 27 52 26 51 24Z" fill="#F59E0B" />
      <circle cx="50" cy="24" r="3.8" fill="#D97706" />
      {/* Sparkles */}
      <path d="M22 18L23.5 14L25 18L29 19.5L25 21L23.5 25L22 21L18 19.5L22 18Z" fill="#A855F7" fillOpacity="0.7" />
      <circle cx="84" cy="17" r="2.2" fill="#FBBF24" />
    </svg>
  );
}

export function BusinessHoursMiniCardIcon() {
  return (
    <div className="flex h-10 w-12 shrink-0 flex-col justify-center rounded-md border border-amber-200 bg-white px-1.5 py-1 shadow-xs">
      <div className="mb-1 flex items-center justify-between">
        <span className="h-1 w-3 rounded-full bg-amber-300" />
        <span className="h-1 w-3 rounded-full bg-amber-200" />
      </div>
      <div className="grid grid-cols-2 gap-1 text-[6px] font-semibold text-slate-500">
        <span>9:00</span>
        <span>10:00</span>
        <span>11:00</span>
        <span>8:00</span>
      </div>
    </div>
  );
}

export function CreditChannelIcon({
  channel,
}: {
  channel: "SMS" | "EMAIL" | "WHATSAPP_UTILITY" | "WHATSAPP_MARKETING";
}) {
  if (channel === "SMS") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.5" y="3.5" width="15" height="11" rx="2.5" stroke="#2563EB" strokeWidth="1.6" />
        <path d="M6.5 14.5V17.5L10 14.5" stroke="#2563EB" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="7" cy="9" r="1" fill="#2563EB" />
        <circle cx="10" cy="9" r="1" fill="#2563EB" />
        <circle cx="13" cy="9" r="1" fill="#2563EB" />
      </svg>
    );
  }
  if (channel === "EMAIL") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="#EA580C" strokeWidth="1.6" />
        <path d="M3.5 6L10 10.75L16.5 6" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  const color = channel === "WHATSAPP_UTILITY" ? "#16A34A" : "#EC4899";
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.5C5.86 2.5 2.5 5.86 2.5 10C2.5 11.43 2.9 12.76 3.6 13.9L2.7 17.3L6.2 16.42C7.31 17.07 8.61 17.5 10 17.5C14.14 17.5 17.5 14.14 17.5 10C17.5 5.86 14.14 2.5 10 2.5Z"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7.7 7.6C7.55 7.28 7.35 7.28 7.15 7.28C6.98 7.28 6.8 7.35 6.65 7.52C6.45 7.75 6 8.18 6 9.05C6 9.92 6.63 10.76 6.72 10.88C6.81 11 7.95 12.82 9.75 13.52C11.25 14.1 11.55 13.98 11.88 13.95C12.22 13.92 12.95 13.5 13.1 13.06C13.25 12.62 13.25 12.25 13.2 12.17C13.15 12.09 13.03 12.04 12.84 11.95C12.66 11.86 11.75 11.42 11.58 11.36C11.42 11.3 11.29 11.27 11.17 11.45C11.05 11.63 10.7 12.04 10.59 12.16C10.48 12.28 10.37 12.3 10.19 12.21C10.01 12.12 9.42 11.93 8.73 11.32C8.19 10.84 7.83 10.25 7.72 10.07C7.61 9.89 7.71 9.79 7.8 9.7C7.88 9.62 7.98 9.49 8.07 9.38C8.16 9.27 8.19 9.19 8.25 9.07C8.31 8.95 8.28 8.84 8.23 8.75C8.18 8.66 7.83 7.88 7.7 7.6Z"
        fill={color}
      />
    </svg>
  );
}
