import type { Schedule } from '../engine/schedule.ts';
import { safeHref } from '../lib/safe-href.ts';

export interface LinkItem extends Schedule {
  id: string;
  name: string;
  nameArabic: string;
  href: string;
}

/** `public/links.json`, as an owner writes it. */
export interface LinksFile {
  /** The names at the top of the page. The build writes them into index.html. */
  profile: Record<string, unknown>;
  links: Record<string, unknown>[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * The build has already checked this file. The page still trusts none of it,
 * because a page left open can meet a file from a later release.
 */
export function readLinks({ links }: Pick<LinksFile, 'links'>): LinkItem[] {
  return links.flatMap((record, index) => {
    const name = text(record.name);
    const href = safeHref(text(record.url));
    // A row that leads nowhere is worse than no row.
    if (!name || !href) return [];
    return [
      {
        id: `${index} ${href}`,
        name,
        nameArabic: text(record.nameArabic),
        href,
        startsAt: text(record.startsAt) || null,
        endsAt: text(record.endsAt) || null,
      },
    ];
  });
}
