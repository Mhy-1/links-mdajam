import type { LinkItem } from './content.ts';
import { safeHref } from '../lib/safe-href.ts';

/** The key changes with the shape, so that a release never reads another one's copy. */
const KEY = 'links:page:v3';
const RETIRED_KEYS = ['links:page:v2', 'links:light', 'linktree_data', 'linktree_theme'];

export interface SavedCopy {
  savedAt: number;
  links: LinkItem[];
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string';
const isDate = (value: unknown): value is string | null => value === null || isText(value);

const isLink = (value: unknown): value is LinkItem =>
  isRecord(value) &&
  [value.id, value.name, value.nameArabic, value.href].every(isText) &&
  safeHref(value.href as string) !== null &&
  isDate(value.startsAt) &&
  isDate(value.endsAt);

/** Storage belongs to the visitor and may hold anything, so check all of it. */
export function readCopy(store: Store): SavedCopy | null {
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? 'null');
    if (!isRecord(saved) || !Number.isFinite(saved.savedAt)) return null;
    const { links } = saved;
    if (!Array.isArray(links) || !links.every(isLink)) return null;
    return { savedAt: saved.savedAt as number, links };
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
