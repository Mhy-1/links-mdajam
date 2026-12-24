import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatInstant } from '../../src/lib/format.ts';
import { opensInNewTab, safeHref } from '../../src/lib/safe-href.ts';

describe('safeHref', () => {
  it('keeps the addresses a link page needs, as they were written', () => {
    for (const address of ['https://example.com', 'http://example.com/a?b#c', 'mailto:me@example.com', 'tel:+966500000000']) {
      assert.equal(safeHref(address), address);
    }
  });

  it('completes a bare domain', () => {
    assert.equal(safeHref(' example.com/me '), 'https://example.com/me');
  });

  it('refuses everything else', () => {
    const refused = ['', '#', '/path', '//example.com', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'file:///etc', 'not a link'];
    for (const address of refused) assert.equal(safeHref(address), null, address);
  });

  it('opens web pages in a new tab, and mail and calls where the visitor is', () => {
    assert.deepEqual(['https://a.co', 'mailto:a@b.co'].map(opensInNewTab), [true, false]);
  });
});

describe('formatInstant', () => {
  const now = new Date(2026, 4, 4, 12).getTime();
  it('says only as much as the distance calls for', () => {
    assert.equal(formatInstant(new Date(2026, 4, 4, 18).getTime(), now), '18:00');
    assert.equal(formatInstant(new Date(2026, 4, 7, 0, 5).getTime(), now), 'Thu 00:05');
    assert.equal(formatInstant(new Date(2026, 5, 20, 9).getTime(), now), '20 Jun');
    assert.equal(formatInstant(new Date(2027, 0, 2).getTime(), now), '2 Jan 2027');
  });
});
