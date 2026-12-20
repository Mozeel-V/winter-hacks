import {useMemo, useState} from 'react';
import {useData} from '../api/queries';
import {ShelterCard} from '../components/shelters/ShelterCard';
import {DelhiMap} from '../components/map/DelhiMap';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import {Icon} from '../components/ui/Icon';
import type {Shelter} from '../api/contracts';
import {formatDate, formatDateTime} from '../lib/time';

type CatalogResponse = {
  items: Shelter[];
  retrievedAt?: string;
  sourceUpdatedAt?: string;
};

function distinctAddress(name: string, address?: string) {
  const normalize = (value?: string) => (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return address && normalize(address) !== normalize(name) ? address : null;
}

export function ShelterDirectory() {
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const data = useData<CatalogResponse>('/catalog/shelters?limit=500');

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (data.data?.items || []).filter(shelter => {
      if (shelter.sourceKind !== 'OFFICIAL_REPORT') return false;
      const haystack = `${shelter.name} ${shelter.address} ${shelter.type || ''} ${shelter.nsCode || ''}`.toLowerCase();
      return !query || haystack.includes(query);
    });
  }, [data.data, q]);

  const selected = rows.find(row => row.shelterId === selectedId) || rows[0] || null;
  const selectedTitle = selected ? (selected.nsCode ? `NS ${selected.nsCode}` : selected.name) : '';
  const selectedAddress = selected
    ? distinctAddress(selectedTitle, selected.address || selected.name)
    : null;
  const pins = rows
    .filter(shelter => shelter.coordinates)
    .map(shelter => ({
      ...(shelter.coordinates as {lat: number; lon: number}),
      id: shelter.shelterId,
      name: shelter.name,
      kind: 'Shelter',
      detail: `Official historical report · ${shelter.status}`,
      status: shelter.status,
    }));

  return (
    <div>
      <header className="discovery-head">
        <div>
          <span className="eyebrow">Shelter discovery · Delhi</span>
          <h1>Find a place that fits tonight.</h1>
          <p>
            Browse official historical shelter reports. Open a card to locate it on the map, check reported capacity
            and understand what is known.
          </p>
        </div>
        <div className="discovery-tools">
          <div className="search-field">
            <Icon name="search" size={17} className="icon" />
            <input
              aria-label="Search shelters"
              placeholder="Search by name, address or NS code"
              value={q}
              onChange={event => setQ(event.target.value)}
            />
          </div>
        </div>
      </header>

      <ErrorState error={data.error} />

      {data.isLoading && !data.data ? (
        <div className="page-shell">
          <LoadingState message="Opening the shelter catalogue…" />
        </div>
      ) : (
        <div className="discovery-layout">
          <section className="listing-pane" aria-label="Shelter listings">
            <div className="row between wrap">
              <p className="muted" style={{margin: 0, fontSize: '0.8rem'}}>
                <strong>{rows.length}</strong> {rows.length === 1 ? 'shelter' : 'shelters'} shown
                {data.data?.retrievedAt ? ` · snapshot ${formatDateTime(data.data.retrievedAt)}` : ''}
              </p>
              {data.data?.sourceUpdatedAt && (
                <small>Report updated {formatDate(data.data.sourceUpdatedAt)}</small>
              )}
            </div>

            {rows.length ? (
              rows.map(shelter => (
                <ShelterCard
                  key={shelter.shelterId}
                  s={shelter}
                  selected={selected?.shelterId === shelter.shelterId}
                  onSelect={() => setSelectedId(shelter.shelterId)}
                />
              ))
            ) : (
              <EmptyState
                title="No shelters match that search."
                message="Try a shorter name or clear the search field."
                action={
                  <button type="button" className="btn" onClick={() => setQ('')}>
                    Clear search
                  </button>
                }
              />
            )}
          </section>

          <aside className="map-pane" aria-label="Shelter map and selection">
            <DelhiMap
              pins={pins}
              selectedName={selected?.name}
              onSelect={pin => {
                if (pin.id) setSelectedId(pin.id);
              }}
              title="Shelter map"
              subtitle="Mapped shelter locations across Delhi"
              showList
            />
            <p className="map-advisory-note">
              Historical occupancy is advisory only. Operational planning uses a separately confirmed intake
              window.
            </p>
            {selected && (
              <section className="paper-panel" style={{padding: '1rem'}}>
                <div className="row between top">
                  <div>
                    <span className="eyebrow no-rule">Selected shelter</span>
                    <h3 style={{marginBottom: '0.25rem'}}>{selectedTitle}</h3>
                  </div>
                </div>
                {selectedAddress && (
                  <p style={{fontSize: '0.8rem', marginBottom: '0.55rem'}}>{selectedAddress}</p>
                )}
                <div className="row wrap">
                  <span className="tag">Reported capacity {selected.capacity ?? 'unknown'}</span>
                  <span className="tag sage">
                    Latest night {selected.latestNightOccupancy ?? 'unknown'}
                  </span>
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
