import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useData, useWrite} from '../api/queries';
import type {Plan, Row, Shelter} from '../api/contracts';
import {CompareMetrics} from '../components/planner/CompareMetrics';
import {AssignmentTable} from '../components/planner/AssignmentTable';
import {RouteScene} from '../components/planner/RouteScene';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {Icon} from '../components/ui/Icon';

export function Planner() {
  const requestsQuery = useData('/requests');
  const dashboardQuery = useData('/dashboard');
  const catalogQuery = useData('/catalog/shelters?limit=500');
  const requestWrite = useWrite();
  const approveWrite = useWrite();
  const [chosen, setChosen] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ack, setAck] = useState(false);

  const verifiedRequests = ((requestsQuery.data?.items || []) as Row[]).filter(
    request => request.state === 'VERIFIED',
  );
  const dashboard = dashboardQuery.data;
  const allRequests = (dashboard?.requests || requestsQuery.data?.items || []) as Row[];
  const allVolunteers = (dashboard?.volunteers || []) as Row[];
  const shelters = (catalogQuery.data?.items || []) as Shelter[];

  const toggle = (requestId: string) => {
    setChosen(current =>
      current.includes(requestId) ? current.filter(id => id !== requestId) : [...current, requestId],
    );
  };

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">Optimisation · compare and approve</span>
          <h1>Compare a careful plan with the nearest-shelter baseline.</h1>
          <p>
            Both algorithms use the same verified requests, confirmed intake windows, volunteer shifts and
            forecast. Review the routes, unassigned reasons and estimate limits before approving anything.
          </p>
        </div>
        <Link className="btn btn-secondary btn-small" to="/intakes">
          <Icon name="shelter" size={14} /> Review intake
        </Link>
      </div>

      <div className="planner-top">
        <section className="form-panel">
          <div className="section-head" style={{marginBottom: '0.75rem'}}>
            <div>
              <span className="eyebrow no-rule">Verified requests</span>
              <h2 style={{marginBottom: '0.2rem'}}>Choose groups to include.</h2>
              <p className="form-note">
                Leave all unchecked to optimise every verified group. Up to 12 verified groups can enter a plan.
              </p>
            </div>
            {verifiedRequests.length > 0 && (
              <button
                type="button"
                className="btn btn-small btn-secondary"
                onClick={() => setChosen(chosen.length === verifiedRequests.length ? [] : verifiedRequests.map(r => String(r.requestId)))}
              >
                {chosen.length === verifiedRequests.length ? 'Clear selection' : 'Select all verified'}
              </button>
            )}
          </div>

          {verifiedRequests.length ? (
            <div className="request-picker">
              {verifiedRequests.map(request => {
                const id = String(request.requestId);
                const selected = chosen.includes(id);
                return (
                  <label key={id} className={`picker-row ${selected ? 'selected' : ''}`}>
                    <span className="picker-main">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggle(id)}
                      />
                      <span>
                        <strong>{id.slice(0, 18)}</strong>
                        <small>
                          {String(request.partySize)} people · {(request.needTags || []).join(', ')} · {String(request.urgency)} priority
                        </small>
                      </span>
                    </span>
                    <span className="tag">{String(request.urgency)}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No verified groups are waiting."
              message="Verify a report in the request inbox, then come back to compare plans."
              action={
                <Link className="btn btn-small" to="/requests">
                  Open requests
                </Link>
              }
            />
          )}

          <div className="actions">
            <button
              type="button"
              disabled={requestWrite.isPending || !verifiedRequests.length}
              onClick={() => {
                setAck(false);
                setPlan(null);
                approveWrite.reset();
                requestWrite.mutate(
                  {
                    path: '/plans',
                    body: chosen.length ? {requestIds: chosen} : {},
                  },
                  {
                    onSuccess: data => setPlan(data as Plan),
                  },
                );
              }}
            >
              {requestWrite.isPending
                ? 'Comparing routes…'
                : chosen.length
                  ? `Optimise ${chosen.length} selected`
                  : 'Optimise all verified'}
            </button>
            <span className="muted" style={{fontSize: '0.76rem'}}>
              Planning uses proxy travel and cold-load estimates, not live navigation.
            </span>
          </div>
          <ErrorState error={requestWrite.error || requestsQuery.error || dashboardQuery.error || catalogQuery.error} />
        </section>

        <aside className="paper-panel">
          <span className="eyebrow no-rule">What the planner checks</span>
          <h2>Hard limits stay hard.</h2>
          <ul className="ops-stat-list" style={{marginTop: '0.9rem'}}>
            <li>
              <span>Confirmed intake place for the whole party</span>
              <strong>required</strong>
            </li>
            <li>
              <span>Matches need tags and step-free eligibility</span>
              <strong>required</strong>
            </li>
            <li>
              <span>Volunteer seats and training coverage</span>
              <strong>required</strong>
            </li>
            <li>
              <span>Shift window, return time and daily limit</span>
              <strong>required</strong>
            </li>
            <li>
              <span>Future 90-minute grid slot</span>
              <strong>required</strong>
            </li>
          </ul>
          <p className="notice" style={{marginTop: '1rem', marginBottom: 0}}>
            A group is never split. Existing reserved shifts and active missions stay fixed. The optimiser stops
            after a bounded time budget and labels the retained candidate set honestly.
          </p>
        </aside>
      </div>

      {plan && (
        <div className="planner-stage">
          <div className="workspace-grid">
            <RouteScene
              assignments={(plan.baselineAssignments || []) as Row[]}
              requests={allRequests}
              shelters={shelters}
              volunteers={allVolunteers}
              title="Before"
              subtitle="Greedy baseline routes"
            />
            <RouteScene
              assignments={plan.assignments || []}
              requests={allRequests}
              shelters={shelters}
              volunteers={allVolunteers}
              title="After"
              subtitle="Aashray optimised routes"
            />
          </div>

          <CompareMetrics plan={plan} />

          <div className="workspace-grid wide-left">
            <section className="paper-panel">
              <div className="section-head">
                <div>
                  <span className="eyebrow no-rule">Proposed assignments</span>
                  <h2>Who goes where, with whom.</h2>
                </div>
                <span className="tag sage">{(plan.assignments || []).length} routes</span>
              </div>
              {(plan.assignments || []).length ? (
                <AssignmentTable items={plan.assignments || []} />
              ) : (
                <EmptyState
                  title="No feasible assignments in this preview."
                  message="Review unassigned reasons and confirm that intake, shifts and eligibility line up."
                />
              )}

              {(plan.unassigned || []).length > 0 && (
                <>
                  <h3 style={{marginTop: '1.25rem'}}>Unassigned groups</h3>
                  <div className="unassigned-list">
                    {(plan.unassigned || []).map(item => (
                      <div className="unassigned-item" key={String(item.requestId)}>
                        <strong>
                          {String(item.requestId)} · {String(item.partySize)} people
                        </strong>
                        <span>{(item.reasonCodes || []).join(', ').replaceAll('_', ' ')}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="paper-panel stack">
              <div>
                <span className="eyebrow no-rule">Human approval</span>
                <h2>Commit this plan atomically.</h2>
                <p>
                  Approving reserves confirmed intake places, volunteer shifts and requests in one conditional
                  transaction. If anything changed since the preview, the server returns a stale-plan conflict and
                  nothing is partially committed.
                </p>
              </div>
              <div className="approve-box">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ack}
                    onChange={event => setAck(event.target.checked)}
                  />
                  I acknowledge estimated routes, weather limitations and fictional operations.
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={!ack || !plan.assignments?.length || approveWrite.isPending || approveWrite.isSuccess}
                  onClick={() =>
                    approveWrite.mutate(
                      {
                        path: `/plans/${plan.planId}/approve`,
                        body: {
                          expectedEpoch: plan.epoch,
                          acknowledgedEstimates: true,
                          acknowledgedWeatherUnknown: true,
                        },
                      },
                      {
                        onError: () => {
                          setPlan(null);
                          requestsQuery.refetch();
                          dashboardQuery.refetch();
                        },
                      },
                    )
                  }
                >
                  {approveWrite.isPending ? 'Committing plan…' : 'Approve atomically'}
                </button>
                <p>
                  Preview valid until{' '}
                  {new Date(plan.validUntil).toLocaleTimeString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}{' '}
                  IST
                </p>
              </div>
              <ErrorState error={approveWrite.error} />
              {approveWrite.isSuccess && (
                <div className="notice">
                  Plan committed. <Link to="/missions">Open the mission board</Link> or return to the{' '}
                  <Link to="/dashboard">overview</Link>.
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
