const DAY = 86_400_000;
const text = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', options);
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };

/** `18:00` today, `Thu 18:00` this week, `4 May` or `4 May 2027` beyond that. */
export function formatInstant(instant: number, now: number): string {
  const at = new Date(instant);
  const today = new Date(now);
  if (at.toDateString() === today.toDateString()) return text(TIME).format(at);
  if (Math.abs(instant - now) < 6 * DAY) return text({ weekday: 'short', ...TIME }).format(at).replace(',', '');
  const sameYear = at.getFullYear() === today.getFullYear();
  return text({ day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(at);
}
