import type { Plugin } from 'vite';
import type { LinksFile } from '../src/data/content.ts';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** Writes the names from links.json into index.html, so they are on the page before any script is. */
export function letterhead(profile: LinksFile['profile']): Plugin {
  return {
    name: 'letterhead',
    transformIndexHtml: (html) => html.replace(/\{\{(\w+)\}\}/g, (_, field: string) => escape(String(profile[field]))),
  };
}
