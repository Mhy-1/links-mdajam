import type { CSSProperties, PointerEvent } from 'react';
import { parseInstant } from '../engine/schedule.ts';
import { clockText, CLOSING, MINUTE, OPENING, type LabLink } from './day.ts';
import type { Verdict } from './explain.ts';

const HOURS = [6, 8, 10, 12, 14, 16, 18];
const share = (instant: number) => (Math.min(Math.max(instant, OPENING), CLOSING) - OPENING) / (CLOSING - OPENING);

/** Where the link's window falls on the day, as start and end fractions, or null when it cannot be read. */
function windowOf(link: LabLink): [number, number] | null {
  const start = parseInstant(link.startsAt);
  const end = link.switchedOffAt ?? parseInstant(link.endsAt);
  if (start === 'unreadable' || end === 'unreadable') return null;
  return [share(start ?? OPENING), share(end ?? CLOSING)];
}

interface StageProps {
  now: number;
  verdicts: { link: LabLink; verdict: Verdict }[];
  onChange: (now: number) => void;
}

/**
 * The same light as the link page, laid over a timeline. The shadow falls from
 * the pin to the current time, then bends and runs down through every link.
 */
export function Stage({ now, verdicts, onChange }: StageProps) {
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.buttons !== 1) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(Math.max((event.clientX - left) / width, 0), 1);
    onChange(OPENING + Math.round((fraction * (CLOSING - OPENING)) / MINUTE) * MINUTE);
  };

  return (
    <section className="stage" aria-label="Timeline" style={{ '--at': share(now) } as CSSProperties}>
      <div className="stage-glow" aria-hidden="true" />
      <div className="stage-shade" aria-hidden="true" />
      <span className="pin" aria-hidden="true" />

      <div className="track" onPointerDown={drag} onPointerMove={drag}>
        <output className="readout" htmlFor="clock">
          {clockText(now)}
        </output>
        <input
          id="clock"
          type="range"
          aria-label="Time of day"
          aria-valuetext={clockText(now)}
          min={0}
          max={(CLOSING - OPENING) / MINUTE}
          step={1}
          value={(now - OPENING) / MINUTE}
          onChange={(event) => onChange(OPENING + Number(event.target.value) * MINUTE)}
        />
        <div className="scale" aria-hidden="true">
          {HOURS.map((hour) => (
            <span key={hour} style={{ '--at': (hour - 6) / 12 } as CSSProperties}>
              {String(hour).padStart(2, '0')}
            </span>
          ))}
        </div>
        <ul className="lanes">
          {verdicts.map(({ link, verdict }) => {
            const span = windowOf(link);
            return (
              <li key={link.id} data-shown={verdict.shown} data-outdated={verdict.outdated}>
                <b>{link.name}</b>
                <span className="reason">
                  <em>{verdict.shown ? 'Shown' : 'Hidden'}</em> {verdict.reason}
                </span>
                <span
                  className="bar"
                  data-unreadable={span === null}
                  aria-hidden="true"
                  style={{ '--from': span?.[0] ?? 0, '--to': span?.[1] ?? 1 } as CSSProperties}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

