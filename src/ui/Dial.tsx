import { useEffect, type CSSProperties } from 'react';
import { pad, readDial } from '../lib/dial.ts';

/** Hours after 6 or 18. The three around noon would sit under the links. */
const MARKS = [1, 2, 3, 4, 8, 9, 10, 11];

/**
 * The scale around the page and the time at the edge of the light. The light
 * itself is in the HTML, so it is there before any script runs.
 */
export function Dial({ now }: { now: number }) {
  const { angle, firstHour, time } = readDial(new Date(now));

  useEffect(() => {
    document.documentElement.style.setProperty('--edge', `${angle}deg`);
  }, [angle]);

  return (
    <div className="dial" aria-hidden="true">
      {MARKS.map((step) => (
        <span className="hour" key={step} style={{ '--turn': `${step * 15}deg` } as CSSProperties}>
          <i />
          <b>{pad((firstHour + step) % 24)}</b>
        </span>
      ))}
      <span className="dial-time">{time}</span>
    </div>
  );
}
