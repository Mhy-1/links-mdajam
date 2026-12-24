/**
 * When an open page should look at the clock again.
 *
 * A single timer aimed straight at a boundary fails in two ways. setTimeout
 * holds its delay in a signed 32-bit integer, so anything beyond 24.8 days
 * fires at once. And a timer does not count the hours a laptop spends asleep.
 * Sleeping at most one minute at a time rules out both: whatever happened in
 * between, the page reads the real clock again within a minute of waking.
 */

export const LONGEST_SLEEP = 60_000;

export interface Wake {
  delay: number;
  /** `boundary` when a link changes at this wake, `checkpoint` otherwise. */
  reason: 'boundary' | 'checkpoint';
}

export function planWake(now: number, boundary: number | null): Wake {
  const toCheckpoint = LONGEST_SLEEP - (((now % LONGEST_SLEEP) + LONGEST_SLEEP) % LONGEST_SLEEP);
  if (boundary === null || boundary - now > toCheckpoint) {
    return { delay: toCheckpoint, reason: 'checkpoint' };
  }
  return { delay: Math.max(0, boundary - now), reason: 'boundary' };
}
