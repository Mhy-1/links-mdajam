/**
 * The one definition of when a link is visible.
 *
 * A window is half-open: a link is live from its start instant up to, but not
 * including, its end instant. Two links that hand over at 12:00 are therefore
 * never both shown and never both hidden.
 *
 * Nothing here reads the clock. Callers pass `now` as epoch milliseconds.
 */

export interface Schedule {
  startsAt: string | null;
  endsAt: string | null;
}

export type Phase =
  /** No dates: always visible. */
  | 'always'
  | 'live'
  | 'upcoming'
  | 'ended'
  /** A date is present but cannot be read, so the window cannot be trusted. */
  | 'unreadable'
  /** The end is not after the start, so no instant is inside the window. */
  | 'empty';

export interface Decision {
  phase: Phase;
  visible: boolean;
  /** The next instant this decision can change, or null if it never will. */
  changesAt: number | null;
}

type Edge = number | null | 'unreadable';

const ISO_INSTANT =
  /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2})(\.\d{1,9})?)?\s?(Z|[+-]\d{2}:?\d{2})?)?$/i;

/**
 * Reads an ISO date, with or without a time and an offset. A value without an
 * offset is read as UTC, because the alternative is a different instant for
 * every visitor.
 */
export function parseInstant(value: string | null | undefined): Edge {
  const text = value?.trim() ?? '';
  if (text === '') return null;

  const match = ISO_INSTANT.exec(text);
  if (!match) return 'unreadable';

  const [, day, time = '00:00', seconds = '00', fraction = '', zone = 'Z'] = match;
  const milliseconds = fraction.slice(0, 4);
  const offset = /^[+-]\d{4}$/.test(zone) ? `${zone.slice(0, 3)}:${zone.slice(3)}` : zone;
  const instant = Date.parse(`${day}T${time}:${seconds}${milliseconds}${offset.toUpperCase()}`);

  return Number.isNaN(instant) || !isCalendarDay(day) ? 'unreadable' : instant;
}

/** Some engines roll 31 February over into March instead of rejecting it. */
function isCalendarDay(day = ''): boolean {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(midnight) && new Date(midnight).toISOString().startsWith(day);
}

export function decide(schedule: Schedule, now: number): Decision {
  const start = parseInstant(schedule.startsAt);
  const end = parseInstant(schedule.endsAt);

  // Someone meant to limit this link. If the limit is illegible, hide it.
  if (start === 'unreadable' || end === 'unreadable') {
    return { phase: 'unreadable', visible: false, changesAt: null };
  }
  if (start === null && end === null) {
    return { phase: 'always', visible: true, changesAt: null };
  }
  if (start !== null && end !== null && end <= start) {
    return { phase: 'empty', visible: false, changesAt: null };
  }
  if (start !== null && now < start) {
    return { phase: 'upcoming', visible: false, changesAt: start };
  }
  if (end !== null && now >= end) {
    return { phase: 'ended', visible: false, changesAt: null };
  }
  return { phase: 'live', visible: true, changesAt: end };
}

/** The earliest instant after `now` at which any of the schedules changes. */
export function nextChange(schedules: readonly Schedule[], now: number): number | null {
  let next: number | null = null;
  for (const schedule of schedules) {
    const { changesAt } = decide(schedule, now);
    if (changesAt !== null && (next === null || changesAt < next)) next = changesAt;
  }
  return next;
}
