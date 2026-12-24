import { useSyncExternalStore } from 'react';
import { small, wide } from 'virtual:engraving';
import { formatInstant } from '../lib/format.ts';
import { site } from '../site.ts';
import { Engraving } from '../ui/Engraving.tsx';
import { LinkRow } from './LinkRow.tsx';
import type { Visit } from './session.ts';
import { ShareDialog } from './ShareDialog.tsx';

const homeHost = new URL(site.home).hostname;

/** On a wide page the mark stands across the first five rows, and each row is 23 lines tall. page.css says the same. */
const above = (5 * 23 - wide.height) / 2;
const bands = [0, 1, 2, 3, 4].map((row) => wide.cuts.filter(({ line }) => Math.floor((above + line) / 23) === row));

/** Everything below the names, which index.html already holds. */
export function LinkPage({ visit }: { visit: Visit }) {
  const { view, savedAt, now } = useSyncExternalStore(visit.subscribe, visit.getState);
  const isBare = view.mode !== 'loading' && view.visible.length === 0;

  return (
    <>
      <div className={isBare ? 'seal alone' : 'seal'}>
        <Engraving className="engraving" drawing={small} bands={[small.cuts]} />
      </div>
      <main className="list">
        {view.mode === 'offline' && savedAt !== null && (
          <p className="notice" role="status">
            You are offline. These links were saved {formatInstant(savedAt, now)}.{' '}
            <button type="button" className="inline-button" onClick={visit.retry}>
              Try again
            </button>
          </p>
        )}
        {view.mode === 'loading' && (
          <p className="unseen" role="status">
            Loading links
          </p>
        )}
        {view.mode === 'unavailable' && (
          <section className="message" role="alert">
            <h2>The links did not load</h2>
            <p>
              Check your connection and try again, or go straight to <a href={site.home}>{homeHost}</a>.
            </p>
            <button type="button" className="button" onClick={visit.retry}>
              Try again
            </button>
          </section>
        )}
        {isBare && view.mode !== 'unavailable' && (
          <section className="message">
            <h2>No links are live right now</h2>
            <p>
              Come back later, or go to <a href={site.home}>{homeHost}</a>.
            </p>
          </section>
        )}
        {!isBare && (
          <nav aria-label="Links">
            <Engraving className="engraving woven" drawing={wide} bands={bands} />
            <ul>
              {view.visible.map((link) => (
                <LinkRow key={link.id} link={link} now={now} />
              ))}
            </ul>
          </nav>
        )}
      </main>
      <footer>
        <ShareDialog />
      </footer>
    </>
  );
}
