export function BrandMark({size = 46}: {size?: number}) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Aashray heart and home mark"
    >
      <path
        d="M7 30 32 9l25 21"
        fill="none"
        stroke="#A84D2D"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 30v23h40V30"
        fill="none"
        stroke="#A84D2D"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 46.5s-11-6.7-11-14.1a5.2 5.2 0 0 1 9.8-2.5l1.2 2 1.2-2a5.2 5.2 0 0 1 9.8 2.5c0 7.4-11 14.1-11 14.1Z"
        fill="#A84D2D"
      />
    </svg>
  );
}
