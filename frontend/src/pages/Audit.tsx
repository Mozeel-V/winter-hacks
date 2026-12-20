import {useData} from '../api/queries';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import type {Row} from '../api/contracts';
import {ist} from '../lib/time';

export function Audit() {
  const data = useData('/audit');
  const items = [...((data.data?.items || []) as Row[])].reverse();
  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">Audit trail</span>
          <h1>Every decision, in order.</h1>
          <p>
            A redacted timeline of workspace actions. Events record who acted and which entity changed, without
            storing beneficiary locations or full request bodies.
          </p>
        </div>
      </div>
      <ErrorState error={data.error} />
      {data.isLoading && !data.data ? (
        <LoadingState message="Reading the audit trail…" />
      ) : items.length ? (
        <section className="paper-panel">
          <ol className="audit-stream">
            {items.map(item => (
              <li className="audit-item" key={String(item.eventId)}>
                <span className="audit-time">{ist(String(item.at))}</span>
                <div>
                  <div className="audit-action">{String(item.action)}</div>
                  <div className="audit-meta">
                    {String(item.entityType)} · {String(item.entityId)} · actor {String(item.actorSub)}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <EmptyState title="No events yet." message="Workspace actions will appear here as the team works." />
      )}
    </div>
  );
}
