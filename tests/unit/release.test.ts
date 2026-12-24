import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, it } from 'node:test';
import { checkLinks } from '../../build/check-links.ts';
import { letterhead } from '../../build/letterhead.ts';
import { site } from '../../src/site.ts';

const read = (path: string) => readFileSync(path, 'utf8');
const vercel = JSON.parse(read('vercel.json'));
const policy: string = vercel.headers[0].headers.find((header: { key: string }) => header.key === 'Content-Security-Policy').value;
const manifest = JSON.parse(read('public/manifest.json'));
const file = JSON.parse(read('public/links.json'));

describe('the release', () => {
  const page = read('index.html');

  it('has no script the policy would refuse', () => {
    assert.match(policy, /script-src 'self';/);
    assert.doesNotMatch(page, /<script>| on\w+=| style=/);
  });

  it('refers only to files that exist', () => {
    const local = [...page.matchAll(/(?:href|src|content)="(?:https:\/\/links\.mdajam\.com)?(\/[^"]+\.\w+)"/g)].map(([, path = '']) => path);
    assert.ok(local.length > 4);
    for (const path of local) assert.ok(existsSync(`public${path}`) || existsSync(`.${path}`), path);
  });

  it('takes the names at the top from links.json', () => {
    const write = letterhead({ ...file.profile, profession: 'R&D <lead>' }).transformIndexHtml as (html: string) => string;
    const written = write(page);
    assert.ok(written.includes(`<span>${file.profile.name}</span>`));
    assert.ok(written.includes(`>${file.profile.nameArabic}</span>`));
    assert.ok(written.includes('<p>R&amp;D &lt;lead></p>'));
    assert.doesNotMatch(written, /\{\{|undefined/);
  });

  it('rules the page and the mark with the same lines', () => {
    const rows = read('src/styles/page.css').match(/--spacing\) \* (\d+)\);\n/)?.[1];
    assert.equal(rows, '23');
    assert.ok(read('src/page/LinkPage.tsx').includes(`(5 * ${rows} - wide.height)`));
  });

  it('has a share image light enough for a chat preview', () => {
    assert.ok(statSync('public/share.jpg').size < 300_000);
  });

  it('has every icon the manifest promises', () => {
    for (const icon of manifest.icons) assert.ok(existsSync(`public${icon.src}`), icon.src);
  });

  it('gives out one address everywhere', () => {
    const claims = /(?:rel="canonical" href="|property="og:(?:url|image)" content="|"url": "(?=[^"]+\/")|<loc>|Sitemap: |\[Open the [^\]]+\]\()(https:[^"<)\s]+)/g;
    for (const [path, count] of Object.entries({ 'index.html': 4, 'public/sitemap.xml': 1, 'public/robots.txt': 1, 'README.md': 1 })) {
      const addresses = [...read(path).matchAll(claims)].map(([, address = '']) => address);
      assert.equal(addresses.length, count, path);
      for (const address of addresses) assert.equal(new URL(address).origin, site.publicUrl, path);
    }
  });

  it('asks the proxy in front of it not to add scripts to the pages', () => {
    for (const page of ['/', '/index.html']) {
      const rules = vercel.headers.filter((rule: { source: string }) => new RegExp(`^${rule.source}$`).test(page));
      const caching = rules.flatMap((rule: { headers: { key: string; value: string }[] }) => rule.headers).filter((header: { key: string }) => header.key === 'Cache-Control');
      assert.deepEqual(caching.map((header: { value: string }) => header.value), ['public, max-age=0, must-revalidate, no-transform'], page);
    }
  });

  it('may talk to no host but its own', () => {
    assert.match(policy, /connect-src 'self';/);
    assert.match(policy, /img-src 'self';/);
  });
});

describe('links.json', () => {
  const check = (extra: Record<string, unknown>) => checkLinks({ ...file, links: [{ name: 'Shop', url: 'https://shop.example', ...extra }] });

  it('is good as it is', () => {
    assert.doesNotThrow(() => checkLinks(file));
  });

  it('accepts dates with an offset', () => {
    assert.doesNotThrow(() => check({ startsAt: '2026-05-04T09:00+03:00', endsAt: '2026-05-04T18:00+03:00' }));
  });

  it('stops the build on a mistake the page would hide', () => {
    assert.throws(() => check({ url: 'javascript:alert(1)' }), /"Shop" needs a name and a web/);
    assert.throws(() => check({ endsAt: 'next week' }), /"Shop" has a date that cannot be read/);
    assert.throws(() => check({ startsAt: '2026-05-04', endsAt: '2026-05-04' }), /"Shop" ends before it starts/);
    assert.throws(() => check({ endsAt: 1772355600000 }), /"Shop" has a field that is not text, endsAt/);
    assert.throws(() => check({ endAt: '2026-05-04' }), /"Shop" has an unknown field, endAt/);
    assert.throws(() => checkLinks({ ...file, profile: { name: 'Lina' } }), /the profile needs a nameArabic/);
  });
});
