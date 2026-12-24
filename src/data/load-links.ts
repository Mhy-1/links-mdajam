import { readLinks, type LinkItem } from './content.ts';

const PATIENCE = 12_000;

/**
 * The links are served next to the page. There is no second server that could be
 * down, and nowhere for anything about a visitor to go.
 */
export async function loadLinks(): Promise<LinkItem[]> {
  const response = await fetch('/links.json', { cache: 'no-cache', signal: AbortSignal.timeout(PATIENCE) });
  if (!response.ok) throw new Error(`links.json answered ${response.status}`);
  return readLinks(await response.json());
}
