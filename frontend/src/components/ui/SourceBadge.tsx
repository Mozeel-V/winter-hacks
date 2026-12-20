const labels: Record<string, string> = {
  SYNTHETIC: 'Synthetic pilot',
  OFFICIAL_REPORT: 'Official report',
  FORECAST: 'Open-Meteo forecast',
};

export function SourceBadge({kind}: {kind: string}) {
  return <span className="source-chip">{labels[kind] || kind || 'Unknown source'}</span>;
}
