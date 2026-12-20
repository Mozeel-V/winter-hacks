const good = new Set(['OPEN', 'VERIFIED', 'AVAILABLE', 'ARRIVED', 'ACTIVE']);
const warn = new Set(['PAUSED', 'CLOSED', 'CANCELLED', 'WITHDRAWN']);
const urgent = new Set(['REPORTED', 'PICKED_UP']);
const info = new Set(['HELD', 'ACCEPTED', 'EN_ROUTE', 'RESERVED']);

export function StatusBadge({value}: {value: string}) {
  const tone = good.has(value)
    ? 'good'
    : urgent.has(value)
      ? 'urgent'
      : warn.has(value)
        ? 'warn'
        : info.has(value)
          ? 'info'
          : '';
  return <span className={`status-chip ${tone}`}>{value?.replaceAll('_', ' ') || 'Unknown'}</span>;
}
