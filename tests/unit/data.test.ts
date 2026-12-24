import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readLinks } from '../../src/data/content.ts';
import { readCopy, writeCopy } from '../../src/data/saved-copy.ts';

function memory(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

describe('readLinks', () => {
  it('reads what an owner writes', () => {
    const links = readLinks({ links: [{ name: ' Shop ', nameArabic: 'المتجر', url: 'shop.example', endsAt: '2026-05-04T12:00Z' }] });
    assert.deepEqual(links, [
      { id: '0 https://shop.example', name: 'Shop', nameArabic: 'المتجر', href: 'https://shop.example', startsAt: null, endsAt: '2026-05-04T12:00Z' },
    ]);
  });

  it('leaves out links that lead nowhere', () => {
    const links = readLinks({ links: [{ name: 'Shop', url: 'https://shop.example' }, { name: 7 }, {}, { name: 'Bad', url: 'javascript:alert(1)' }] });
    assert.deepEqual(links.map(({ name }) => name), ['Shop']);
  });

  it('refuses an answer without a list', () => {
    for (const answer of [{ error: 'Sign in' }, [], null]) assert.throws(() => readLinks(answer as never));
  });
});

describe('the saved copy', () => {
  const copy = { savedAt: 1, links: readLinks({ links: [{ name: 'Shop', url: 'https://shop.example' }] }) };

  it('comes back as it went in, and clears what earlier releases left', () => {
    const store = memory({ linktree_data: '{}', 'links:page:v2': '{}', other: 'kept' });
    writeCopy(store, copy);
    assert.deepEqual(readCopy(store), copy);
    assert.deepEqual([...store.map.keys()], ['other', 'links:page:v3']);
  });

  it('refuses anything that is not a whole, safe copy', () => {
    const bad = [
      'not json',
      'null',
      JSON.stringify({ ...copy, savedAt: '1' }),
      '{"savedAt":1}',
      JSON.stringify({ ...copy, links: [{ id: 'a' }] }),
      JSON.stringify(copy).replace('"href":"https:', '"href":"javascript:'),
    ];
    for (const value of bad) assert.equal(readCopy(memory({ 'links:page:v3': value })), null, value);
  });

  it('survives storage that is full', () => {
    const full = { ...memory(), setItem: () => { throw new Error('QuotaExceededError'); } };
    assert.doesNotThrow(() => writeCopy(full, copy));
  });
});
