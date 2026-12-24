import { useSyncExternalStore } from 'react';
import { formatInstant, listDirection } from '../lib/format.ts';
import { site } from '../site.ts';
import { Dial } from '../ui/Dial.tsx';
import { Face } from '../ui/Face.tsx';
import { MoonIcon, SunIcon } from '../ui/icons.tsx';
import { useLight } from '../ui/useLight.ts';
import { LinkRow } from './LinkRow.tsx';
import type { Visit } from './session.ts';
import { ShareDialog } from './ShareDialog.tsx';

const homeHost = new URL(site.home).hostname;

export function LinkPage({ visit }: { visit: Visit }) {
  const { view, profile, savedAt, now } = useSyncExternalStore(visit.subscribe, visit.getState);
  const { light, toggle } = useLight();
  const name = profile?.name || site.owner;

  return (
    <>
      <Dial now={now} />
      <main className="page">
        <header className="profile">
          <Face className="portrait" src={profile?.imageUrl ?? ''} name={name} size={128} />
          <h1 dir="auto">{name}</h1>
          {profile?.profession && (
            <p className="profession" dir="auto">
              {profile.profession}
            </p>
          )}
          {profile?.bio && (
            <p className="bio" dir="auto">
              {profile.bio}
            </p>
          )}
          {profile && profile.specialties.length > 0 && (
            <ul className="specialties" aria-label="Specialties" dir={listDirection(profile.specialties)}>
              {profile.specialties.map((specialty) => (
                <li key={specialty}>
                  <bdi>{specialty}</bdi>
                </li>
              ))}
            </ul>
          )}
        </header>

        {view.mode === 'offline' && savedAt !== null && (
          <p className="notice" role="status">
            The server is out of reach. These links were saved {formatInstant(savedAt, now)}.{' '}
            <button type="button" className="inline-button" onClick={visit.retry}>
              Try again
            </button>
          </p>
        )}

        {view.mode === 'loading' && (
          <div className="waiting" role="status">
            <span className="unseen">Loading links</span>
            <i />
            <i />
            <i />
          </div>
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
        {view.visible.length > 0 && (
          <nav aria-label="Links">
            <ul className="links" dir={listDirection(view.visible.map((link) => link.name))}>
              {view.visible.map((link) => (
                <LinkRow key={link.id} link={link} now={now} />
              ))}
            </ul>
          </nav>
        )}
        {view.mode !== 'loading' && view.mode !== 'unavailable' && view.visible.length === 0 && (
          <section className="message">
            <h2>No links are live right now</h2>
            <p>
              Come back later, or go to <a href={site.home}>{homeHost}</a>.
            </p>
          </section>
        )}

        {view.mode !== 'loading' && (
          <footer className="footer">
            <div className="footer-actions">
              <ShareDialog />
              <button type="button" className="text-button" onClick={toggle}>
                {light === 'day' ? <MoonIcon /> : <SunIcon />}
                {light === 'day' ? 'Night light' : 'Day light'}
              </button>
              <a className="text-button" href="/lab">
                How links keep time
              </a>
            </div>
            <p>This page sets no cookies and counts nothing.</p>
          </footer>
        )}
      </main>
    </>
  );
}
