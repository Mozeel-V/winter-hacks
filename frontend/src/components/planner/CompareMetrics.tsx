import type {Plan} from '../../api/contracts';

export function CompareMetrics({plan}: {plan: Plan}) {
  const baseline = plan.baselineMetrics;
  const proposed = plan.proposedMetrics;
  const delta = Number(proposed.persons || 0) - Number(baseline.persons || 0);
  return (
    <section className="paper-panel" aria-label="Baseline and optimised comparison">
      <div className="section-head">
        <div>
          <span className="eyebrow">Before and after</span>
          <h2>Greedy baseline versus Aashray plan.</h2>
        </div>
        <span className="tag sage">{String(plan.solverStatus || 'UNKNOWN').replaceAll('_', ' ')}</span>
      </div>
      <div className="comparison-ledger">
        <div className="comparison-side">
          <h3>Greedy baseline</h3>
          <div className="comparison-big">
            {String(baseline.persons ?? 0)} <small>people planned</small>
          </div>
          <ul className="comparison-facts">
            <li>
              <span>Groups planned</span>
              <strong>{String(baseline.groups ?? 0)}</strong>
            </li>
            <li>
              <span>Distance proxy</span>
              <strong>{String(baseline.distanceKm ?? 0)} km</strong>
            </li>
            <li>
              <span>Travel time proxy</span>
              <strong>{String(baseline.travelMin ?? 0)} min</strong>
            </li>
            <li>
              <span>Waiting time</span>
              <strong>{String(baseline.waitMin ?? 0)} min</strong>
            </li>
            <li>
              <span>Cold-load proxy</span>
              <strong>{baseline.coldLoad === null || baseline.coldLoad === undefined ? 'Unknown' : String(baseline.coldLoad)}</strong>
            </li>
          </ul>
        </div>
        <div className="comparison-side">
          <h3>Optimised Aashray plan</h3>
          <div className="comparison-big">
            {String(proposed.persons ?? 0)} <small>people planned</small>
          </div>
          <ul className="comparison-facts">
            <li>
              <span>Groups planned</span>
              <strong>{String(proposed.groups ?? 0)}</strong>
            </li>
            <li>
              <span>Distance proxy</span>
              <strong>{String(proposed.distanceKm ?? 0)} km</strong>
            </li>
            <li>
              <span>Travel time proxy</span>
              <strong>{String(proposed.travelMin ?? 0)} min</strong>
            </li>
            <li>
              <span>Waiting time</span>
              <strong>{String(proposed.waitMin ?? 0)} min</strong>
            </li>
            <li>
              <span>Cold-load proxy</span>
              <strong>{proposed.coldLoad === null || proposed.coldLoad === undefined ? 'Unknown' : String(proposed.coldLoad)}</strong>
            </li>
          </ul>
        </div>
      </div>
      <div className="comparison-note">
        <span>
          <strong>{delta >= 0 ? `+${delta}` : delta}</strong> additional people planned on identical inputs. Not
          actual rescues. Distance is a road-factor proxy, not navigation.
        </span>
        <span>
          {String(plan.nodesVisited ?? 0)} nodes · {String(plan.elapsedMs ?? 0)} ms
          {plan.candidateTruncated ? ' · candidate cap applied' : ''}
          {plan.solverStatus === 'TIME_LIMIT' ? ' · stopped at time budget' : ''}
        </span>
      </div>
    </section>
  );
}
