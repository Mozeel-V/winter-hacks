import {useMemo, useState} from 'react';
import {useData, useWrite} from '../api/queries';
import {useAuth} from '../auth/AuthProvider';
import {MissionStepper} from '../components/missions/MissionStepper';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import {StatusBadge} from '../components/ui/StatusBadge';
import {Icon} from '../components/ui/Icon';
import type {Mission} from '../api/contracts';
import {ist} from '../lib/time';

const columns: Array<{state: string; title: string; helper: string}> = [
  {state: 'HELD', title: 'Held', helper: 'Ready to accept'},
  {state: 'ACCEPTED', title: 'Accepted', helper: 'Preparing to leave'},
  {state: 'EN_ROUTE', title: 'En route', helper: 'Moving to pickup'},
  {state: 'PICKED_UP', title: 'Picked up', helper: 'Escalate, never cancel'},
  {state: 'ARRIVED', title: 'Arrived', helper: 'Quota stays consumed'},
  {state: 'CANCELLED', title: 'Cancelled', helper: 'Released safely'},
];

const nextStage: Record<string, {action: string; state: string}> = {
  HELD: {action: 'ACCEPT', state: 'ACCEPTED'},
  ACCEPTED: {action: 'DEPART', state: 'EN_ROUTE'},
  EN_ROUTE: {action: 'PICKUP', state: 'PICKED_UP'},
  PICKED_UP: {action: 'ARRIVE', state: 'ARRIVED'},
};

const actionLabels: Record<string, string> = {
  ACCEPT: 'Accept mission',
  DEPART: 'Depart',
  PICKUP: 'Confirm pickup',
  ARRIVE: 'Acknowledge arrival',
  CANCEL: 'Cancel safely',
  ESCALATE: 'Escalate',
  CLEAR_ATTENTION: 'Clear attention',
};

export function Missions() {
  const query = useData('/missions');
  const write = useWrite();
  const {me} = useAuth();
  const [draggingId, setDraggingId] = useState('');
  const [dragOver, setDragOver] = useState('');
  const missions = (query.data?.items || []) as Mission[];

  const roles = me?.roles || [];
  const coordinator = roles.includes('COORDINATOR');
  const operator = roles.includes('OPERATOR');

  const actionsFor = (mission: Mission) => {
    const volunteer = roles.includes('VOLUNTEER') && me?.sub === mission.volunteerId;
    const actions: string[] = [];
    if (volunteer) {
      const next = nextStage[mission.state];
      if (next && next.action !== 'ARRIVE') actions.push(next.action);
    }
    if ((coordinator || operator) && mission.state === 'PICKED_UP') actions.push('ARRIVE');
    if (coordinator && ['HELD', 'ACCEPTED', 'EN_ROUTE'].includes(mission.state)) actions.push('CANCEL');
    if (!['ARRIVED', 'CANCELLED'].includes(mission.state)) {
      actions.push('ESCALATE');
      if (coordinator && mission.attentionReason) actions.push('CLEAR_ATTENTION');
    }
    return actions;
  };

  const transition = (mission: Mission, action: string) => {
    const needsConfirm = ['PICKUP', 'ARRIVE', 'CANCEL', 'ESCALATE', 'CLEAR_ATTENTION'].includes(action);
    if (needsConfirm) {
      const prompt = `Confirm ${action.replaceAll('_', ' ').toLowerCase()} for this fictional mission?`;
      if (!confirm(prompt)) return;
    }
    write.mutate({
      path: `/missions/${mission.missionId}/transition`,
      body: {
        expectedVersion: mission.version,
        action,
        consentConfirmed: true,
        safeStopConfirmed: true,
        reasonCode: 'DEMO_CONFIRMATION',
      },
    });
  };

  const byState = useMemo(() => {
    const grouped = new Map<string, Mission[]>();
    for (const column of columns) grouped.set(column.state, []);
    for (const mission of missions) {
      if (!grouped.has(mission.state)) grouped.set(mission.state, []);
      grouped.get(mission.state)!.push(mission);
    }
    return grouped;
  }, [missions]);

  const draggingMission = missions.find(mission => mission.missionId === draggingId);
  const draggingStage = draggingMission ? nextStage[draggingMission.state] : undefined;
  const draggingAllowed =
    draggingMission &&
    draggingStage &&
    actionsFor(draggingMission).includes(draggingStage.action) &&
    !(draggingMission.attentionReason && ['DEPART', 'PICKUP'].includes(draggingStage.action));

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">Mission board · status timelines</span>
          <h1>Keep every pickup moving safely.</h1>
          <p>
            Drag a card into its next stage when your role allows, or use the action buttons. Cancel is only
            available before pickup with a safe-stop confirmation. After pickup, escalate for human coordination.
          </p>
        </div>
        <div className="actions">
          <span className="tag sage">
            <Icon name="compass" size={13} /> {missions.length} missions
          </span>
          <button type="button" className="btn btn-small btn-secondary" onClick={() => query.refetch()}>
            <Icon name="refresh" size={14} /> Refresh board
          </button>
        </div>
      </div>

      <ErrorState error={query.error || write.error} />
      {query.isLoading && !query.data ? (
        <LoadingState message="Loading mission board…" />
      ) : missions.length ? (
        <div className="kanban-shell">
          <div className="notice">
            Drag a mission card to its next column when the action is available for your role. Pickup and arrival
            still ask for confirmation so a status change is never silent.
          </div>
          <div className="kanban-board">
            {columns.map(column => {
              const items = byState.get(column.state) || [];
              const canDrop =
                Boolean(draggingAllowed) &&
                draggingStage?.state === column.state &&
                draggingMission?.state !== column.state;
              return (
                <section
                  className={`kanban-column ${dragOver === column.state ? 'drop-ready' : ''}`}
                  key={column.state}
                  aria-label={`${column.title} missions`}
                  onDragOver={event => {
                    if (!canDrop) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDragOver(column.state);
                  }}
                  onDragLeave={() => setDragOver(current => (current === column.state ? '' : current))}
                  onDrop={event => {
                    if (!canDrop || !draggingMission || !draggingStage) return;
                    event.preventDefault();
                    setDragOver('');
                    transition(draggingMission, draggingStage.action);
                  }}
                >
                  <div className="kanban-column-head">
                    <div>
                      <h2>{column.title}</h2>
                      <small style={{fontSize: '0.68rem'}}>{column.helper}</small>
                    </div>
                    <span className="kanban-count">{items.length}</span>
                  </div>
                  {items.length ? (
                    <div className="kanban-stack">
                      {items.map(mission => {
                        const actions = actionsFor(mission);
                        const stage = nextStage[mission.state];
                        const blockedByAttention =
                          Boolean(mission.attentionReason) &&
                          ['DEPART', 'PICKUP'].includes(stage?.action || '');
                        const canDrag =
                          Boolean(stage) &&
                          actions.includes(stage.action) &&
                          !blockedByAttention &&
                          !write.isPending;
                        return (
                          <article
                            key={mission.missionId}
                            className={`mission-card ${draggingId === mission.missionId ? 'dragging' : ''}`}
                            draggable={canDrag}
                            onDragStart={event => {
                              if (!canDrag || !stage) {
                                event.preventDefault();
                                return;
                              }
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', mission.missionId);
                              setDraggingId(mission.missionId);
                            }}
                            onDragEnd={() => {
                              setDraggingId('');
                              setDragOver('');
                            }}
                          >
                            <div className="mission-card-head">
                              <div>
                                <h3>Mission {mission.missionId.slice(0, 8)}</h3>
                                <small style={{fontSize: '0.68rem'}}>
                                  {mission.partySize} people → {mission.shelterId}
                                </small>
                              </div>
                              <StatusBadge value={mission.state} />
                            </div>

                            <div className="mission-meta">
                              <span>
                                <strong>Volunteer</strong> {String(mission.volunteerId).slice(0, 18)}
                              </span>
                              <span>
                                <strong>Shift</strong> {ist(String(mission.startsAt))}
                              </span>
                              <span>
                                <strong>Arrival proxy</strong> {ist(String(mission.arrivalAt))}
                              </span>
                            </div>

                            <MissionStepper m={mission} />

                            {mission.attentionReason && (
                              <p className="mission-attention" style={{margin: 0}}>
                                <Icon name="warning" size={14} />
                                <span>
                                  Human attention: {String(mission.attentionReason).replaceAll('_', ' ').toLowerCase()}
                                </span>
                              </p>
                            )}

                            <div className="actions">
                              {actions.map(action => (
                                <button
                                  key={action}
                                  type="button"
                                  className={`btn btn-small ${
                                    ['CANCEL', 'ESCALATE', 'CLEAR_ATTENTION', 'ARRIVE'].includes(action)
                                      ? 'btn-secondary'
                                      : ''
                                  }`}
                                  disabled={
                                    write.isPending ||
                                    (Boolean(mission.attentionReason) &&
                                      ['DEPART', 'PICKUP'].includes(action))
                                  }
                                  onClick={() => transition(mission, action)}
                                >
                                  {actionLabels[action] || action.replaceAll('_', ' ')}
                                </button>
                              ))}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="muted" style={{fontSize: '0.76rem', margin: 0}}>
                      Nothing in this stage yet.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <EmptyState
          title="No missions yet."
          message="Approve a plan in Optimisation to start the first mission and see the board come alive."
        />
      )}
    </div>
  );
}
