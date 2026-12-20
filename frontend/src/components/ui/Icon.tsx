export type IconName =
  | 'arrowRight'
  | 'calendar'
  | 'check'
  | 'chevronLeft'
  | 'chevronRight'
  | 'clock'
  | 'cloud'
  | 'compass'
  | 'cross'
  | 'heart'
  | 'home'
  | 'info'
  | 'layers'
  | 'map'
  | 'mapPin'
  | 'menu'
  | 'minus'
  | 'people'
  | 'plus'
  | 'refresh'
  | 'route'
  | 'search'
  | 'shelter'
  | 'shield'
  | 'sparkles'
  | 'sun'
  | 'warning'
  | 'wind';

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
};

const paths: Record<IconName, JSX.Element> = {
  arrowRight: (
    <>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <path d="M8 14h2M14 14h2M8 17.5h2M14 17.5h2" />
    </>
  ),
  check: <path d="m5 12.5 4.2 4.2L19 7" />,
  chevronLeft: <path d="m14.5 5-6.5 7 6.5 7" />,
  chevronRight: <path d="m9.5 5 6.5 7-6.5 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </>
  ),
  cloud: (
    <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.8 4.2 4.2 0 0 0 7 18Z" />
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  cross: <path d="m6 6 12 12M18 6 6 18" />,
  heart: (
    <path d="M12 20.2S4 15.4 4 9.6A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.2c0 5.8-8 10.6-8 10.6Z" />
  ),
  home: (
    <>
      <path d="m3 11 9-8 9 8" />
      <path d="M5.5 9.8V20h13V9.8" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.8h.01" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  map: (
    <>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  mapPin: (
    <>
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  minus: <path d="M5 12h14" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20v-1.8A4.7 4.7 0 0 1 8.2 13.5h1.6a4.7 4.7 0 0 1 4.7 4.7V20" />
      <path d="M16 5.3a3 3 0 0 1 0 5.4M17.2 13.8a4.2 4.2 0 0 1 3.3 4.1V20" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: (
    <>
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M6.1 9A7 7 0 0 1 18.8 8L20 12M4 12l1.2 4A7 7 0 0 0 17.9 15" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M8.2 18h3.3a3.5 3.5 0 0 0 0-7H10a3.5 3.5 0 0 1 0-7h5.8" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4.5 4.5" />
    </>
  ),
  shelter: (
    <>
      <path d="m3 11 9-7.5 9 7.5" />
      <path d="M5.5 10V20h13V10" />
      <path d="M9.5 20v-5.5a2.5 2.5 0 0 1 5 0V20" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 19 6v5.5c0 4.5-2.8 7.8-7 9.5-4.2-1.7-7-5-7-9.5V6l7-3Z" />
      <path d="m9 12 2.2 2.2L15.3 10" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
      <path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.5 21 19H3L12 3.5Z" />
      <path d="M12 9.5v4.2M12 16.8h.01" />
    </>
  ),
  wind: (
    <>
      <path d="M3 8h10.2a2.8 2.8 0 1 0-2.4-4.3" />
      <path d="M3 12h15a2.8 2.8 0 1 1-2.4 4.3" />
      <path d="M3 16h6.5" />
    </>
  ),
};

export function Icon({name, size = 18, className, strokeWidth = 1.7}: IconProps) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
