/**
 * The page is lit like a wall sundial. The edge of the light hangs from the
 * portrait and turns fifteen degrees an hour: 6 is level on the left, 12 points
 * straight down and 18 is level on the right. The other twelve hours use the
 * same face, so 18 to 6 crosses it again.
 */
export interface DialReading {
  /** Degrees the edge has turned since 6:00 or 18:00, from 0 to 180. */
  angle: number;
  /** The hour the face starts from. */
  firstHour: 6 | 18;
  /** Local time as HH:MM. */
  time: string;
}

export function readDial(at: Date): DialReading {
  const hours = at.getHours() + at.getMinutes() / 60;
  const isDay = hours >= 6 && hours < 18;
  return {
    angle: (((hours + 18) % 24) % 12) * 15,
    firstHour: isDay ? 6 : 18,
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
  };
}

export const pad = (value: number): string => String(value).padStart(2, '0');
