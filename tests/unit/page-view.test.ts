import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { viewPage, type Connection } from '../../src/engine/page-view.ts';
import { judgeSnapshot, KEEP_FOR, REFRESH_AFTER, shouldRefresh } from '../../src/engine/snapshot.ts';

const morning = Date.parse('2026-05-04T08:00:00Z');
const HOUR = 3_600_000;
const links = [
  { name: 'Always', startsAt: null, endsAt: null },
  { name: 'Until noon', startsAt: null, endsAt: '2026-05-04 12:00:00.000Z' },
  { name: 'From noon', startsAt: '2026-05-04 12:00:00.000Z', endsAt: null },
];
const names = (connection: Connection, hour: number, savedAt: number | null = morning) => {
  const view = viewPage({ links, savedAt, connection, now: morning + (hour - 8) * HOUR });
  return [view.mode, ...view.visible.map((link) => link.name)];
};

describe('viewPage', () => {
  it('judges a saved copy by the clock now, not by when it was saved', () => {
    assert.deepEqual(names('waiting', 9), ['saved', 'Always', 'Until noon']);
    assert.deepEqual(names('waiting', 12), ['saved', 'Always', 'From noon']);
  });

  it('keeps a page without a connection on schedule', () => {
    assert.deepEqual(names('failed', 11), ['offline', 'Always', 'Until noon']);
    assert.deepEqual(names('failed', 13), ['offline', 'Always', 'From noon']);
  });

  it('separates waiting from failing when there is no copy', () => {
    assert.deepEqual(names('waiting', 9, null), ['loading']);
    assert.deepEqual(names('failed', 9, null), ['unavailable']);
  });

  it('shows an answer even when nothing could be saved', () => {
    assert.deepEqual(names('answered', 9, null), ['current', 'Always', 'Until noon']);
  });

  it('reports the next change so that an open page can wait for it', () => {
    const view = viewPage({ links, savedAt: morning, connection: 'answered', now: morning });
    assert.equal(view.nextChange, morning + 4 * HOUR);
  });

  it('does not show a copy older than thirty days', () => {
    const view = viewPage({ links, savedAt: morning, connection: 'failed', now: morning + KEEP_FOR });
    assert.equal(view.mode, 'unavailable');
  });
});

describe('judgeSnapshot', () => {
  it('grades a copy by age', () => {
    assert.deepEqual(judgeSnapshot(null, morning), { state: 'missing', usable: false, age: null });
    assert.equal(judgeSnapshot(morning, morning + REFRESH_AFTER - 1).state, 'fresh');
    assert.equal(judgeSnapshot(morning, morning + REFRESH_AFTER).state, 'stale');
    assert.equal(judgeSnapshot(morning, morning + KEEP_FOR).state, 'too-old');
  });

  it('keeps a copy from the future but does not claim to know its age', () => {
    assert.deepEqual(judgeSnapshot(morning, morning - 1), { state: 'from-the-future', usable: true, age: null });
  });
});

describe('shouldRefresh', () => {
  const answered = { triedAt: morning, failed: false };
  const failed = { triedAt: morning, failed: true };

  it('asks on every new visit', () => {
    assert.equal(shouldRefresh('load', answered, morning), true);
  });

  it('asks again on return only when the last answer has aged or never came', () => {
    assert.equal(shouldRefresh('return', answered, morning + 60_000), false);
    assert.equal(shouldRefresh('return', answered, morning + REFRESH_AFTER), true);
    assert.equal(shouldRefresh('return', failed, morning + 1), true);
  });

  it('does not hammer a server that is down while the page stays open', () => {
    assert.equal(shouldRefresh('tick', failed, morning + 60_000), false);
    assert.equal(shouldRefresh('tick', failed, morning + REFRESH_AFTER), true);
  });

  it('asks when the clock has moved backwards', () => {
    assert.equal(shouldRefresh('tick', answered, morning - HOUR), true);
  });
});
