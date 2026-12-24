import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const lane = (page: Page, name: string) => page.locator('.lanes li').filter({ hasText: name });

test('opens on the moment two links hand over', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.getByRole('slider', { name: 'Time of day' })).toHaveAttribute('aria-valuetext', '12:00');
  await expect(lane(page, 'Early tickets')).toContainText('Hidden Ended at 12:00');
  await expect(lane(page, 'Standard tickets')).toContainText('Shown Live until 17:00');
  await expect(page.locator('.preview li b')).toHaveText(['Portfolio', 'Standard tickets', 'Booking form']);
});

test('answers for a page that was offline, and admits what a saved copy cannot know', async ({ page }) => {
  await page.goto('/lab');
  await page.getByRole('radio', { name: /Reopened offline/ }).check();
  await page.getByRole('button', { name: 'Next change' }).click();
  await expect(lane(page, 'Booking form')).toContainText('Shown Switched off at 13:00, after this copy was saved');

  await page.getByRole('radio', { name: /Left open/ }).check();
  await expect(lane(page, 'Booking form')).toContainText('Hidden Switched off by hand at 13:00');

  await page.getByRole('radio', { name: /First visit/ }).check();
  await expect(page.locator('.preview')).toContainText('The links did not load');
});

test('shows what the server rule protects and what it costs', async ({ page }) => {
  await page.goto('/lab?page=offline&at=12:00');
  await expect(lane(page, 'Standard tickets')).toContainText('Shown');
  await page.getByRole('switch').check();
  await expect(lane(page, 'Standard tickets')).toContainText('Hidden Held back by the server at 06:00');
});

test('works with a mouse, a keyboard and a shared address, and stays off the network', async ({ page }) => {
  await page.goto('/lab?page=reopened&at=09:30');
  const clock = page.getByRole('slider', { name: 'Time of day' });
  await expect(clock).toHaveAttribute('aria-valuetext', '09:30');
  await page.waitForLoadState('networkidle');

  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await clock.focus();
  await page.keyboard.press('ArrowRight');
  await expect(clock).toHaveAttribute('aria-valuetext', '09:31');

  const track = await page.locator('.lanes').boundingBox();
  if (!track) throw new Error('The timeline is not on screen.');
  await page.mouse.move(track.x + track.width * 0.25, track.y + 40);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.75, track.y + 40, { steps: 6 });
  await page.mouse.up();
  await expect(clock).toHaveAttribute('aria-valuetext', '15:00');
  await expect(page).toHaveURL(/\?page=reopened&at=15:00$/);
  expect(requests).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`layout and accessibility, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const address of ['page=open', 'page=reopened', 'page=offline', 'page=offline&private', 'page=first']) {
      await page.goto(`/lab?${address}&at=15:00`);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
    }
  });
}
