import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readDial } from '../../src/lib/dial.ts';
import { formatInstant, initial, listDirection } from '../../src/lib/format.ts';
import { destination, opensInNewTab, safeHref } from '../../src/lib/safe-href.ts';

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

  it('names the destination', () => {
    assert.deepEqual(['https://www.example.com/a', 'mailto:a@b.co', 'tel:1'].map(destination), ['example.com', 'Email', 'Phone']);
    assert.deepEqual(['https://a.co', 'mailto:a@b.co'].map(opensInNewTab), [true, false]);
  });
});

describe('readDial', () => {
  const at = (time: string) => readDial(new Date(`2026-05-04T${time}`));
  it('turns fifteen degrees an hour and starts again at 18:00', () => {
    assert.deepEqual(at('06:00'), { angle: 0, firstHour: 6, time: '06:00' });
    assert.deepEqual(at('12:00'), { angle: 90, firstHour: 6, time: '12:00' });
    assert.deepEqual(at('17:59'), { angle: 179.75, firstHour: 6, time: '17:59' });
    assert.deepEqual(at('18:00'), { angle: 0, firstHour: 18, time: '18:00' });
    assert.deepEqual(at('00:30'), { angle: 97.5, firstHour: 18, time: '00:30' });
    assert.equal(at('05:00').firstHour, 18);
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

describe('text direction', () => {
  it('follows most of the list', () => {
    assert.equal(listDirection(['المعرض', 'المتجر', 'GitHub']), 'rtl');
    assert.equal(listDirection(['المتجر', 'GitHub', 'Shop']), 'ltr');
    assert.equal(listDirection(['123']), 'ltr');
  });
  it('finds an initial in any script', () => {
    assert.deepEqual(['lina', '1. Shop', 'المتجر', 'ال', '42'].map(initial), ['L', 'S', 'م', 'ا', '·']);
  });
});
