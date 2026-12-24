/**
 * The saved copy of the page: what may be shown before, or instead of, an
 * answer from the server.
 *
 * Age never makes a scheduled link wrong, because dates travel with the copy
 * and are judged again at every render. Age only makes it likelier that the
 * owner has since edited something, so an old copy is still shown, labelled
 * when it cannot be refreshed, and dropped after thirty days.
 */

const MINUTE = 60_000;
export const REFRESH_AFTER = 15 * MINUTE;
export const KEEP_FOR = 30 * 24 * 60 * MINUTE;

export type SnapshotState = 'missing' | 'fresh' | 'stale' | 'too-old' | 'from-the-future';

export interface SnapshotVerdict {
  state: SnapshotState;
  usable: boolean;
  /** Milliseconds since the copy was saved, or null when that is unknowable. */
  age: number | null;
}

export function judgeSnapshot(savedAt: number | null, now: number): SnapshotVerdict {
  if (savedAt === null) return { state: 'missing', usable: false, age: null };

  const age = now - savedAt;
  // The device clock moved backwards. The copy is real, its age is not.
  if (age < 0) return { state: 'from-the-future', usable: true, age: null };
  if (age >= KEEP_FOR) return { state: 'too-old', usable: false, age };
  return { state: age < REFRESH_AFTER ? 'fresh' : 'stale', usable: true, age };
}

/**
 * `load` is a new visit and always asks. `return` covers coming back to the tab
 * or back online. `tick` is time passing on a page that stays open.
 */
export type RefreshTrigger = 'load' | 'return' | 'tick';

export function shouldRefresh(
  trigger: RefreshTrigger,
  last: { triedAt: number; failed: boolean },
  now: number,
): boolean {
  if (trigger === 'load') return true;
  if (trigger === 'return' && last.failed) return true;
  const elapsed = now - last.triedAt;
  return elapsed < 0 || elapsed >= REFRESH_AFTER;
}
