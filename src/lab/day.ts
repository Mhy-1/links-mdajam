import type { Schedule } from '../engine/schedule.ts';

/**
 * The fictional day the lab runs on: 20 March 2026, from 06:00 to 18:00. Lab
 * time is UTC so that every visitor sees the same day.
 */
export const OPENING = Date.UTC(2026, 2, 20, 6);
export const CLOSING = Date.UTC(2026, 2, 20, 18);
export const MINUTE = 60_000;

export interface LabLink extends Schedule {
  id: string;
  name: string;
  /** When the owner unticked "active" by hand. No date announces this. */
  switchedOffAt: number | null;
}

const link = (id: string, name: string, startsAt: string | null, endsAt: string | null, switchedOffAt: number | null = null) => ({
  id,
  name,
  startsAt,
  endsAt,
  switchedOffAt,
});

export const LINKS: LabLink[] = [
  link('portfolio', 'Portfolio', null, null),
  link('early', 'Early tickets', null, '2026-03-20 12:00:00.000Z'),
  link('standard', 'Standard tickets', '2026-03-20 12:00:00.000Z', '2026-03-20 17:00:00.000Z'),
  link('stream', 'Live stream', '2026-03-20 14:10:00.000Z', '2026-03-20 15:30:00.000Z'),
  link('booking', 'Booking form', null, null, Date.UTC(2026, 2, 20, 13)),
  link('press', 'Press kit', null, '2026-03-32 18:00:00.000Z'),
];

export const clockText = (instant: number): string => new Date(instant).toISOString().slice(11, 16);
