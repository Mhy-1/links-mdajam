import { decide, nextChange, type Decision, type Schedule } from './schedule.ts';
import { judgeSnapshot, type SnapshotVerdict } from './snapshot.ts';

/** What the page last heard from the server during this visit. */
export type Connection = 'waiting' | 'answered' | 'failed';

export interface PageView<Link extends Schedule> {
  /**
   * `loading`      nothing to show yet, an answer is on its way
   * `unavailable`  nothing to show and no answer
   * `current`      the server answered during this visit
   * `saved`        an earlier copy, while an answer is on its way
   * `offline`      an earlier copy, because no answer came
   */
  mode: 'loading' | 'unavailable' | 'current' | 'saved' | 'offline';
  visible: Link[];
  decisions: { link: Link; decision: Decision }[];
  nextChange: number | null;
  snapshot: SnapshotVerdict;
}

/**
 * Everything the page shows, from three inputs: the links it holds, what the
 * server last said, and the time. The link page and the schedule lab both call
 * this, so the lab cannot drift from the behaviour it explains.
 */
export function viewPage<Link extends Schedule>(input: {
  links: readonly Link[];
  savedAt: number | null;
  connection: Connection;
  now: number;
}): PageView<Link> {
  const { links, savedAt, connection, now } = input;
  const snapshot = judgeSnapshot(savedAt, now);

  if (connection !== 'answered' && !snapshot.usable) {
    return {
      mode: connection === 'failed' ? 'unavailable' : 'loading',
      visible: [],
      decisions: [],
      nextChange: null,
      snapshot,
    };
  }

  const decisions = links.map((link) => ({ link, decision: decide(link, now) }));
  return {
    mode: connection === 'answered' ? 'current' : connection === 'failed' ? 'offline' : 'saved',
    visible: decisions.filter(({ decision }) => decision.visible).map(({ link }) => link),
    decisions,
    nextChange: nextChange(links, now),
    snapshot,
  };
}
