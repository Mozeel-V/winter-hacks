import {Link} from 'react-router-dom';

export function DemoControls() {
  return (
    <div className="page-shell">
      <section className="landing-section split" style={{padding: 0}}>
        <div>
          <span className="eyebrow">Walkthrough · coordinator workspace</span>
          <h1>Walk through a coordinated night.</h1>
          <p className="landing-lede">
            Follow one scenario from public shelter discovery to a human-approved plan, a volunteer pickup and a
            disruption that requires a careful replan.
          </p>
          <div className="actions">
            <Link className="btn" to="/dashboard">
              Open overview
            </Link>
            <Link className="btn btn-secondary" to="/operations">
              Operations map
            </Link>
          </div>
        </div>
        <div className="paper-panel">
          <div className="guide-steps">
            <div className="guide-step">
              <div>
                <h3>Review the request inbox</h3>
                <p>Open Requests, verify a report, confirm consent and priority, then close any duplicate safely.</p>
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
        </div>
      </section>
    </div>
  );
}
