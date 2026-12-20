import {useState} from 'react';
import {useData, useWrite} from '../api/queries';
import {StatusBadge} from '../components/ui/StatusBadge';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import {Icon} from '../components/ui/Icon';
import type {Row} from '../api/contracts';

const needOptions = ['GENERAL', 'STEP_FREE', 'WHEELCHAIR_SPACE', 'FAMILY_TOGETHER', 'WOMEN_ONLY', 'OTHER_REVIEW'];

export function Requests() {
  const data = useData('/requests');
  const write = useWrite();
  const [size, setSize] = useState(2);
  const [lat, setLat] = useState(28.63);
  const [lon, setLon] = useState(77.22);
  const [urgency, setUrgency] = useState('NORMAL');
  const [need, setNeed] = useState('GENERAL');
  const [consent, setConsent] = useState(false);

  const requests = (data.data?.items || []) as Row[];

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">Request inbox</span>
          <h1>Every report gets a human decision.</h1>
          <p>
            Review fictional outreach reports with consent, party size, needs and confirmed priority. No names,
            phone numbers or medical notes belong here.
          </p>
        </div>
        <span className="tag">{requests.length} reports</span>
      </div>
      <ErrorState error={data.error} />
      {data.isLoading && !data.data ? (
        <LoadingState message="Opening the request inbox…" />
      ) : (
        <div className="workspace-grid wide-left">
          <section aria-label="Assistance requests">
            {requests.length ? (
              <div className="inbox-list">
                {requests.map(request => (
                  <article className="request-card" key={String(request.requestId)}>
                    <div className="request-card-head">
                      <div>
                        <span className="request-id">Request {String(request.requestId)}</span>
                        <div className="request-size">{String(request.partySize)} people</div>
                      </div>
                      <StatusBadge value={String(request.state)} />
                    </div>
                    <div className="request-facts">
                      <span className="tag clay">
                        <Icon name="clock" size={12} /> {String(request.urgency)} priority
                      </span>
                      {(request.needTags || []).map((tag: string) => (
                        <span className="tag" key={tag}>
                          {tag.replaceAll('_', ' ')}
                        </span>
                      ))}
                      <span className={`tag ${request.consent ? 'sage' : ''}`}>
                        {request.consent ? 'Consent confirmed' : 'Consent not confirmed'}
                      </span>
                    </div>
                    <p style={{margin: 0, fontSize: '0.78rem'}}>
                      Approximate location {Number(request.location?.lat).toFixed(3)},{' '}
                      {Number(request.location?.lon).toFixed(3)} · created {String(request.createdAt || '—')}
                    </p>
                    <div className="actions">
                      {request.state === 'REPORTED' && (
                        <button
                          type="button"
                          className="btn btn-small"
                          disabled={write.isPending}
                          onClick={() => {
                            if (confirm('Confirm fictional group consent and priority?')) {
                              write.mutate({
                                path: `/requests/${request.requestId}/verify`,
                                body: {
                                  expectedVersion: request.version,
                                  consentConfirmed: true,
                                  confirmedUrgency: request.urgency,
                                },
                              });
                            }
                          }}
                        >
                          Verify report
                        </button>
                      )}
                      {['REPORTED', 'VERIFIED'].includes(String(request.state)) && (
                        <button
                          type="button"
                          className="btn btn-small btn-secondary"
                          disabled={write.isPending}
                          onClick={() => {
                            if (confirm('Close this synthetic request as withdrawn?')) {
                              write.mutate({
                                path: `/requests/${request.requestId}/close`,
                                body: {
                                  expectedVersion: request.version,
                                  reasonCode: 'WITHDRAWN',
                                },
                              });
                            }
                          }}
                        >
                          Close
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="The inbox is quiet."
                message="Create a fictional report to test the coordinator workflow."
              />
            )}
            <ErrorState error={write.error} />
          </section>

          <aside className="form-panel">
            <span className="eyebrow no-rule">New synthetic report</span>
            <h2>Add a fictional group</h2>
            <p className="form-note">Fictional requests only. Do not enter real beneficiary information.</p>
            <form
              className="stack"
              onSubmit={event => {
                event.preventDefault();
                write.mutate({
                  path: '/requests',
                  body: {partySize: size, location: {lat, lon}, needTags: [need], urgency, consent},
                });
              }}
            >
              <div className="formgrid">
                <label>
                  Group size
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={size}
                    onChange={event => setSize(Number(event.target.value))}
                  />
                </label>
                <label>
                  Priority
                  <select value={urgency} onChange={event => setUrgency(event.target.value)}>
                    {['HIGH', 'NORMAL', 'LOW'].map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Latitude
                  <input
                    type="number"
                    step="0.001"
                    value={lat}
                    onChange={event => setLat(Number(event.target.value))}
                  />
                </label>
                <label>
                  Longitude
                  <input
                    type="number"
                    step="0.001"
                    value={lon}
                    onChange={event => setLon(Number(event.target.value))}
                  />
                </label>
                <label className="wide">
                  Accommodation need
                  <select value={need} onChange={event => setNeed(event.target.value)}>
                    {needOptions.map(value => (
                      <option key={value} value={value}>
                        {value.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={event => setConsent(event.target.checked)}
                />
                Synthetic consent recorded for this fictional report
              </label>
              <button type="submit" disabled={write.isPending}>
                {write.isPending ? 'Saving…' : 'Create report'}
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
