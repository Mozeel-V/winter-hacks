import {Link} from 'react-router-dom';

export function Showcase() {
  return (
    <div className="narrow-shell">
      <section className="landing-section split" style={{padding: 0}}>
        <div>
          <span className="eyebrow">Our approach · why allocation matters</span>
          <h1 style={{fontSize: 'clamp(2.5rem, 5vw, 4.5rem)'}}>A warmer night starts with a fairer plan.</h1>
          <p className="landing-lede">
            Aashray compares a greedy nearest-shelter baseline with a constraint-aware plan on the same confirmed
            intake, volunteers and forecast. The goal is not a clever score. It is serving more people without
            pretending a shelter is suitable when it is not.
          </p>
          <div className="actions">
            <Link className="btn" to="/planner">
              Open the planner
            </Link>
            <Link className="btn btn-secondary" to="/directory">
              Explore shelters
            </Link>
          </div>
        </div>
        <div className="organic-panel">
          <span className="eyebrow">The counterexample</span>
          <h2>Two groups. Two shelters. One choice changes the night.</h2>
          <ol className="story-steps" style={{marginTop: '1rem'}}>
            <li className="story-step">
              <span className="story-step-number">A</span>
              <div>
                <h3>A general group can use either shelter.</h3>
                <p>Both Shelter A and Shelter B have two confirmed places and an available volunteer shift.</p>
              </div>
            </li>
            <li className="story-step">
              <span className="story-step-number">B</span>
              <div>
                <h3>A group needing step-free access can use only Shelter A.</h3>
                <p>The record is explicit. Accessibility is never inferred from a shelter name.</p>
              </div>
            </li>
            <li className="story-step">
              <span className="story-step-number">→</span>
              <div>
                <h3>Greedy fills the nearer shelter first.</h3>
                <p>Group A takes Shelter A, leaving the second group without a suitable option. A global plan puts A in B and B in A, serving everyone.</p>
              </div>
            </li>
          </ol>
          <p className="notice">
            This is a synthetic demonstration, not a claim about real shelter suitability. The planner only uses
            confirmed intake windows, reviewed coordinates and human-verified need tags.
          </p>
        </div>
      </section>

      <section className="landing-section" style={{paddingLeft: 0, paddingRight: 0}}>
        <div className="weather-teaser">
          <div>
            <span className="eyebrow">What we keep separate</span>
            <h2>Three layers of truth, never collapsed into one number.</h2>
            <p>
              Public occupancy is historical. Confirmed intake is a human commitment for a specific window.
              Reservations are our own held and arrived ledger. Aashray shows each layer with its source and age
              so a coordinator can see what is known, what is stale and what still needs a call.
            </p>
          </div>
          <div className="stack">
            <div className="brief-row" style={{paddingTop: 0}}>
              <div className="brief-row-main">
                <span className="brief-row-icon">01</span>
                <div>
                  <h3>Public report</h3>
                  <p>DUSIB historical occupancy and notes, with source timestamp.</p>
                </div>
              </div>
            </div>
            <div className="brief-row">
              <div className="brief-row-main">
                <span className="brief-row-icon">02</span>
                <div>
                  <h3>Confirmed intake</h3>
                  <p>Quota, window and eligibility entered by a coordinator or operator.</p>
                </div>
              </div>
            </div>
            <div className="brief-row">
              <div className="brief-row-main">
                <span className="brief-row-icon">03</span>
                <div>
                  <h3>Reservations</h3>
                  <p>Held and arrived counts updated inside one conditional transaction.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
