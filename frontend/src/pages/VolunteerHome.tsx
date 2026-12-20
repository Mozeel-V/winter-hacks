import {useAuth} from '../auth/AuthProvider';
import {useData} from '../api/queries';
import {SlotGrid} from '../components/volunteers/SlotGrid';
import {Missions} from './Missions';
import {LoadingState} from '../components/ui/LoadingState';
import {ErrorState} from '../components/ui/ErrorState';

export function VolunteerHome() {
  const {me} = useAuth();
  const slots = useData('/slots');
  return (
    <div className="page-shell">
      <section className="volunteer-hero">
        <span className="eyebrow">Volunteer view</span>
        <h1>Your winter shifts, at a glance.</h1>
        <p>
          Set the 90-minute windows you can offer, keep your vehicle and daily limit up to date, and update your
          own mission as you move. If something changes, pause and escalate rather than guessing.
        </p>
      </section>
      <ErrorState error={slots.error} />
      <section className="paper-panel mobile-stack" style={{marginTop: '1rem'}}>
        <div className="section-head" style={{marginBottom: '0.75rem'}}>
          <div>
            <span className="eyebrow">My availability</span>
            <h2>Shifts you can offer</h2>
          </div>
        </div>
        {slots.isLoading && !slots.data ? (
          <LoadingState message="Loading your shifts…" />
        ) : (
          <SlotGrid volunteerId={me!.sub} slots={slots.data?.items || []} />
        )}
      </section>
      <section style={{marginTop: '1.25rem'}}>
        <Missions />
      </section>
    </div>
  );
}
