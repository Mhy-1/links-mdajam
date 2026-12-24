import type { LinkItem, PageContent, Profile } from '../data/content.ts';
import { readCopy, writeCopy, type SavedCopy, type Store } from '../data/saved-copy.ts';
import { viewPage, type Connection, type PageView } from '../engine/page-view.ts';
import { shouldRefresh, type RefreshTrigger } from '../engine/snapshot.ts';
import { planWake } from '../engine/wake.ts';

/** The parts of the browser a visit depends on. Tests pass their own. */
export interface Host {
  now(): number;
  isHidden(): boolean;
  setTimer(run: () => void, delay: number): number;
  clearTimer(id: number): void;
  store: Store;
}

export interface VisitState {
  view: PageView<LinkItem>;
  profile: Profile | null;
  savedAt: number | null;
  now: number;
}

/**
 * One open page: it starts from the saved copy, asks the server, and keeps
 * looking at the clock. It has no opinion about how any of this is drawn.
 */
export function openVisit(load: () => Promise<PageContent>, host: Host) {
  let copy: SavedCopy | null = readCopy(host.store);
  let connection: Connection = 'waiting';
  let last = { triedAt: 0, failed: false };
  let isAsking = false;
  let timer = 0;
  let state = look();
  const listeners = new Set<() => void>();

  function look(): VisitState {
    const now = host.now();
    const view = viewPage({ links: copy?.content.links ?? [], savedAt: copy?.savedAt ?? null, connection, now });
    const hasContent = view.mode !== 'loading' && view.mode !== 'unavailable';
    return { view, now, savedAt: copy?.savedAt ?? null, profile: hasContent ? (copy?.content.profile ?? null) : null };
  }

  /** Judge everything again by the clock now, then set one short timer. */
  function update() {
    state = look();
    listeners.forEach((listener) => listener());

    host.clearTimer(timer);
    // Nobody is looking, so nothing needs to be right until they are.
    if (host.isHidden()) return;
    timer = host.setTimer(() => {
      update();
      void refresh('tick');
    }, planWake(host.now(), state.view.nextChange).delay);
  }

  async function refresh(trigger: RefreshTrigger) {
    if (isAsking || !shouldRefresh(trigger, last, host.now())) return;
    isAsking = true;
    last = { triedAt: host.now(), failed: false };
    try {
      copy = { content: await load(), savedAt: host.now() };
      connection = 'answered';
      writeCopy(host.store, copy);
    } catch {
      last.failed = true;
      connection = 'failed';
    }
    isAsking = false;
    update();
  }

  update();
  void refresh('load');

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Timers are throttled in the background and frozen during sleep, so call this on every way back. */
    comeBack() {
      update();
      if (!host.isHidden()) void refresh('return');
    },
    retry: () => void refresh('load'),
  };
}

export type Visit = ReturnType<typeof openVisit>;

export function openBrowserVisit(load: () => Promise<PageContent>): Visit {
  const visit = openVisit(load, {
    now: () => Date.now(),
    isHidden: () => document.hidden,
    setTimer: (run, delay) => window.setTimeout(run, delay),
    clearTimer: (id) => window.clearTimeout(id),
    store: safeStorage(),
  });
  document.addEventListener('visibilitychange', visit.comeBack);
  for (const event of ['pageshow', 'focus', 'online']) addEventListener(event, visit.comeBack);
  return visit;
}

/** Reading `localStorage` itself throws when the visitor blocks site data. */
function safeStorage(): Store {
  try {
    return localStorage;
  } catch {
    return { getItem: () => null, setItem() {}, removeItem() {} };
  }
}
