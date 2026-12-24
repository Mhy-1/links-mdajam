import { nextChange as findNextChange, parseInstant } from '../engine/schedule.ts';
import { planWake } from '../engine/wake.ts';
import { clockText, LINKS, MINUTE, type LabLink } from './day.ts';
import type { Outcome, Setup } from './simulate.ts';

export interface Verdict {
  shown: boolean;
  reason: string;
  /** The page shows something its owner has already withdrawn. */
  outdated: boolean;
}

const at = (value: string | null) => {
  const instant = parseInstant(value);
  return typeof instant === 'number' ? clockText(instant) : '';
};

/** Why one link is, or is not, on the page. */
export function explainLink(link: LabLink, { view, loadedAt }: Outcome, now: number): Verdict {
  const hidden = (reason: string): Verdict => ({ shown: false, reason, outdated: false });
  if (loadedAt === null) return hidden('Never received');

  const entry = view.decisions.find((candidate) => candidate.link.id === link.id);
  if (!entry) {
    const switchedOff = link.switchedOffAt !== null && loadedAt >= link.switchedOffAt;
    return hidden(switchedOff ? `Switched off by hand at ${clockText(link.switchedOffAt!)}` : `Held back by the server at ${clockText(loadedAt)}`);
  }

  switch (entry.decision.phase) {
    case 'always': {
      const outdated = link.switchedOffAt !== null && now >= link.switchedOffAt;
      return {
        shown: true,
        reason: outdated ? `Switched off at ${clockText(link.switchedOffAt!)}, after this copy was saved` : 'No dates, always shown',
        outdated,
      };
    }
    case 'live':
      return { shown: true, reason: `Live until ${at(link.endsAt)}`, outdated: false };
    case 'upcoming':
      return hidden(`Starts at ${at(link.startsAt)}`);
    case 'ended':
      return hidden(`Ended at ${at(link.endsAt)}`);
    case 'unreadable':
      return hidden('End date unreadable, so hidden');
    case 'empty':
      return hidden('Ends before it starts');
  }
}

export interface Fact {
  title: string;
  body: string;
}

const names = (links: LabLink[]) =>
  new Intl.ListFormat('en', { type: 'conjunction' }).format(links.map((link) => link.name));

export function duration(milliseconds: number): string {
  const minutes = Math.round(milliseconds / MINUTE);
  const hours = Math.floor(minutes / 60);
  const parts = [hours > 0 && `${hours} h`, (minutes % 60 > 0 || hours === 0) && `${minutes % 60} min`];
  return parts.filter(Boolean).join(' ');
}

function savedCopy({ situation }: Setup, { view, settled }: Outcome, now: number, loadedAt: number): string {
  const age = view.snapshot.age ? `, ${duration(view.snapshot.age)} old` : '';
  if (situation === 'open') {
    return `Last refreshed ${clockText(loadedAt)}. An open page asks the server again every 15 minutes.`;
  }
  if (situation === 'offline') {
    return `Saved ${clockText(loadedAt)}${age}. No answer, so it stays, with a note that says how old it is.`;
  }
  const change = settled
    ? ` The answer then changes the list to ${names(settled)}.`
    : ` The answer then arrives and changes nothing at ${clockText(now)}.`;
  return `Saved ${clockText(loadedAt)}${age}. Shown at once, while the server is asked.${change}`;
}

function nextLook({ view }: Outcome, now: number): string {
  const boundary = view.nextChange;
  if (boundary === null) return 'No dated link here changes again. The page still reads the clock every minute.';
  const changing = LINKS.filter((link) => view.decisions.some((entry) => entry.link.id === link.id)).filter(
    (link) => findNextChange([link], now) === boundary,
  );
  const when = `${clockText(boundary)}, in ${duration(boundary - now)}, for ${names(changing)}.`;
  return planWake(now, boundary).reason === 'boundary'
    ? `${when} The timer is set for that exact moment.`
    : `${when} Until then it wakes every minute, so a laptop that slept catches up within one.`;
}

function filteredOnce({ situation }: Setup, { filteredOnce: { stillShown, missed } }: Outcome): string {
  if (stillShown.length + missed.length === 0) return 'So far, the same list. The difference starts at 12:00.';
  const faults = [stillShown.length > 0 && `still show ${names(stillShown)}`, missed.length > 0 && `miss ${names(missed)}`];
  return `${situation === 'open' ? 'Checking dates only at load' : 'Saving the list without its dates'} would ${faults.filter(Boolean).join(' and ')}.`;
}

/** What the cache did, when the page looks again, and what a simpler page would get wrong. */
export function explainPage(setup: Setup, outcome: Outcome): Fact[] {
  const { now } = setup;
  if (outcome.loadedAt === null) {
    return [
      { title: 'Saved copy', body: 'None. A page can only repeat what it has heard once.' },
      { title: 'Next look', body: 'When the visitor tries again or the connection returns, and every 15 minutes.' },
      { title: 'What is left', body: 'One link that needs no server, to the owner’s main site.' },
    ];
  }
  return [
    { title: 'Saved copy', body: savedCopy(setup, outcome, now, outcome.loadedAt) },
    { title: 'Next look', body: nextLook(outcome, now) },
    { title: 'Without the re-check', body: filteredOnce(setup, outcome) },
  ];
}
