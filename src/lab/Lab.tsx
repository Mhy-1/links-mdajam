import { useEffect, useState } from 'react';
import { site } from '../site.ts';
import { MoonIcon, NextIcon, PreviousIcon, SunIcon } from '../ui/icons.tsx';
import { useLight } from '../ui/useLight.ts';
import { clockText, CLOSING, LINKS, OPENING, type LabLink } from './day.ts';
import { explainLink, explainPage } from './explain.ts';
import { CHANGES, simulate, SITUATIONS, type Outcome, type Setup, type Situation } from './simulate.ts';
import { Stage } from './Stage.tsx';

const LABELS: Record<Situation, [title: string, detail: string]> = {
  open: ['Left open', 'Loaded at 06:00 and never closed'],
  reopened: ['Closed, then reopened', 'Saved at 06:00, opened again now'],
  offline: ['Reopened offline', 'Saved at 06:00, no connection now'],
  first: ['First visit, server down', 'Nothing saved, no answer'],
};

const REPOSITORY = 'https://github.com/Mhy-1/links-mdajam';

/** The setup lives in the address, so a particular moment can be linked to. */
function readAddress(): Setup {
  const query = new URLSearchParams(location.search);
  const situation = SITUATIONS.find((name) => name === query.get('page')) ?? 'open';
  const time = Date.parse(`2026-03-20T${query.get('at') ?? '12:00'}:00Z`);
  const isOnTheDay = time >= OPENING && time <= CLOSING;
  return { situation, now: isOnTheDay ? time : Date.UTC(2026, 2, 20, 12), privateServer: query.has('private') };
}

function writeAddress({ situation, now, privateServer }: Setup) {
  history.replaceState(null, '', `?page=${situation}&at=${clockText(now)}${privateServer ? '&private' : ''}`);
}

export function Lab() {
  const [setup, setSetup] = useState(readAddress);
  const { light, toggle } = useLight();
  const { situation, now, privateServer } = setup;
  const outcome = simulate(setup);
  const verdicts = LINKS.map((link) => ({ link, verdict: explainLink(link, outcome, now) }));
  const change = (part: Partial<Setup>) => setSetup((before) => ({ ...before, ...part }));

  // Browsers limit how often the address may change, so wait for the drag to rest.
  useEffect(() => {
    const timer = setTimeout(() => writeAddress(setup), 200);
    return () => clearTimeout(timer);
  }, [setup]);

  const earlier = CHANGES.findLast((at) => at < now);
  const later = CHANGES.find((at) => at > now);

  return (
    <main className="lab">
      <header className="lab-header">
        <nav aria-label="Site">
          <a className="text-button" href="/">
            Back to the links
          </a>
          <button type="button" className="text-button" onClick={toggle}>
            {light === 'day' ? <MoonIcon /> : <SunIcon />}
            {light === 'day' ? 'Night light' : 'Day light'}
          </button>
        </nav>
        <h1>A link expires while the page is open, closed or offline. What does the visitor see?</h1>
        <p>
          Drag the clock. The code that runs the link page decides what is visible and says why. These links are
          fictional, and nothing here uses the network.
        </p>
        <fieldset className="situations">
          <legend className="unseen">State of the page</legend>
          {SITUATIONS.map((name) => (
            <label key={name}>
              <input
                type="radio"
                name="situation"
                value={name}
                checked={situation === name}
                onChange={() => change({ situation: name })}
              />
              <b>{LABELS[name][0]}</b>
              <span>{LABELS[name][1]}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <Stage now={now} verdicts={verdicts} onChange={(time) => change({ now: time })} />

      <div className="lab-controls">
        <div className="steps">
          <button type="button" className="text-button" disabled={!earlier} onClick={() => earlier && change({ now: earlier })}>
            <PreviousIcon /> Previous
          </button>
          <button type="button" className="text-button" disabled={!later} onClick={() => later && change({ now: later })}>
            Next change <NextIcon />
          </button>
        </div>
        <div className="rule">
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={privateServer}
              aria-describedby="rule-effect"
              onChange={(event) => change({ privateServer: event.target.checked })}
            />
            <span>Server holds back links that are not live</span>
          </label>
          <p id="rule-effect">
            {privateServer
              ? 'Nobody can read a future link early. The price: an open page learns of it at its next refresh, and an offline copy never does.'
              : 'Hiding happens in the browser, so a curious visitor can still read a future link in the server’s answer.'}
          </p>
        </div>
      </div>

      <div className="findings">
        <PagePreview outcome={outcome} now={now} />
        <dl className="facts">
          {explainPage(setup, outcome).map(({ title, body }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{body}</dd>
            </div>
          ))}
        </dl>
      </div>

      <footer className="lab-footer">
        <a className="text-button" href={`${REPOSITORY}/tree/main/src/engine`}>
          Read the engine
        </a>
        <a className="text-button" href={REPOSITORY}>
          About this project
        </a>
      </footer>
    </main>
  );
}

const noteFor = (link: LabLink, now: number) =>
  link.endsAt && Date.parse(link.endsAt) > now ? `Until ${clockText(Date.parse(link.endsAt))}` : `${link.id}.example`;

/** The list as a visitor would see it at this moment. */
function PagePreview({ outcome, now }: { outcome: Outcome; now: number }) {
  const { view, loadedAt } = outcome;
  return (
    <section className="preview" aria-labelledby="preview-title">
      <h2 id="preview-title">On the page at {clockText(now)}</h2>
      {view.mode === 'unavailable' ? (
        <p>
          The links did not load. Check your connection and try again, or go straight to {new URL(site.home).hostname}.
        </p>
      ) : (
        <>
          <ul>
            {view.visible.map((link) => (
              <li key={link.id}>
                <b>{link.name}</b>
                <span>{noteFor(link, now)}</span>
              </li>
            ))}
          </ul>
          {view.mode === 'offline' && loadedAt !== null && (
            <p>The server is out of reach. These links were saved {clockText(loadedAt)}.</p>
          )}
        </>
      )}
    </section>
  );
}
