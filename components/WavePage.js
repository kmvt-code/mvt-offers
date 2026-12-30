import { dateRange, monthDay, offerStatus, sessionParts } from '../lib/wave';
import SiteNav, { COVERT_FARES_URL } from './SiteNav';

const OUT = { target: '_blank', rel: 'noopener noreferrer' };

// Turns [text](https://...) and email addresses in stored text into links.
function T({ children }) {
  const parts = String(children || '').split(/(\[[^\]]+\]\(https:\/\/[^)\s]+\)|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g);
  return parts.map((part, i) => {
    const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
    if (link) return <a key={i} href={link[2]} {...OUT}>{link[1]}</a>;
    if (i % 2 === 1) return <a key={i} href={`mailto:${part}`}>{part}</a>;
    return part;
  });
}

function Lines({ items }) {
  if (!items?.length) return null;
  return <ul className="wave-lines">{items.map((line, i) => <li key={i}><T>{line}</T></li>)}</ul>;
}

function Status({ offer }) {
  const status = offerStatus(offer);
  return status ? <span className={`wave-status ${status.tone}`}>{status.text}</span> : null;
}

function Register({ url, over, label }) {
  if (over) return <span className="wave-finished">Finished</span>;
  return <a className="wave-btn" href={url} aria-label={`Register for ${label}`} {...OUT}>Register</a>;
}

function Session({ at, title, sub, url, href }) {
  const s = sessionParts(at);
  return (
    <li className={s.over ? 'wave-session over' : 'wave-session'}>
      <div className="wave-session-when"><strong>{s.date}</strong><span>{s.day}, {s.time}</span></div>
      <div className="wave-session-what">
        <strong>{href ? <a href={href}>{title}</a> : title}</strong>
        {sub && <span>{sub}</span>}
      </div>
      <Register url={url} over={s.over} label={`${title}, ${s.date}`} />
    </li>
  );
}

function Partner({ p }) {
  const s = sessionParts(p.webinar.at);
  const contact = p.contact?.email;
  return (
    <article className="wave-partner" id={p.slug}>
      <div className="wave-partner-top">
        {p.header && (
          <div className="wave-photo">
            <img src={p.header} alt="" loading="lazy" referrerPolicy="no-referrer" />
          </div>
        )}
        <div className="wave-partner-intro">
          <div className="wave-partner-type">
            <p className="wave-label">{p.type}</p>
            {p.covert && <a className="wave-tag" href={COVERT_FARES_URL} aria-label={`Covert fares for ${p.name}`} {...OUT}>Covert fares</a>}
          </div>
          <h3>{p.name}</h3>
          <div className="wave-partner-webinar">
            <div>
              <strong>{s.day}, {s.date}, {s.time}</strong>
              <span>Webinar with {p.webinar.host}</span>
            </div>
            <Register url={p.webinar.url} over={s.over} label={`the ${p.name} webinar, ${s.date}`} />
          </div>
          <p className="wave-partner-links">
            {p.portal?.url && <a href={p.portal.url} {...OUT}>{p.portal.name}</a>}
            {contact && <a href={`mailto:${contact}`}>{p.contact.name ? `Email ${p.contact.name}` : `Email ${contact}`}</a>}
          </p>
        </div>
      </div>

      <div className="wave-offers">
        <section className="wave-offer mvt">
          <div className="wave-offer-head"><p className="wave-label">{p.exclusive.label || 'MVT exclusive'}</p><Status offer={p.exclusive} /></div>
          <h4>{p.exclusive.headline}</h4>
          <p className="wave-dates">{dateRange(p.exclusive.start, p.exclusive.end)}</p>
          <Lines items={p.exclusive.details} />
          {p.exclusive.claim && <p className="wave-claim"><strong>To claim:</strong> <T>{p.exclusive.claim}</T></p>}
        </section>
        <section className="wave-offer">
          <div className="wave-offer-head"><p className="wave-label">Public Wave offer</p><Status offer={p.wave} /></div>
          <p className="wave-dates">{dateRange(p.wave.start, p.wave.end)}</p>
          <Lines items={p.wave.details} />
        </section>
      </div>

      <section className="wave-sell">
        <h4>How to sell it</h4>
        <dl>
          <div><dt>Good fit for</dt><dd>{p.fit}</dd></div>
          <div><dt>Ask the client</dt><dd>“{p.ask}”</dd></div>
          <div><dt>Before you quote</dt><dd>{p.know}</dd></div>
        </dl>
        <Lines items={p.points} />
      </section>
    </article>
  );
}

function Results({ results }) {
  const advisors = (results.advisors || []).filter(a => a.name);
  const trips = (results.trips || []).filter(t => t.trip);
  const star = results.participant || {};
  return (
    <section id="results" className="wave-section">
      <h2>Season results</h2>
      <p className="wave-lead">
        We update this every Monday and Friday through the season.
        {results.as_of && ` Last updated ${monthDay(results.as_of)}.`}
      </p>
      <div className="wave-results">
        <div className="wave-card">
          <h3>Top five by bookings submitted</h3>
          {advisors.length === 0 ? <p className="wave-empty">The first names go up once bookings start coming in.</p> : (
            <ol>{advisors.map((a, i) => <li key={i}><span>{a.name}</span>{a.count !== '' && <strong>{a.count}</strong>}</li>)}</ol>
          )}
        </div>
        <div className="wave-card">
          <h3>Top webinar participant</h3>
          {star.name ? (
            <p className="wave-star"><strong>{star.name}</strong>{star.count !== '' && star.count != null && <span>{star.count} attended live</span>}</p>
          ) : <p className="wave-empty">This goes to the advisor who attends the most sessions live. The first one is January 6.</p>}
        </div>
        <div className="wave-card">
          <h3>What clients are booking</h3>
          {trips.length === 0 ? <p className="wave-empty">Popular itineraries will show here as submissions come in.</p> : (
            <ol>{trips.map((t, i) => <li key={i}><span>{t.trip}{t.note && <em>{t.note}</em>}</span></li>)}</ol>
          )}
        </div>
      </div>
    </section>
  );
}

export default function WavePage({ content: c, results }) {
  const partners = c.partners || [];
  const name = slug => partners.find(p => p.slug === slug)?.name;
  const webinars = [...partners].sort((a, b) => new Date(a.webinar.at) - new Date(b.webinar.at));
  const inc = c.incentive;

  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="site-brand">
            <div className="site-brand-mark">M</div>
            <div>
              <div className="site-brand-title">Offer Library</div>
              <div className="site-brand-sub">Montecito Village Travel</div>
            </div>
          </a>
          <SiteNav />
        </div>
      </header>

      <main className="main wave">
        <div className="container">
          <h1>{c.title}</h1>
          <p className="wave-lead">{c.intro}</p>
          <nav className="wave-chips" aria-label="On this page">
            <a href="#incentive">What you earn</a>
            <a href="#webinars">Webinars</a>
            <a href="#results">Results</a>
            <a href="#match">Match a client</a>
            <a href="#partners">Partners</a>
            <a href="#terms">Terms</a>
          </nav>

          <section id="incentive" className="wave-section wave-incentive">
            <h2>What you earn</h2>
            <div className="wave-facts">
              {inc.facts.map((f, i) => <p key={i}><strong>{f.big}</strong><span>{f.text}</span></p>)}
            </div>
            <p className="wave-summary">{inc.summary}</p>
            <div className="wave-incentive-cols">
              <div>
                <h3>How to claim</h3>
                <ol>{inc.steps.map((s, i) => <li key={i}><T>{s}</T></li>)}</ol>
                <a className="wave-btn light" href={inc.form} {...OUT}>Submit a booking</a>
              </div>
              <div>
                <h3>The prize drawing</h3>
                <dl>{inc.prizes.map((p, i) => <div key={i}><dt>{p.place}</dt><dd>{p.prize}</dd></div>)}</dl>
              </div>
              <div>
                <h3>Ways to earn entries</h3>
                <ul>{inc.entries.map((e, i) => <li key={i}>{e}</li>)}</ul>
                <p>{inc.webinar_card}</p>
              </div>
            </div>
          </section>

          <section id="webinars" className="wave-section">
            <h2>Webinar schedule</h2>
            <p className="wave-lead">All times are Pacific. Attend live to earn your drawing entries.</p>
            <div className="wave-schedule">
              <div>
                <h3>Partner webinars</h3>
                <ul>{webinars.map(p => <Session key={p.slug} at={p.webinar.at} title={p.name} sub={`With ${p.webinar.host}`} url={p.webinar.url} href={`#${p.slug}`} />)}</ul>
              </div>
              <div>
                <h3>Wave Education Fridays</h3>
                <ul>{c.education.map(e => <Session key={e.at} {...e} />)}</ul>
              </div>
            </div>
          </section>

          <Results results={results} />

          <section id="match" className="wave-section">
            <h2>Match a client</h2>
            <p className="wave-lead">Start with the person in front of you, then read that line’s section.</p>
            <dl className="wave-match">
              {c.match.map((m, i) => (
                <div key={i}>
                  <dt>{m.client}</dt>
                  <dd className="wave-chips">{m.lines.filter(name).map(slug => <a key={slug} href={`#${slug}`}>{name(slug)}</a>)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="partners" className="wave-section">
            <h2>Partners</h2>
            <nav className="wave-chips" aria-label="Partners">
              {partners.map(p => <a key={p.slug} href={`#${p.slug}`}>{p.name}</a>)}
            </nav>
            {partners.map(p => <Partner key={p.slug} p={p} />)}
          </section>

          <section id="terms" className="wave-section wave-terms">
            <h2>Incentive terms</h2>
            <Lines items={c.terms} />
            <p>Offer questions? <T>{c.contacts.offers}</T>. Webinar questions? <T>{c.contacts.webinars}</T>.</p>
          </section>
        </div>
      </main>

      <footer className="footer">
        <div className="container">MVT Offer Library · Internal use only.</div>
      </footer>
    </>
  );
}
