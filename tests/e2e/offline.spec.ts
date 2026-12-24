import type { Page } from '@playwright/test';
import { LIVE } from '../support/ports.ts';
import { expect, link, shownLinks, test } from './fixtures.ts';

test.use({ serviceWorkers: 'allow', allowConsole: /Failed to load resource/ });
test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright drives service workers and offline mode fully only in Chromium');

const cacheContents = () =>
  caches.keys().then(async (names) => {
    const entries: Record<string, string[]> = {};
    for (const name of names) {
      const requests = await (await caches.open(name)).keys();
      entries[name] = requests.map((request) => new URL(request.url).pathname);
    }
    return entries;
  });

const activeWorker = async (page: Page) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
};

test('opens without a connection', async ({ page, context, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await page.goto('/');
  await expect(shownLinks(page)).toHaveText(['Portfolio']);
  await activeWorker(page);

  await context.setOffline(true);
  await page.reload();
  await expect(shownLinks(page)).toHaveText(['Portfolio']);
  await expect(page.getByText('You are offline.')).toBeVisible();
  const loaded = await page.evaluate(() => document.fonts.ready.then((fonts) => [...fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family)));
  expect(loaded.sort()).toEqual(['Alyamama', 'Cormorant', 'IBM Plex Sans', 'IBM Plex Sans Arabic']);

  await context.setOffline(false);
  await page.goto('/');
  await expect(page.getByText('You are offline.')).toBeHidden();
});

test('stores only the files of its own build', async ({ page, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await page.goto('/');
  await activeWorker(page);
  await page.reload();
  await page.evaluate(() => fetch('/missing.json'));

  const entries = await page.evaluate(cacheContents);
  expect(Object.keys(entries)).toEqual([expect.stringMatching(/^links-shell-[0-9a-f]{12}$/)]);
  for (const path of Object.values(entries).flat()) expect(path).toMatch(/^\/index\.html$|^\/assets\/.+\.(js|css|woff2)$/);
});

test('takes over from the first worker and clears what it kept', async ({ page, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await fetch(`${LIVE}/test/first-worker`, { method: 'POST' });
  try {
    await page.goto('/');
    await activeWorker(page);
    await page.reload();
    await page.evaluate(() => {
      localStorage.setItem('linktree_data', '{"data":{"links":[]},"timestamp":1}');
      localStorage.setItem('links:page:v2', '{}');
    });
    expect(Object.keys(await page.evaluate(cacheContents))).toEqual(['linktree-v1']);
  } finally {
    await fetch(`${LIVE}/test/first-worker`);
  }

  await page.reload();
  await expect(shownLinks(page)).toHaveText(['Portfolio']);
  await expect.poll(async () => Object.keys(await page.evaluate(cacheContents))).toEqual([expect.stringMatching(/^links-shell-/)]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['links:page:v3']);
});
