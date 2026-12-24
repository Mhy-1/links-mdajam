import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

interface VercelConfig {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

/** What a test wants `/links.json` to hold, and how the server should behave. */
export interface Arrangement {
  profile?: Record<string, unknown>;
  links?: Record<string, unknown>[];
  /** `down` answers 500, `silent` never answers, `garbled` answers with a web page. */
  mode?: 'up' | 'down' | 'silent' | 'garbled';
}

/**
 * Serves a build the way vercel.json asks for, headers included, so a policy
 * that would break the live page breaks a test first. `/test/*` lets a test
 * replace links.json. Until one does, the site serves its own.
 */
export function createStaticSite(folder: string) {
  let arranged: Arrangement | null = null;
  let asked = 0;
  let firstWorker = false;

  return createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://site');
    if (pathname === '/test/reset') {
      arranged = null;
      asked = 0;
      return response.end();
    }
    if (pathname === '/test/arrange') {
      arranged = { ...arranged, ...(await readJson(request)) };
      return response.end();
    }
    if (pathname === '/test/asked') return response.end(String(asked));
    if (pathname === '/test/first-worker') {
      firstWorker = request.method === 'POST';
      return response.end();
    }

    const config: VercelConfig = JSON.parse(await readFile('vercel.json', 'utf8'));
    for (const { source, headers } of config.headers) {
      if (!new RegExp(`^${source}$`).test(pathname)) continue;
      for (const { key, value } of headers) response.setHeader(key, value);
    }

    if (pathname === '/links.json') asked += 1;
    if (pathname === '/links.json' && arranged) {
      const { profile = {}, links = [], mode = 'up' } = arranged;
      if (mode === 'silent') return;
      if (mode === 'down') return response.writeHead(500).end();
      if (mode === 'garbled') return response.end('<!doctype html><title>Sign in</title>');
      return response.end(JSON.stringify({ profile, links }));
    }

    const rewritten = config.rewrites.find((rule) => rule.source === pathname)?.destination ?? pathname;
    const file = normalize(rewritten === '/' ? '/index.html' : rewritten);
    try {
      const isFirstWorker = firstWorker && file === '/sw.js';
      const content = await readFile(isFirstWorker ? 'tests/support/first-worker.js' : join(folder, file));
      response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
      response.end(content);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
  });
}

async function readJson(request: IncomingMessage): Promise<Arrangement> {
  let text = '';
  for await (const chunk of request) text += chunk;
  return JSON.parse(text);
}
