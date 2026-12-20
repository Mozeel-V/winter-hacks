import {Link} from 'react-router-dom';
import {Icon} from '../components/ui/Icon';

export function DemoControls() {
  return (
    <div className="page-shell">
      <section className="landing-section split" style={{padding: 0}}>
        <div>
          <span className="eyebrow">Demo guide · private workspace</span>
          <h1>Walk through a coordinated night.</h1>
          <p className="landing-lede">
            Follow one synthetic scenario from public shelter discovery to a human-approved plan, a volunteer
            pickup and a disruption that requires a careful replan.
          </p>
          <div className="actions">
            <Link className="btn" to="/dashboard">
              Open overview
            </Link>
            <Link className="btn btn-secondary" to="/operations">
              Operations map
            </Link>
          </div>
          <p className="notice" style={{marginTop: '1.2rem'}}>
            This demo workspace resets only by deploying a new isolated stack or reviewed operator cleanup. No
            public reset endpoint exists.
          </p>
        </div>
        <div className="paper-panel">
          <div className="guide-steps">
            <div className="guide-step">
              <div>
                <h3>Review the request inbox</h3>
                <p>Open Requests, verify a fictional report, confirm consent and priority, then close any duplicate safely.</p>
              </div>
            </div>
            <div className="guide-step">
              <div>
                <h3>Confirm shelter capacity</h3>
                <p>Open Intake windows and confirm a specific 90-minute quota separately from historical occupancy.</p>
              </div>
            </div>
            <div className="guide-step">
              <div>
                <h3>Shape volunteer availability</h3>
                <p>Open Volunteer shifts, drag the 90-minute shift stamp onto the weekly calendar, and adjust seats or daily limits.</p>
              </div>
            </div>
            <div className="guide-step">
              <div>
                <h3>Compare and approve a plan</h3>
                <p>Run Optimisation, review greedy versus constraint-aware routes, acknowledge the estimate limits and approve atomically.</p>
              </div>
            </div>
            <div className="guide-step">
              <div>
                <h3>Move a mission and handle disruption</h3>
                <p>Use the mission Kanban board to accept, depart, pick up and arrive. Pause intake or withdraw a reserved shift to flag affected missions, then replan safely.</p>
              </div>
            </div>
          </div>
          <p className="row top" style={{marginTop: '1rem', marginBottom: 0, fontSize: '0.78rem'}}>
            <Icon name="info" size={16} />
            <span>
              Every action is fictional. No external notifications are sent and no real shelter availability is
              claimed.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
