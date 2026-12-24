import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readLinksFile, type LinksFile } from '../src/data/content.ts';
import { decide } from '../src/engine/schedule.ts';

const PROFILE_FIELDS = ['name', 'profession', 'bio', 'specialties', 'image'];
const LINK_FIELDS = ['name', 'url', 'icon', 'startsAt', 'endsAt'];

/**
 * The page hides a link it cannot trust, which is right for a visitor and easy
 * for the owner to miss. So a mistake in links.json fails the build instead, and
 * the release that is online stays online.
 */
export function checkLinks(file: LinksFile, publicDir: string): void {
  const complain = (about: string, problem: string): never => {
    throw new Error(`links.json: ${about} ${problem}.`);
  };
  const checkFields = (about: string, record: object, known: string[]) => {
    const unknown = Object.keys(record).find((field) => !known.includes(field));
    if (unknown) complain(about, `has an unknown field, ${unknown}`);
  };
  const checkImage = (about: string, path: string) => {
    if (path && !existsSync(join(publicDir, path))) complain(about, `has no image at ${path}`);
  };

  const { profile } = readLinksFile(file);
  checkFields('the profile', file.profile, PROFILE_FIELDS);
  checkImage('the profile', profile.imageUrl);
  if (!profile.name) complain('the profile', 'has no name');

  for (const record of file.links) {
    const about = JSON.stringify(record.name ?? record.url ?? record);
    // A misspelt or mistyped date would read as no date, and the link would never expire.
    checkFields(about, record, LINK_FIELDS);
    const odd = LINK_FIELDS.find((field) => field in record && typeof record[field] !== 'string');
    if (odd) complain(about, `has a field that is not text, ${odd}`);

    const link = readLinksFile({ ...file, links: [record] }).links[0];
    if (!link) return complain(about, 'needs a name and a web, mail or phone address');
    const { phase } = decide(link, 0);
    if (phase === 'unreadable') complain(about, 'has a date that cannot be read');
    if (phase === 'empty') complain(about, 'ends before it starts');
    checkImage(about, link.iconUrl);
  }
}
