import {useEffect, useMemo, useState} from 'react';
import {useData, useWrite} from '../api/queries';
import {SlotGrid} from '../components/volunteers/SlotGrid';
import {VolunteerEditor} from '../components/volunteers/VolunteerEditor';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import {Icon} from '../components/ui/Icon';
import type {Row} from '../api/contracts';

const IST_OFFSET_MS = 19_800_000;
const DAY_MS = 86_400_000;
const SLOT_MINUTES = 90;
const START_MINUTES = 6 * 60;
const END_MINUTES = 22 * 60 + 30;

function shiftedDate(date: Date) {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

function istDateKey(date: Date) {
  return shiftedDate(date).toISOString().slice(0, 10);
}

function addDaysKey(key: string, days: number) {
  const date = new Date(`${key}T00:00:00Z`);
  return new Date(date.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

function weekStartKey(anchor: Date) {
  const shifted = shiftedDate(anchor);
  const weekday = shifted.getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const key = shifted.toISOString().slice(0, 10);
  return addDaysKey(key, -daysSinceMonday);
}

function dateKeyFromIso(value: string) {
  return istDateKey(new Date(value));
}

function timeKeyFromIso(value: string) {
  const shifted = shiftedDate(new Date(value));
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function minutesLabel(minutes: number) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mins = String(minutes % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

function isoFromCell(dayKey: string, minutes: number) {
  const midnightUtc = Date.parse(`${dayKey}T00:00:00Z`);
  return new Date(midnightUtc - IST_OFFSET_MS + minutes * 60_000).toISOString();
}

function formatDay(key: string) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function statusClass(state: string) {
  return state.toLowerCase();
}

export function Shifts() {
  const volunteersQuery = useData('/volunteers');
  const slotsQuery = useData('/slots');
  const write = useWrite();
  const [selectedVolunteer, setSelectedVolunteer] = useState('');
  const [weekStart, setWeekStart] = useState(() => weekStartKey(new Date()));
  const [dragOver, setDragOver] = useState('');
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');

  const volunteers = (volunteersQuery.data?.items || []) as Row[];
  const allSlots = (slotsQuery.data?.items || []) as Row[];

  useEffect(() => {
    if (!volunteers.length) {
      setSelectedVolunteer('');
      return;
    }
    if (!volunteers.some(volunteer => volunteer.volunteerId === selectedVolunteer)) {
      setSelectedVolunteer(String(volunteers[0].volunteerId));
    }
  }, [volunteers, selectedVolunteer]);

  const volunteer = volunteers.find(item => item.volunteerId === selectedVolunteer);
  const volunteerSlots = useMemo(
    () => allSlots.filter(slot => slot.volunteerId === selectedVolunteer),
    [allSlots, selectedVolunteer],
  );

  const dayKeys = useMemo(
    () => Array.from({length: 7}, (_, index) => addDaysKey(weekStart, index)),
    [weekStart],
  );
  const todayKey = istDateKey(new Date());
  const times = useMemo(() => {
    const result: number[] = [];
    for (let minutes = START_MINUTES; minutes <= END_MINUTES; minutes += SLOT_MINUTES) {
      result.push(minutes);
    }
    return result;
  }, []);

  const slotByCell = useMemo(() => {
    const map = new Map<string, Row>();
    for (const slot of volunteerSlots) {
      map.set(`${dateKeyFromIso(String(slot.startsAt))}|${timeKeyFromIso(String(slot.startsAt))}`, slot);
    }
    return map;
  }, [volunteerSlots]);

  const visibleSlotCount = useMemo(() => {
    let count = 0;
    for (const dayKey of dayKeys) {
      for (const minutes of times) {
        if (slotByCell.has(`${dayKey}|${minutesLabel(minutes)}`)) count += 1;
      }
    }
    return count;
  }, [dayKeys, times, slotByCell]);

  const addShift = (dayKey: string, minutes: number) => {
    if (!selectedVolunteer) return;
    write.mutate({
      path: `/slots/${encodeURIComponent(selectedVolunteer)}`,
      method: 'PUT',
      body: {
        startsAt: isoFromCell(dayKey, minutes),
        expectedVersion: 0,
        availability: true,
      },
    });
  };

  const toggleShift = (slot: Row) => {
    if (!selectedVolunteer) return;
    const availability = slot.state === 'WITHDRAWN';
    if (!availability && !confirm('Withdraw this shift? An assigned mission will be flagged.')) return;
    write.mutate({
      path: `/slots/${encodeURIComponent(selectedVolunteer)}`,
      method: 'PUT',
      body: {
        startsAt: slot.startsAt,
        expectedVersion: slot.version,
        availability,
      },
    });
  };

  const weekLabel = `${formatDay(dayKeys[0])} – ${formatDay(dayKeys[6])}`;

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">Volunteer shifts · weekly calendar</span>
          <h1>Shape the week around real availability.</h1>
          <p>
            Pick a volunteer, then drag the 90-minute shift stamp onto an empty calendar cell, or use the add
            button. Slots follow the IST 90-minute grid and stay visible to the coordinator planner.
          </p>
        </div>
        <span className="tag">90-minute shifts · IST</span>
      </div>

      <ErrorState error={volunteersQuery.error || slotsQuery.error || write.error} />

      {volunteersQuery.isLoading && !volunteersQuery.data ? (
        <LoadingState message="Loading volunteers and shifts…" />
      ) : !volunteers.length ? (
        <div className="workspace-grid">
          <EmptyState
            title="No fictional volunteers yet."
            message="Add a volunteer profile with the form to begin shaping shifts."
          />
          <form
            className="form-panel"
            onSubmit={event => {
              event.preventDefault();
              write.mutate({
                path: `/volunteers/${encodeURIComponent(newId)}`,
                method: 'PUT',
                body: {
                  expectedVersion: 0,
                  displayName: newName,
                  base: {lat: 28.63, lon: 77.22},
                  vehicleSeats: 2,
                  trainingTags: [],
                  maxSlotsPerDay: 2,
                  enabled: true,
                },
              });
            }}
          >
            <h2>Add fictional volunteer</h2>
            <div className="formgrid">
              <label>
                Volunteer ID or Cognito sub
                <input
                  required
                  pattern="[a-zA-Z0-9-]+"
                  value={newId}
                  onChange={event => setNewId(event.target.value)}
                />
              </label>
              <label>
                Display pseudonym
                <input
                  required
                  maxLength={40}
                  value={newName}
                  onChange={event => setNewName(event.target.value)}
                />
              </label>
            </div>
            <button type="submit" disabled={write.isPending}>
              Add volunteer
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className="calendar-layout">
            <section className="calendar-panel">
              <div className="calendar-toolbar">
                <div>
                  <h2>{volunteer ? `${String(volunteer.displayName)}’s week` : 'Weekly schedule'}</h2>
                  <p>
                    {volunteer
                      ? `${String(volunteer.vehicleSeats)} seats · up to ${String(volunteer.maxSlotsPerDay)} shifts a day · ${String(volunteer.trainingTags?.join(', ') || 'general transport')}`
                      : 'Select a volunteer to view their calendar.'}
                  </p>
                </div>
                <div className="week-nav">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Previous week"
                    onClick={() => setWeekStart(addDaysKey(weekStart, -7))}
                  >
                    <Icon name="chevronLeft" size={17} />
                  </button>
                  <span>{weekLabel}</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Next week"
                    onClick={() => setWeekStart(addDaysKey(weekStart, 7))}
                  >
                    <Icon name="chevronRight" size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-secondary"
                    onClick={() => setWeekStart(weekStartKey(new Date()))}
                  >
                    Today
                  </button>
                </div>
              </div>

              {selectedVolunteer && (
                <button
                  type="button"
                  className="shift-stamp"
                  draggable
                  onDragStart={event => {
                    event.dataTransfer.effectAllowed = 'copy';
                    event.dataTransfer.setData('text/plain', 'aashray-shift');
                  }}
                  onDragEnd={() => setDragOver('')}
                >
                  <Icon name="calendar" size={20} />
                  <span>
                    <strong>Drag a 90-minute shift stamp</strong>
                    <small>Drop onto any empty cell in the week below, or click an empty cell’s Add shift button.</small>
                  </span>
                </button>
              )}

              <p className="muted" style={{fontSize: '0.74rem', marginBottom: '0.6rem'}}>
                Showing 06:00–22:30 IST · {visibleSlotCount} visible {visibleSlotCount === 1 ? 'slot' : 'slots'} this week
                {volunteerSlots.length > visibleSlotCount
                  ? ` · ${volunteerSlots.length - visibleSlotCount} outside this view`
                  : ''}
              </p>

              <div className="calendar-scroll">
                <div className="calendar-grid" role="grid" aria-label="Weekly volunteer schedule">
                  <div className="calendar-cell calendar-corner">IST</div>
                  {dayKeys.map(dayKey => (
                    <div
                      className={`calendar-cell calendar-day ${dayKey === todayKey ? 'today' : ''}`}
                      key={dayKey}
                      role="columnheader"
                    >
                      {formatDay(dayKey)}
                      {dayKey === todayKey && <small>Today</small>}
                    </div>
                  ))}
                  {times.map(minutes => (
                    <div key={`row-${minutes}`} style={{display: 'contents'}} role="row">
                      <div className="calendar-cell calendar-time" role="rowheader">
                        {minutesLabel(minutes)}
                      </div>
                      {dayKeys.map(dayKey => {
                        const timeKey = minutesLabel(minutes);
                        const cellKey = `${dayKey}|${timeKey}`;
                        const slot = slotByCell.get(cellKey);
                        const canDrop = !slot && Boolean(selectedVolunteer);
                        return (
                          <div
                            key={cellKey}
                            className={`calendar-cell ${canDrop ? 'addable' : ''} ${dragOver === cellKey ? 'drop-target' : ''}`}
                            role="gridcell"
                            onDragOver={event => {
                              if (!canDrop) return;
                              event.preventDefault();
                              event.dataTransfer.dropEffect = 'copy';
                              setDragOver(cellKey);
                            }}
                            onDragLeave={() => setDragOver(current => (current === cellKey ? '' : current))}
                            onDrop={event => {
                              if (!canDrop) return;
                              event.preventDefault();
                              setDragOver('');
                              addShift(dayKey, minutes);
                            }}
                          >
                            {slot ? (
                              <div className={`slot-chip ${statusClass(String(slot.state))}`}>
                                <strong>{String(slot.state).replaceAll('_', ' ')}</strong>
                                <small>
                                  {slot.withdrawRequested
                                    ? 'Withdrawal requested'
                                    : `${minutesLabel(minutes)}–${minutesLabel(minutes + SLOT_MINUTES)}`}
                                </small>
                                {['AVAILABLE', 'RESERVED'].includes(String(slot.state)) &&
                                  !slot.withdrawRequested && (
                                    <button
                                      type="button"
                                      className="link"
                                      disabled={write.isPending}
                                      onClick={() => toggleShift(slot)}
                                    >
                                      Withdraw
                                    </button>
                                  )}
                                {slot.state === 'WITHDRAWN' && (
                                  <button
                                    type="button"
                                    className="link"
                                    disabled={write.isPending}
                                    onClick={() => toggleShift(slot)}
                                  >
                                    Restore
                                  </button>
                                )}
                              </div>
                            ) : (
                              selectedVolunteer && (
                                <button
                                  type="button"
                                  className="cell-add"
                                  disabled={write.isPending}
                                  aria-label={`Add shift for ${formatDay(dayKey)} at ${timeKey} IST`}
                                  onClick={() => addShift(dayKey, minutes)}
                                >
                                  <Icon name="plus" size={13} /> Add shift
                                </button>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <aside className="calendar-side stack">
              <section className="paper-panel">
                <span className="eyebrow no-rule">Volunteers</span>
                <h2>Choose who you are scheduling.</h2>
                <div className="volunteer-picker">
                  {volunteers.map(item => (
                    <button
                      type="button"
                      key={String(item.volunteerId)}
                      className={`volunteer-option ${item.volunteerId === selectedVolunteer ? 'active' : ''}`}
                      onClick={() => setSelectedVolunteer(String(item.volunteerId))}
                    >
                      <span>
                        <strong>{String(item.displayName)}</strong>
                        <br />
                        <small>
                          {String(item.trainingTags?.join(', ') || 'General transport')} · {String(item.vehicleSeats)} seats
                        </small>
                      </span>
                      <Icon name="chevronRight" size={15} />
                    </button>
                  ))}
                </div>
                {volunteer && (
                  <div className="stack">
                    <span className="tag sage">Editing {String(volunteer.displayName)}</span>
                    <VolunteerEditor key={`${String(volunteer.volunteerId)}:${String(volunteer.version)}`} v={volunteer} />
                  </div>
                )}
              </section>

              <details className="paper-panel">
                <summary style={{cursor: 'pointer', fontWeight: 600, color: 'var(--forest)'}}>
                  Add another fictional volunteer
                </summary>
                <form
                  className="stack"
                  style={{marginTop: '0.85rem'}}
                  onSubmit={event => {
                    event.preventDefault();
                    write.mutate({
                      path: `/volunteers/${encodeURIComponent(newId)}`,
                      method: 'PUT',
                      body: {
                        expectedVersion: 0,
                        displayName: newName,
                        base: {lat: 28.63, lon: 77.22},
                        vehicleSeats: 2,
                        trainingTags: [],
                        maxSlotsPerDay: 2,
                        enabled: true,
                      },
                    });
                  }}
                >
                  <label>
                    Volunteer ID or Cognito sub
                    <input
                      required
                      pattern="[a-zA-Z0-9-]+"
                      value={newId}
                      onChange={event => setNewId(event.target.value)}
                    />
                  </label>
                  <label>
                    Display pseudonym
                    <input
                      required
                      maxLength={40}
                      value={newName}
                      onChange={event => setNewName(event.target.value)}
                    />
                  </label>
                  <button type="submit" className="btn btn-small" disabled={write.isPending}>
                    Add volunteer
                  </button>
                </form>
              </details>

              {volunteer && (
                <section className="paper-panel">
                  <span className="eyebrow no-rule">Quick shift list</span>
                  <SlotGrid volunteerId={selectedVolunteer} slots={volunteerSlots} />
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
