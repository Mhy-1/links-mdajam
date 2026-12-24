import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { Arrangement } from '../support/static-site.ts';
import { expect, link, NOON, shownLinks, stamp, test, type Server } from './fixtures.ts';

const MINUTE = 60_000;
const { profile, links }: { profile: Record<string, string>; links: Record<string, string>[] } = JSON.parse(readFileSync('public/links.json', 'utf8'));
const handover = [
  link('Portfolio'),
  link('Early tickets', { endsAt: stamp(30) }),
  link('Standard tickets', { startsAt: stamp(30) }),
];

test('the page as deployed shows public/links.json', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${profile.name} ${profile.nameArabic}`);
  await expect(page.getByRole('banner')).toContainText(`${profile.profession}`);
  await expect(page.getByRole('banner')).toContainText(`${profile.professionArabic}`);
  await expect(shownLinks(page)).toHaveText(links.map(({ name = '' }) => name));
  await expect(page.locator('.row [lang=ar]')).toHaveText(links.map(({ nameArabic = '' }) => nameArabic));

  // The guard in fixtures.ts fails this test if opening a link reports it anywhere.
  await page.evaluate(() => addEventListener('click', (event) => event.preventDefault()));
  await page.getByRole('link', { name: /^GitHub/ }).click();
  await page.waitForTimeout(300);
});

test.describe('without a script', () => {
  test.use({ javaScriptEnabled: false });
  test('the names are there, and a way on', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${profile.name} ${profile.nameArabic}`);
    await expect(page.getByRole('link', { name: 'mdajam.com' })).toBeVisible();
  });
});

test.describe('content', () => {
  test('shows what links.json holds and leaves out what leads nowhere', async ({ page, server }) => {
    await server.arrange({
      links: [
        link('Portfolio', { nameArabic: 'الموقع' }),
        link('Bare domain', { url: 'example.com/me' }),
        link('Script', { url: 'javascript:alert(1)' }),
        link('Write', { url: 'mailto:lina@example.com' }),
        link('المتجر', { url: 'https://shop.example.com' }),
      ],
    });
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Bare domain', 'Write', 'المتجر']);

    const portfolio = page.getByRole('link', { name: /^Portfolio/ });
    await expect(portfolio).toHaveAttribute('target', '_blank');
    await expect(portfolio).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(portfolio.getByText('الموقع')).toHaveAttribute('lang', 'ar');
    await expect(page.getByRole('link', { name: /^Bare domain/ })).toHaveAttribute('href', 'https://example.com/me');
    await expect(page.getByRole('link', { name: /^Write/ })).not.toHaveAttribute('target');
  });

  test('says so when no link is live', async ({ page, server }) => {
    await page.clock.setFixedTime(NOON);
    await server.arrange({ links: [link('Later', { startsAt: stamp(60) })] });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No links are live right now' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'mdajam.com' })).toHaveAttribute('href', 'https://mdajam.com');
  });
});

test.describe('schedule', () => {
  test.beforeEach(async ({ page, server }) => {
    await page.clock.install({ time: NOON });
    await server.arrange({ links: handover });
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
    await server.arrange({ links: handover });
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(2);

    await page.clock.setFixedTime(NOON + 5 * 60 * MINUTE);
    await server.arrange({ mode: 'down' });
    await page.reload();
    await expect(page.getByText('You are offline. These links were saved 12:00.')).toBeVisible();
    await expect(shownLinks(page)).toHaveText(['Portfolio', 'Standard tickets']);

    await server.arrange({ mode: 'up' });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('You are offline.')).toBeHidden();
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
    await expect(page.getByText('You are offline.')).toBeVisible();
    await expect(shownLinks(page)).toHaveText(['Portfolio']);
  });

  test('ignores a damaged saved copy', async ({ page, server }) => {
    await server.arrange({ links: [link('Portfolio')] });
    await page.addInitScript(() => localStorage.setItem('links:page:v3', '{"savedAt":1,"links":[{}]}'));
    await page.goto('/');
    await expect(shownLinks(page)).toHaveText(['Portfolio']);
  });
});

test('works when the browser blocks site data', async ({ page, server }) => {
  await server.arrange({ links: [link('Portfolio')] });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  await page.goto('/');
  await expect(shownLinks(page)).toHaveText(['Portfolio']);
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

test.describe('the engraving', () => {
  const WIDE = { width: 1440, height: 900 };
  const bands = (page: Page) => page.locator('.woven g');
  const lit = (page: Page) => bands(page).evaluateAll((all) => all.map((band) => Number(getComputedStyle(band).opacity)));

  test('a link lights the lines that cross its row', async ({ page }) => {
    await page.setViewportSize(WIDE);
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(5);
    expect(await lit(page)).toEqual([1, 1, 1, 1, 1]);

    await page.getByRole('link', { name: /^The Lab/ }).hover();
    await expect.poll(() => lit(page)).toEqual([0.32, 1, 0.32, 0.32, 0.32]);

    await page.mouse.move(700, 20);
    // A key press first, so that the browser shows where the focus is.
    await page.keyboard.press('Shift');
    const last = page.getByRole('link', { name: /^X/ });
    await last.focus();
    await expect.poll(() => lit(page)).toEqual([0.32, 0.32, 0.32, 0.32, 1]);
    expect(await last.evaluate((link) => getComputedStyle(link).outlineStyle)).toBe('solid');
  });

  const awkward = [
    link('Book a consultation call', { nameArabic: 'احجز مكالمة استشارية معي', endsAt: stamp(30) }),
    link('Early tickets', { nameArabic: 'التذاكر المبكرة', endsAt: stamp(30) }),
    link('A deliberately long link name that has to wrap onto several lines', { nameArabic: 'اسم عربي طويل يمتد على أكثر من سطر واحد في الصفحة' }),
    link('Averyveryverylongunbrokenwordthatcannotwrapanywherenicely'),
    link('Download my CV', { nameArabic: 'تحميل السيرة', endsAt: stamp(30) }),
  ];

  // Ordinary screens, a zoomed one, a scaled laptop, and a phone or tablet between two whole densities.
  for (const density of [1, 1.1, 1.75, 2, 2.625]) {
    test.describe(`at a pixel density of ${density}`, () => {
      test.use({ deviceScaleFactor: density });

      test('the rules between the links are lines of the mark, on whole pixels', async ({ page, server }) => {
        await page.clock.setFixedTime(NOON);
        for (const [content, width, height] of [[links, 1440, 900], [links, 1280, 720], [awkward, 1366, 625], [awkward, 1180, 820], [awkward, 900, 540]] as const) {
          await server.arrange({ links: [...content] });
          await page.setViewportSize({ width, height });
          await page.goto('/');
          await expect(shownLinks(page)).toHaveCount(5);
          const { spacing, mark, rows, spill } = await page.evaluate(() => {
            const drawing = document.querySelector('.woven')!;
            const { top, height } = drawing.getBoundingClientRect();
            const all = [...document.querySelectorAll('.row')];
            return {
              // In the screen's own pixels
              spacing: (height / Number(getComputedStyle(drawing).getPropertyValue('--tall'))) * devicePixelRatio,
              mark: top,
              rows: all.map((row) => ((row.getBoundingClientRect().top - top) / height) * Number(getComputedStyle(drawing).getPropertyValue('--tall'))),
              // How far the words reach out of their row, above or below
              spill: Math.max(
                ...all.flatMap((row) => {
                  const inside = row.getBoundingClientRect();
                  return [...row.querySelectorAll('.name, .until')].map((words) => {
                    const box = words.getBoundingClientRect();
                    return Math.max(inside.top - box.top, box.bottom - inside.bottom);
                  });
                }),
              ),
            };
          });
          const label = `${width}x${height}`;
          expect(mark, label).toBeGreaterThan(0);
          expect(Math.abs(spacing - Math.round(spacing)), `${label}: ${spacing} pixels between two lines`).toBeLessThan(0.02);
          rows.forEach((row, index) => expect(Math.abs(row - (index * 23 - 12)), `${label}: row ${index + 1} is at line ${row}`).toBeLessThan(0.05));
          expect(spill, `${label}: words outside their row`).toBeLessThanOrEqual(0);
        }
      });
    });
  }

  test('leaves both languages room to be read', async ({ page }) => {
    for (const [width, height, english, arabic] of [[1440, 900, 40, 23], [1024, 768, 28, 17], [1920, 1080, 48, 28]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(shownLinks(page)).toHaveCount(5);
      const sizes = await page.locator('.row .name').evaluateAll((all) => all.map((name) => ({ arabic: name.matches(':lang(ar)'), size: parseFloat(getComputedStyle(name).fontSize) })));
      expect(sizes).toHaveLength(10);
      for (const { arabic: isArabic, size } of sizes) expect(size, `${width}x${height}`).toBeGreaterThanOrEqual(isArabic ? arabic : english);
    }
  });

  test('is drawn once and then rests', async ({ page }) => {
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(5);
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(50);
    await expect.poll(() => page.evaluate(() => document.getAnimations().length), { timeout: 4000 }).toBe(0);
  });

  test('stands finished for someone who asked for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(5);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe('on a phone', () => {
  test('every link is on the first screen, and nothing covers anything', async ({ page }) => {
    // What Safari leaves of an iPhone 14 with its bars out, and a small Android phone.
    for (const size of [{ width: 390, height: 664 }, { width: 360, height: 640 }]) {
      await page.setViewportSize(size);
      await page.goto('/');
      await expect(shownLinks(page)).toHaveCount(5);
      const { mark, names, last } = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        return { mark: box('.seal .engraving').toJSON(), names: box('.letterhead').toJSON(), last: box('li:last-child .row').bottom };
      });
      expect(mark.top).toBeGreaterThan(0);
      expect(mark.bottom).toBeLessThan(names.top);
      expect(last).toBeLessThanOrEqual(size.height);
    }
  });

  test('on its side it leaves out the mark, not the links', async ({ page }) => {
    for (const size of [{ width: 844, height: 390 }, { width: 915, height: 412 }]) {
      await page.setViewportSize(size);
      await page.goto('/');
      await expect(shownLinks(page)).toHaveCount(5);
      await expect(page.locator('.engraving').filter({ visible: true })).toHaveCount(0);
      const rows = await page.locator('.row').evaluateAll((all) => all.map((row) => row.getBoundingClientRect().toJSON()));
      expect(Math.min(...rows.map(({ height }) => height))).toBeGreaterThanOrEqual(44);
      expect(rows.filter(({ bottom }) => bottom <= size.height).length).toBeGreaterThanOrEqual(4);
    }
  });

  test('the names stay where they are while the links arrive', async ({ page, server }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    const top = () => page.getByRole('heading', { level: 1 }).locator('span').first().evaluate((name) => name.getBoundingClientRect().top);
    await server.arrange({ mode: 'silent' });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Loading links')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    const before = await top();

    await server.arrange({ mode: 'up', links });
    await page.reload();
    await expect(shownLinks(page)).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);
    expect(Math.abs((await top()) - before)).toBeLessThan(1);
  });
});

test('fits when the visitor doubles the size of all text', async ({ page }) => {
  for (const size of [{ width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(shownLinks(page)).toHaveCount(5);
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${size.width}x${size.height}`).toBeLessThanOrEqual(0);
  }
});

test.describe('layout and accessibility', () => {
  test.use({ allowConsole: /500/ });

  const long = [
    link('A deliberately long link name that has to wrap onto several lines without pushing anything aside', {
      nameArabic: 'اسم عربي طويل جدا يمتد على أكثر من سطر واحد ولا يدفع شيئا جانبا',
    }),
    link('Averyveryverylongunbrokenwordthatcannotwrapanywherenicely', { endsAt: stamp(30) }),
    link('اسم رابط عربي طويل جدا يمتد على أكثر من سطر واحد في الشاشات الصغيرة'),
    ...Array.from({ length: 20 }, (_, index) => link(`Link ${index + 1}`)),
  ];
  const full = { links: long };
  const share = (page: Page) => page.getByRole('button', { name: 'Share', exact: true });

  /** What the server holds, and how to reach the state from an opened page. */
  const states: Record<string, { arrange: Arrangement; reach: (page: Page, server: Server) => Promise<void> }> = {
    current: { arrange: full, reach: (page) => expect(share(page)).toBeVisible() },
    empty: { arrange: { links: [] }, reach: (page) => expect(share(page)).toBeVisible() },
    loading: { arrange: { mode: 'silent' }, reach: (page) => expect(page.getByText('Loading links')).toBeAttached() },
    unavailable: { arrange: { mode: 'down' }, reach: (page) => expect(page.getByRole('alert')).toBeVisible() },
    offline: {
      arrange: full,
      reach: async (page, server) => {
        await expect(share(page)).toBeVisible();
        await server.arrange({ mode: 'down' });
        await page.reload();
        await expect(page.getByText('You are offline.')).toBeVisible();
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
    test(name, async ({ page, server }) => {
      await page.clock.setFixedTime(NOON);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await server.arrange(state.arrange);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await state.reach(page, server);

      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);

      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('.row, button')]
            .filter((element) => element.checkVisibility() && element.getBoundingClientRect().height < 44)
            .map((element) => element.outerHTML),
        );
        expect(small, `small targets at ${width}`).toEqual([]);
      }
    });
  }
});
