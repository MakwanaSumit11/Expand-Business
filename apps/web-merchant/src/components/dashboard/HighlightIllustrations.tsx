export function SalesCoinIllustration() {
  return (
    <svg
      width="86"
      height="74"
      viewBox="0 0 86 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="coinRim" x1="12" y1="10" x2="72" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="55%" stopColor="#E68A3E" />
          <stop offset="100%" stopColor="#C2641E" />
        </linearGradient>
        <linearGradient id="coinFace" x1="20" y1="16" x2="66" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="60%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <ellipse cx="47" cy="44" rx="31" ry="30" transform="rotate(-14 47 44)" fill="url(#coinRim)" />
      <ellipse cx="52" cy="43" rx="26" ry="25" transform="rotate(-14 52 43)" fill="url(#coinFace)" />
      <ellipse
        cx="52"
        cy="43"
        rx="21"
        ry="20"
        transform="rotate(-14 52 43)"
        stroke="#FDE68A"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <text
        x="52"
        y="51"
        textAnchor="middle"
        fill="#FEF3C7"
        fillOpacity="0.88"
        fontSize="24"
        fontWeight="700"
        transform="rotate(-14 52 43)"
      >
        ₹
      </text>
    </svg>
  );
}

export function OrdersBagIllustration() {
  return (
    <svg
      width="84"
      height="74"
      viewBox="0 0 84 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bagFront" x1="24" y1="22" x2="70" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="55%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id="bagSide" x1="16" y1="26" x2="28" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>
      </defs>
      {/* Back handle */}
      <path
        d="M36 27C36 16 52 14 54 24"
        stroke="#94A3B8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Left fold */}
      <path d="M18 28L26 24L29 74H18L18 28Z" fill="url(#bagSide)" />
      {/* Front panel */}
      <path d="M26 24L68 18L73 74H27L26 24Z" fill="url(#bagFront)" />
      {/* Top rim */}
      <path d="M26 24L68 18L61 15L20 21L26 24Z" fill="#7C2D12" fillOpacity="0.45" />
      {/* Front handle */}
      <path
        d="M41 29C41 18 57 16 59 26"
        stroke="#E2E8F0"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CustomersAvatarIllustration() {
  return (
    <svg
      width="84"
      height="74"
      viewBox="0 0 84 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="shirtGrad" x1="30" y1="45" x2="72" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="60%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id="faceGrad" cx="48" cy="24" r="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE2C8" />
          <stop offset="70%" stopColor="#E6B89C" />
          <stop offset="100%" stopColor="#C48B6E" />
        </radialGradient>
      </defs>
      {/* Shoulders */}
      <path
        d="M27 74C27 56 36 47 50 47C64 47 73 56 73 74H27Z"
        fill="url(#shirtGrad)"
      />
      {/* Neck shadow */}
      <ellipse cx="50" cy="48" rx="6" ry="3" fill="#78350F" fillOpacity="0.35" />
      {/* Head */}
      <circle cx="50" cy="28" r="15" fill="url(#faceGrad)" />
      {/* Hair */}
      <path
        d="M35 27C35 16 42 10 51 10C60 10 65 17 65 26C62 21 57 19 50 19C43 19 38 22 35 27Z"
        fill="#4A2511"
      />
      <ellipse cx="50" cy="14" rx="12" ry="6" fill="#5C2E14" />
    </svg>
  );
}

export function RewardsGiftIllustration() {
  return (
    <svg
      width="88"
      height="74"
      viewBox="0 0 88 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="boxFront" x1="30" y1="30" x2="76" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id="boxSide" x1="20" y1="32" x2="36" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
      </defs>
      {/* Left face */}
      <path d="M23 32L40 38L43 74H26L23 32Z" fill="url(#boxSide)" />
      {/* Front face */}
      <path d="M40 38L76 26L78 74H43L40 38Z" fill="url(#boxFront)" />
      {/* Lid */}
      <path d="M20 26L58 15L79 22L40 34L20 26Z" fill="#F87171" />
      <path d="M20 26L40 34L40 40L21 32L20 26Z" fill="#991B1B" />
      <path d="M40 34L79 22L79 28L40 40V34Z" fill="#DC2626" />
      {/* Vertical ribbons */}
      <path d="M30 35L35 37L37 74H32L30 35Z" fill="#312E81" />
      <path d="M56 33L62 31L64 74H58L56 33Z" fill="#3730A3" />
      {/* Bow */}
      <path
        d="M46 21C40 12 31 15 35 22C38 26 45 24 46 21Z"
        fill="#4338CA"
      />
      <path
        d="M48 21C53 11 63 13 59 20C56 24 49 23 48 21Z"
        fill="#312E81"
      />
      <circle cx="47" cy="21" r="3.5" fill="#1E1B4B" />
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
