import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { Arrangement } from '../support/static-site.ts';
import { expect, link, NOON, profile, shownLinks, stamp, test, type Server } from './fixtures.ts';

const MINUTE = 60_000;
const file: { links: { name: string }[] } = JSON.parse(readFileSync('public/links.json', 'utf8'));
const handover = [
  link('Portfolio'),
  link('Early tickets', { endsAt: stamp(30) }),
  link('Standard tickets', { startsAt: stamp(30) }),
];

test('the page as deployed shows public/links.json', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mshary Dajam');
  await expect(shownLinks(page)).toHaveText(file.links.map((link) => link.name));
  await expect(page.locator('.link img')).toHaveCount(file.links.length);
  for (const icon of await page.locator('.link img').all()) await expect(icon).not.toHaveJSProperty('naturalWidth', 0);

  // The guard in fixtures.ts fails this test if opening a link reports it anywhere.
  await page.evaluate(() => addEventListener('click', (event) => event.preventDefault()));
  await page.getByRole('link', { name: /^GitHub/ }).click();
  await page.waitForTimeout(300);
});

test.describe('content', () => {
  test('shows what links.json holds and leaves out what leads nowhere', async ({ page, server }) => {
    await server.arrange({
      profile: { ...profile, image: '/icons/portfolio.svg' },
      links: [
        link('Portfolio', { icon: '/icons/portfolio.svg' }),
        link('Bare domain', { url: 'example.com/me' }),
        link('Script', { url: 'javascript:alert(1)' }),
        link('Write', { url: 'mailto:lina@example.com' }),
        link('المتجر', { url: 'https://shop.example.com' }),
      ],
    });
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lina Ferro');
    await expect(page.locator('.portrait img')).not.toHaveJSProperty('naturalWidth', 0);
    await expect(page.getByRole('listitem').filter({ hasText: /^(Theatre|Film)$/ })).toHaveCount(2);
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Bare domain', 'Write', 'المتجر']);

    const portfolio = page.getByRole('link', { name: /^Portfolio/ });
    await expect(portfolio).toHaveAttribute('target', '_blank');
    await expect(portfolio).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.getByRole('link', { name: /^Bare domain/ })).toHaveAttribute('href', 'https://example.com/me');
    await expect(page.getByRole('link', { name: /^Write/ })).not.toHaveAttribute('target');
  });

  test('lays out an Arabic page from the right', async ({ page, server }) => {
    await server.arrange({
      profile: { ...profile, name: 'لينا فيرو', bio: 'شخصية خيالية للاختبار فقط.' },
      links: [link('المعرض'), link('المتجر'), link('Portfolio')],
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('direction', 'rtl');
    await expect(page.locator('.links')).toHaveCSS('direction', 'rtl');
  });

  test('says so when no link is live', async ({ page, server }) => {
    await page.clock.setFixedTime(NOON);
    await server.arrange({ profile, links: [link('Later', { startsAt: stamp(60) })] });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No links are live right now' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'mdajam.com' })).toHaveAttribute('href', 'https://mdajam.com');
  });
});

test.describe('schedule', () => {
  test.beforeEach(async ({ page, server }) => {
    await page.clock.install({ time: NOON });
    await server.arrange({ profile, links: handover });
  });

  test('an open page crosses a boundary without asking the server', async ({ page, server }) => {
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Early tickets']);
    await expect(page.getByText('Until 12:30')).toBeVisible();

    await server.arrange({ mode: 'silent' });
    await page.clock.pauseAt(NOON + 30 * MINUTE - 1000);
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Early tickets']);
    await page.clock.runFor(1000);
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Standard tickets']);
  });

  test('a page waking from sleep catches up at once', async ({ page }) => {
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Early tickets']);

    // Sleep: the clock moves on and no timer runs.
    await page.clock.setSystemTime(NOON + 8 * 60 * MINUTE);
    await page.evaluate(() => dispatchEvent(new Event('pageshow')));
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Standard tickets']);
  });

  test('a saved copy is judged by the time now, before the server answers', async ({ page, server }) => {
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Early tickets']);

    await page.clock.setSystemTime(NOON + 45 * MINUTE);
    await server.arrange({ mode: 'silent' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Standard tickets']);
  });

  test('a page left open asks the server again every fifteen minutes', async ({ page, server }) => {
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(2);
    await server.arrange({ links: [link('Portfolio'), link('New')] });

    await page.clock.runFor(14 * MINUTE);
    expect(await server.asked()).toBe(1);
    await page.clock.runFor(2 * MINUTE);
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'New']);
  });
});

test.describe('without a server', () => {
  test.use({ allowConsole: /500/ });

  test('keeps the saved links, says how old they are, and recovers', async ({ page, server }) => {
    await page.clock.setFixedTime(NOON);
    await server.arrange({ profile, links: handover });
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(2);

    await page.clock.setFixedTime(NOON + 5 * 60 * MINUTE);
    await server.arrange({ mode: 'down' });
    await page.reload();
    await expect(page.getByText('The server is out of reach. These links were saved 12:00.')).toBeVisible();
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Standard tickets']);

    await server.arrange({ mode: 'up' });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('The server is out of reach.')).toBeHidden();
  });

  test('offers another way on a first visit, and recovers', async ({ page, server }) => {
    await server.arrange({ mode: 'down', links: handover });
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('The links did not load');
    await expect(page.getByRole('alert').getByRole('link', { name: 'mdajam.com' })).toBeVisible();

    await server.arrange({ mode: 'up' });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(shownLinks(page).first()).toHaveText('Portfolio');
  });

  test('keeps the saved links when the answer is not a list of links', async ({ page, server }) => {
    await server.arrange({ links: [link('Portfolio')] });
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio']);
    await server.arrange({ mode: 'garbled' });
    await page.reload();
    await expect(page.getByText('The server is out of reach.')).toBeVisible();
    await expect(shownLinks(page)).toHaveText(['Portfolio']);
  });

  test('ignores a damaged saved copy', async ({ page, server }) => {
    await server.arrange({ links: [link('Portfolio')] });
    await page.addInitScript(() => localStorage.setItem('links:page:v2', '{"savedAt":1,"content":{"links":[{}]}}'));
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio']);
  });
});

test('works when the browser blocks site data', async ({ page, server }) => {
  await server.arrange({ profile, links: [link('Portfolio')] });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  await page.goto('/');
  await expect(shownLinks(page)).toHaveText(['Portfolio']);
  await page.getByRole('button', { name: 'Night light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-light', 'night');
});

test('shares the page without an outside service', async ({ page, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await page.goto('/');
  await page.getByRole('button', { name: 'Share', exact: true }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Share this page' });
  await expect(dialog.getByRole('img', { name: /QR code/ })).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save QR code' }).click()]);
  expect(download.suggestedFilename()).toBe('links-qr.png');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeFocused();
});

test('remembers a light chosen by hand and lets go of it again', async ({ page, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await page.goto('/');
  await page.getByRole('button', { name: 'Night light' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-light', 'night');
  await page.getByRole('button', { name: 'Day light' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-light');
  expect(await page.evaluate(() => localStorage.getItem('links:light'))).toBeNull();
});

test.describe('layout and accessibility', () => {
  test.use({ allowConsole: /500/ });

  const long = [
    link('A deliberately long link name that has to wrap onto several lines without pushing anything aside'),
    link('Averyveryverylongunbrokenwordthatcannotwrapanywherenicely', { endsAt: stamp(30) }),
    link('اسم رابط عربي طويل جدا يمتد على أكثر من سطر واحد في الشاشات الصغيرة'),
    ...Array.from({ length: 20 }, (_, index) => link(`Link ${index + 1}`)),
  ];
  const full = { profile: { ...profile, name: 'Lina Alexandra Ferro-Montgomery' }, links: long };
  const share = (page: Page) => page.getByRole('button', { name: 'Share', exact: true });

  /** What the server holds, and how to reach the state from an opened page. */
  const states: Record<string, { arrange: Arrangement; reach: (page: Page, server: Server) => Promise<void> }> = {
    current: { arrange: full, reach: (page) => expect(share(page)).toBeVisible() },
    empty: { arrange: { profile, links: [] }, reach: (page) => expect(share(page)).toBeVisible() },
    loading: { arrange: { mode: 'silent' }, reach: (page) => expect(page.getByText('Loading links')).toBeAttached() },
    unavailable: { arrange: { mode: 'down' }, reach: (page) => expect(page.getByRole('alert')).toBeVisible() },
    offline: {
      arrange: full,
      reach: async (page, server) => {
        await expect(share(page)).toBeVisible();
        await server.arrange({ mode: 'down' });
        await page.reload();
        await expect(page.getByText('The server is out of reach.')).toBeVisible();
      },
    },
    'share dialog': {
      arrange: full,
      reach: async (page) => {
        await share(page).click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
  };

  for (const [name, state] of Object.entries(states)) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`${name}, ${colorScheme}`, async ({ page, server }) => {
        await page.clock.setFixedTime(NOON);
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await server.arrange(state.arrange);
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await state.reach(page, server);

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);

        for (const width of [320, 390, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
          const small = await page.evaluate(() =>
            [...document.querySelectorAll('.page a.link, .page button, .footer a')]
              .filter((element) => element.checkVisibility() && element.getBoundingClientRect().height < 44)
              .map((element) => element.outerHTML),
          );
          expect(small, `small targets at ${width}`).toEqual([]);
        }
      });
    }
  }
});
