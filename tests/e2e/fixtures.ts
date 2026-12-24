import { test as base, expect, type Page } from '@playwright/test';
import { LIVE } from '../support/ports.ts';
import type { Arrangement } from '../support/static-site.ts';

export { expect };

/** The moment every test starts at, unless it says otherwise. */
export const NOON = Date.parse('2026-05-04T12:00:00Z');
const MINUTE = 60_000;

export const stamp = (minutesFromNoon: number) => new Date(NOON + minutesFromNoon * MINUTE).toISOString();

export const profile = {
  name: 'Lina Ferro',
  profession: 'Set designer',
  bio: 'A fictional person for tests.',
  specialties: ['Theatre', 'Film'],
};

export const link = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  url: `https://${name.toLowerCase().replaceAll(' ', '-')}.example.com`,
  ...extra,
});

const post = (path: string, body: unknown = {}) => fetch(`${LIVE}/test/${path}`, { method: 'POST', body: JSON.stringify(body) });

export interface Server {
  arrange(arrangement: Arrangement): Promise<unknown>;
  /** How often the page has asked for links.json. */
  asked(): Promise<number>;
}

interface Fixtures {
  server: Server;
  /** What the browser will log about requests a test makes fail on purpose. */
  allowConsole: RegExp | null;
  guard: undefined;
}

export const test = base.extend<Fixtures>({
  allowConsole: [null, { option: true }],

  server: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await post('reset');
      await use({
        arrange: (arrangement) => post('arrange', arrangement),
        asked: async () => Number(await (await fetch(`${LIVE}/test/asked`)).text()),
      });
    },
    { auto: true },
  ],

  /** On for every test: the page may only read, only from its own site, and nothing may fail quietly. */
  guard: [
    async ({ context, allowConsole }, use) => {
      const strays: string[] = [];
      const complaints: string[] = [];
      context.on('request', (request) => request.method() !== 'GET' && strays.push(`${request.method()} ${request.url()}`));
      await context.route(
        (url) => url.hostname !== '127.0.0.1' && url.protocol.startsWith('http'),
        (route) => {
          strays.push(route.request().url());
          return route.abort();
        },
      );
      const complain = (text: string) => {
        if (!allowConsole?.test(text)) complaints.push(text);
      };
      context.on('weberror', (error) => complain(error.error().message));
      context.on('console', (message) => message.type() === 'error' && complain(message.text()));

      await use(undefined);
      expect(strays, 'requests to other hosts, or that send something').toEqual([]);
      expect(await context.cookies(), 'cookies').toEqual([]);
      expect(complaints, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export const shownLinks = (page: Page) => page.getByRole('navigation', { name: 'Links' }).locator('.link-name');
