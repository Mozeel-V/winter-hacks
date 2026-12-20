import {Link} from 'react-router-dom';
import {useData} from '../api/queries';
import {HeroIllustration} from '../components/illustrations/HeroIllustration';
import {WeatherTimeline} from '../components/weather/WeatherTimeline';
import {ErrorState} from '../components/ui/ErrorState';

export function Home() {
  const weather = useData('/weather');

  return (
    <div className="landing">
      <section className="landing-hero">
        <div>
          <span className="eyebrow">Delhi winter relief · coordinated with care</span>
          <h1>
            A warmer <em>night</em> starts with us.
          </h1>
          <p className="landing-lede">
            An intelligent winter relief and resource coordination platform powered by AWS. Aashray brings
            shelter information, confirmed intake and volunteer shifts into one thoughtful plan.
          </p>
          <div className="hero-actions">
            <Link className="btn" to="/directory">
              Explore shelters
            </Link>
            <Link className="btn btn-secondary" to="/showcase">
              See how planning works
            </Link>
          </div>
          <div className="hero-footnote">
            <span>Bringing Warmth Within Reach.</span>
            <span>Human confirmation before every commitment.</span>
            <span>Demo data clearly labelled.</span>
          </div>
        </div>
        <div className="hero-art-wrap">
          <HeroIllustration />
          <p className="hero-art-caption">A warmer night starts with people moving together.</p>
        </div>
      </section>

      <div className="landing-strip" aria-label="What Aashray connects">
        <div className="landing-strip-item">
          <strong>Shelter discovery</strong>
          <span>Official historical reports and clearly labelled synthetic pilot shelters, never presented as live vacancy.</span>
        </div>
        <div className="landing-strip-item">
          <strong>Volunteer shifts</strong>
          <span>Ninety-minute outreach windows shaped around seats, training, daily limits and rest.</span>
        </div>
        <div className="landing-strip-item">
          <strong>Careful coordination</strong>
          <span>Compare a greedy baseline with a constraint-aware plan, then approve reservations atomically.</span>
        </div>
      </div>

      <section className="landing-section split">
        <div>
          <span className="eyebrow">How Aashray helps</span>
          <h2>From scattered signals to a plan people can trust.</h2>
          <p>
            Cold nights do not wait for perfect information. Aashray keeps the limits visible, shows what is
            confirmed and leaves the final decision with people who can pick up the phone.
          </p>
          <Link className="btn btn-secondary" to="/weather">
            Understand tonight’s forecast
          </Link>
        </div>
        <div className="story-steps">
          <article className="story-step">
            <span className="story-step-number">01</span>
            <div>
              <h3>Listen and verify</h3>
              <p>
                Coordinator-entered reports record consent, party size, needs and urgency without collecting
                names or sensitive notes.
              </p>
            </div>
          </article>
          <article className="story-step">
            <span className="story-step-number">02</span>
            <div>
              <h3>Confirm capacity separately</h3>
              <p>
                Operators enter a confirmed intake window and quota. Historical occupancy stays advisory and is
                never turned into invented beds.
              </p>
            </div>
          </article>
          <article className="story-step">
            <span className="story-step-number">03</span>
            <div>
              <h3>Move together</h3>
              <p>
                The planner compares options across shelters, seats, training and shift windows, then reserves
                the chosen plan in one transaction.
              </p>
            </div>
          </article>
          <article className="story-step">
            <span className="story-step-number">04</span>
            <div>
              <h3>Stay honest when things change</h3>
              <p>
                Paused intake or a withdrawn shift flags affected missions. Pre-pickup cancellations require
                human confirmation; after pickup, people escalate instead of quietly releasing.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="people-heading">
        <div className="section-head">
          <div>
            <span className="eyebrow">Built for the people who show up</span>
            <h2 id="people-heading">One shared picture, three distinct roles.</h2>
          </div>
          <p>
            Every screen is shaped around the next decision a coordinator, volunteer or shelter operator needs to
            make.
          </p>
        </div>
        <div className="role-portraits">
          <article className="role-note">
            <span className="tag sage">Coordinator</span>
            <h3>See the whole night, not a wall of widgets.</h3>
            <p>
              Start with a briefing: what needs verification, where capacity is thin, which shifts are open and
              which missions need a human call.
            </p>
          </article>
          <article className="role-note">
            <span className="tag clay">Volunteer</span>
            <h3>Know where you are going and how to update safely.</h3>
            <p>Manage availability, see only your own shifts and missions, and escalate when something changes on the road.</p>
          </article>
          <article className="role-note">
            <span className="tag">Operator</span>
            <h3>Keep the confirmed intake ledger clear.</h3>
            <p>Track held and arrived places, pause or close intake, and acknowledge arrivals without losing the human context.</p>
          </article>
        </div>
      </section>

      <section className="landing-section">
        <div className="weather-teaser">
          <div>
            <span className="eyebrow">Weather that speaks to the work</span>
            <h2>What does tonight’s forecast mean for outreach?</h2>
            <p>
              Aashray translates hourly forecasts into practical context: when it feels coldest, whether rain is
              likely and how to shape pickup waits. The same forecast feeds the retreating cold-load proxy used
              when comparing plans.
            </p>
            <Link className="btn btn-secondary" to="/weather">
              Open the hourly weather view
            </Link>
          </div>
          {weather.data ? (
            <WeatherTimeline weather={weather.data} compact />
          ) : (
            <div className="paper-panel">
              <ErrorState error={weather.error} />
              <p className="muted">Live forecast data will appear here when the weather snapshot is available.</p>
            </div>
          )}
        </div>
      </section>

      <section className="landing-cta-band">
        <div>
          <span className="eyebrow no-rule">Aashray · bringing warmth within reach</span>
          <h2>Bringing warmth within reach is a team sport.</h2>
          <p>
            Explore the public shelter directory, or sign in to the demo workspace to walk through the full
            coordinator, volunteer and operator flow.
          </p>
        </div>
        <div className="actions">
          <Link className="btn" to="/directory">
            Browse shelters
          </Link>
          <Link className="btn btn-secondary" to="/dashboard">
            Open operations
          </Link>
        </div>
      </section>
    </div>
  );
}
