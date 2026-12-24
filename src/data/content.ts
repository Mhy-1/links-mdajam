import type { Schedule } from '../engine/schedule.ts';
import { safeHref } from '../lib/safe-href.ts';

export interface Profile {
  name: string;
  profession: string;
  bio: string;
  specialties: string[];
  imageUrl: string;
}

export interface LinkItem extends Schedule {
  id: string;
  name: string;
  href: string;
  iconUrl: string;
}

export interface PageContent {
  profile: Profile;
  links: LinkItem[];
}

type Unchecked = Record<string, unknown>;

/** `public/links.json`, as an owner writes it. Icons and the portrait are paths on this site. */
export interface LinksFile {
  profile: Unchecked;
  links: Unchecked[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function toLink(record: Unchecked, index: number): LinkItem[] {
  const name = text(record.name);
  const href = safeHref(text(record.url));
  // A row that leads nowhere is worse than no row.
  if (!name || !href) return [];
  return [
    {
      id: `${index} ${href}`,
      name,
      href,
      iconUrl: text(record.icon),
      startsAt: text(record.startsAt) || null,
      endsAt: text(record.endsAt) || null,
    },
  ];
}

/**
 * The build has already checked this file. The page still trusts none of it,
 * because a page left open can meet a file from a later release.
 */
export function readLinksFile({ profile, links }: LinksFile): PageContent {
  const specialties = Array.isArray(profile.specialties) ? profile.specialties : [];
  return {
    profile: {
      name: text(profile.name),
      profession: text(profile.profession),
      bio: text(profile.bio),
      specialties: specialties.map(text).filter((specialty) => specialty !== ''),
      imageUrl: text(profile.image),
    },
    links: links.flatMap(toLink),
  };
}
