import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readLinksFile } from '../../src/data/content.ts';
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

describe('readLinksFile', () => {
  it('reads what an owner writes', () => {
    const content = readLinksFile({
      profile: { name: ' Lina ', profession: 'Designer', specialties: ['Theatre', 'Film'], image: '/me.png' },
      links: [{ name: 'Shop', url: 'shop.example', icon: '/icons/shop.svg', endsAt: '2026-05-04T12:00Z' }],
    });
    assert.deepEqual(content, {
      profile: { name: 'Lina', profession: 'Designer', bio: '', specialties: ['Theatre', 'Film'], imageUrl: '/me.png' },
      links: [{ id: '0 https://shop.example', name: 'Shop', href: 'https://shop.example', iconUrl: '/icons/shop.svg', startsAt: null, endsAt: '2026-05-04T12:00Z' }],
    });
  });

  it('copes with odd types and leaves out links that lead nowhere', () => {
    const content = readLinksFile({
      profile: { name: 7, specialties: ['One', 2, ''] },
      links: [{ name: 'Shop', url: 'https://shop.example' }, { name: 7 }, {}, { name: 'Bad', url: 'javascript:alert(1)' }],
    });
    assert.deepEqual([content.profile.name, content.profile.specialties], ['', ['One']]);
    assert.deepEqual(content.links.map((link) => link.name), ['Shop']);
  });
});

describe('the saved copy', () => {
  const copy = { savedAt: 1, content: readLinksFile({ profile: { name: 'Lina' }, links: [{ name: 'Shop', url: 'https://shop.example' }] }) };

  it('comes back as it went in, and clears what the first release left', () => {
    const store = memory({ linktree_data: '{}', linktree_theme: 'forest', other: 'kept' });
    writeCopy(store, copy);
    assert.deepEqual(readCopy(store), copy);
    assert.deepEqual([...store.map.keys()], ['other', 'links:page:v2']);
  });

  it('refuses anything that is not a whole, safe copy', () => {
    const bad = [
      'not json',
      'null',
      JSON.stringify({ ...copy, savedAt: '1' }),
      '{"savedAt":1,"content":{"profile":{},"links":[]}}',
      JSON.stringify({ ...copy, content: { ...copy.content, links: [{ id: 'a' }] } }),
      JSON.stringify(copy).replace('"href":"https:', '"href":"javascript:'),
    ];
    for (const value of bad) assert.equal(readCopy(memory({ 'links:page:v2': value })), null, value);
  });

  it('survives storage that is full', () => {
    const full = { ...memory(), setItem: () => { throw new Error('QuotaExceededError'); } };
    assert.doesNotThrow(() => writeCopy(full, copy));
  });
});
