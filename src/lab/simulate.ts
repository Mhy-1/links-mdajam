import { viewPage, type PageView } from '../engine/page-view.ts';
import { decide, parseInstant } from '../engine/schedule.ts';
import { REFRESH_AFTER } from '../engine/snapshot.ts';
import { CLOSING, LINKS, OPENING, type LabLink } from './day.ts';

export const SITUATIONS = ['open', 'reopened', 'offline', 'first'] as const;
export type Situation = (typeof SITUATIONS)[number];

export interface Setup {
  situation: Situation;
  now: number;
  /** Whether the server applies the list rule from the README. */
  privateServer: boolean;
}

export interface Outcome {
  /** What the visitor sees first. */
  view: PageView<LabLink>;
  /** When the links in that view left the server, or null if they never did. */
  loadedAt: number | null;
  /** What replaces it once the server answers, when that is a different list. */
  settled: LabLink[] | null;
  /** The same moment on a page that filtered once, at load, and kept the result. */
  filteredOnce: { stillShown: LabLink[]; missed: LabLink[] };
}

/** What the server would send at a given time. */
function serverAnswer(at: number, privateServer: boolean): LabLink[] {
  return LINKS.filter((link) => link.switchedOffAt === null || at < link.switchedOffAt).filter(
    (link) => !privateServer || decide(link, at).visible,
  );
}

/** An open page asks again every fifteen minutes, on the same rule as the real one. */
const lastRefresh = (now: number) => OPENING + Math.floor((now - OPENING) / REFRESH_AFTER) * REFRESH_AFTER;

export function simulate({ situation, now, privateServer }: Setup): Outcome {
  if (situation === 'first') {
    const view = viewPage<LabLink>({ links: [], savedAt: null, connection: 'failed', now });
    return { view, loadedAt: null, settled: null, filteredOnce: { stillShown: [], missed: [] } };
  }

  const loadedAt = situation === 'open' ? lastRefresh(now) : OPENING;
  const view = viewPage({
    links: serverAnswer(loadedAt, privateServer),
    savedAt: loadedAt,
    connection: situation === 'open' ? 'answered' : situation === 'offline' ? 'failed' : 'waiting',
    now,
  });

  const settled =
    situation === 'reopened'
      ? viewPage({ links: serverAnswer(now, privateServer), savedAt: now, connection: 'answered', now }).visible
      : null;

  const keptFromLoad = LINKS.filter((link) => decide(link, OPENING).visible);
  return {
    view,
    loadedAt,
    settled: settled && differ(settled, view.visible) ? settled : null,
    filteredOnce: {
      stillShown: keptFromLoad.filter((link) => !decide(link, now).visible),
      missed: LINKS.filter((link) => decide(link, now).visible && !keptFromLoad.includes(link)),
    },
  };
}

const differ = (a: LabLink[], b: LabLink[]) => a.map(({ id }) => id).join() !== b.map(({ id }) => id).join();

/** Every instant on the lab's day when something happens, in order. */
export const CHANGES: number[] = [
  ...new Set(
    LINKS.flatMap((link) => [parseInstant(link.startsAt), parseInstant(link.endsAt), link.switchedOffAt]).filter(
      (at): at is number => typeof at === 'number' && at > OPENING && at < CLOSING,
    ),
  ),
].sort((a, b) => a - b);

