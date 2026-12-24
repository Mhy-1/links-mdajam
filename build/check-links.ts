import { readLinks, type LinksFile } from '../src/data/content.ts';
import { decide } from '../src/engine/schedule.ts';

const PROFILE = ['name', 'nameArabic', 'profession', 'professionArabic'];
const LINK = ['name', 'nameArabic', 'url', 'startsAt', 'endsAt'];

/**
 * The page hides a link it cannot trust, which is right for a visitor and easy
 * for the owner to miss. So a mistake in links.json fails the build instead, and
 * the release that is online stays online.
 */
export function checkLinks({ profile, links }: LinksFile): void {
  for (const field of PROFILE) {
    if (typeof profile[field] !== 'string' || !profile[field]) throw new Error(`links.json: the profile needs a ${field}.`);
  }
  for (const record of links) {
    const complain = (problem: string) => {
      throw new Error(`links.json: ${JSON.stringify(record.name ?? record.url ?? record)} ${problem}.`);
    };
    // A misspelt or mistyped date would read as no date, and the link would never expire.
    for (const [field, value] of Object.entries(record)) {
      if (!LINK.includes(field)) complain(`has an unknown field, ${field}`);
      if (typeof value !== 'string') complain(`has a field that is not text, ${field}`);
    }
    const [link] = readLinks({ links: [record] });
    if (!link) return complain('needs a name and a web, mail or phone address');
    const { phase } = decide(link, 0);
    if (phase === 'unreadable') complain('has a date that cannot be read');
    if (phase === 'empty') complain('ends before it starts');
  }
}
