import type { LinkItem, PageContent, Profile } from './content.ts';
import { safeHref } from '../lib/safe-href.ts';

/**
 * The key is new on purpose. The previous release read `linktree_data` in a
 * different shape, so sharing that key would break it after a rollback.
 */
const KEY = 'links:page:v2';
const RETIRED_KEYS = ['linktree_data', 'linktree_theme'];

export interface SavedCopy {
  savedAt: number;
  content: PageContent;
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string';
const isDate = (value: unknown): value is string | null => value === null || isText(value);

const isLink = (value: unknown): value is LinkItem =>
  isRecord(value) &&
  [value.id, value.name, value.href, value.iconUrl].every(isText) &&
  safeHref(value.href as string) !== null &&
  isDate(value.startsAt) &&
  isDate(value.endsAt);

const isProfile = (value: unknown): value is Profile =>
  isRecord(value) &&
  [value.name, value.profession, value.bio, value.imageUrl].every(isText) &&
  Array.isArray(value.specialties) &&
  value.specialties.every(isText);

/** Storage belongs to the visitor and may hold anything, so check all of it. */
export function readCopy(store: Store): SavedCopy | null {
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? 'null');
    if (!isRecord(saved) || !Number.isFinite(saved.savedAt) || !isRecord(saved.content)) return null;
    const { profile, links } = saved.content;
    if (!isProfile(profile)) return null;
    if (!Array.isArray(links) || !links.every(isLink)) return null;
    return { savedAt: saved.savedAt as number, content: { profile, links } };
  } catch {
    return null;
  }
}

/** Saving can fail when storage is full or blocked. The page then works without a copy. */
export function writeCopy(store: Store, copy: SavedCopy): void {
  try {
    store.setItem(KEY, JSON.stringify(copy));
    for (const key of RETIRED_KEYS) store.removeItem(key);
  } catch {
    // The visit continues from memory.
  }
}
