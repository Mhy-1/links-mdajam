import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { decide, nextChange, parseInstant } from '../../src/engine/schedule.ts';

const at = (iso: string) => Date.parse(iso);
const noon = at('2026-05-04T12:00:00.000Z');
const window = (startsAt: string | null, endsAt: string | null) => ({ startsAt, endsAt });

describe('parseInstant', () => {
  it('reads a space where ISO has a T', () => {
    assert.equal(parseInstant('2026-05-04 12:00:00.000Z'), noon);
  });

  it('reads ISO strings with or without seconds, fractions and offsets', () => {
    assert.equal(parseInstant('2026-05-04T12:00Z'), noon);
    assert.equal(parseInstant('2026-05-04T15:00:00+03:00'), noon);
    assert.equal(parseInstant('2026-05-04T15:00:00+0300'), noon);
    assert.equal(parseInstant('2026-05-04T12:00:00.123456Z'), noon + 123);
  });

  it('reads a value without a zone as UTC, whatever the visitor’s zone is', () => {
    assert.equal(parseInstant('2026-05-04 12:00:00'), noon);
    assert.equal(parseInstant('2026-05-04'), at('2026-05-04T00:00:00Z'));
  });

  it('treats an empty value as no date', () => {
    for (const empty of ['', '   ', null, undefined]) assert.equal(parseInstant(empty), null);
  });

  it('refuses anything it cannot place on the calendar', () => {
    for (const value of ['soon', '04/05/2026', '2026-13-01', '2026-02-31', '2026-05-04T25:00Z', '0']) {
      assert.equal(parseInstant(value), 'unreadable', value);
    }
  });
});

describe('decide', () => {
  it('always shows a link without dates', () => {
    assert.deepEqual(decide(window(null, ''), noon), { phase: 'always', visible: true, changesAt: null });
  });

  it('includes the start instant and excludes the end instant', () => {
    const early = window(null, '2026-05-04T12:00:00Z');
    const standard = window('2026-05-04T12:00:00Z', null);

    assert.equal(decide(early, noon - 1).visible, true);
    assert.equal(decide(early, noon).visible, false);
    assert.equal(decide(standard, noon - 1).visible, false);
    assert.equal(decide(standard, noon).visible, true);
  });

  it('shows exactly one of two links that hand over, at every instant', () => {
    const before = window(null, '2026-05-04T12:00:00Z');
    const after = window('2026-05-04T12:00:00Z', null);
    for (const offset of [-60_000, -1, 0, 1, 60_000]) {
      const shown = [before, after].filter((link) => decide(link, noon + offset).visible);
      assert.equal(shown.length, 1, `offset ${offset}`);
    }
  });

  it('moves through upcoming, live and ended, naming the next change each time', () => {
    const link = window('2026-05-04T13:00:00Z', '2026-05-04T14:00:00Z');
    assert.deepEqual(decide(link, noon), { phase: 'upcoming', visible: false, changesAt: at('2026-05-04T13:00:00Z') });
    assert.deepEqual(decide(link, at('2026-05-04T13:30:00Z')), {
      phase: 'live',
      visible: true,
      changesAt: at('2026-05-04T14:00:00Z'),
    });
    assert.deepEqual(decide(link, at('2026-05-04T14:00:00Z')), { phase: 'ended', visible: false, changesAt: null });
  });

  it('hides a link whose date cannot be read', () => {
    assert.equal(decide(window('soon', null), noon).phase, 'unreadable');
    assert.equal(decide(window(null, '2026-02-31'), noon).visible, false);
  });

  it('hides a window that ends before or when it starts', () => {
    assert.equal(decide(window('2026-05-04T12:00Z', '2026-05-04T12:00Z'), noon).phase, 'empty');
    assert.equal(decide(window('2026-05-05', '2026-05-04'), noon).visible, false);
  });
});

describe('nextChange', () => {
  it('finds the earliest boundary still ahead', () => {
    const links = [
      window(null, null),
      window('2026-05-04T18:00Z', null),
      window(null, '2026-05-04T13:00Z'),
      window(null, '2026-05-04T11:00Z'),
      window('nonsense', null),
    ];
    assert.equal(nextChange(links, noon), at('2026-05-04T13:00Z'));
    assert.equal(nextChange(links, at('2026-05-04T13:00Z')), at('2026-05-04T18:00Z'));
    assert.equal(nextChange(links, at('2026-05-04T18:00Z')), null);
  });
});
