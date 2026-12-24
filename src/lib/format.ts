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

const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const LETTER = /\p{L}/u;

/** The direction most of these strings start in, for laying out a whole list. */
export function listDirection(strings: readonly string[]): 'ltr' | 'rtl' {
  const firstLetters = strings.map((value) => LETTER.exec(value)?.[0]).filter((letter) => letter !== undefined);
  const rtl = firstLetters.filter((letter) => RTL.test(letter)).length;
  return rtl > firstLetters.length / 2 ? 'rtl' : 'ltr';
}

/** The first letter of a name. The Arabic article is skipped, or half a list would read "ا". */
export function initial(name: string): string {
  return LETTER.exec(name.replace(/^\s*ال(?=\p{L})/u, ''))?.[0].toUpperCase() ?? '·';
}
