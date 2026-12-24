import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LinkItem, PageContent } from '../../src/data/content.ts';
import { openVisit, type Host } from '../../src/page/session.ts';

const noon = Date.parse('2026-05-04T12:00:00Z');
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const item = (name: string, startsAt: string | null = null, endsAt: string | null = null): LinkItem => ({
  id: name,
  name,
  href: `https://${name.toLowerCase()}.example.com`,
  iconUrl: '',
  startsAt,
  endsAt,
});

/** A browser whose clock, timers, tab and connection are all in the test's hands. */
function createWorld(saved: Record<string, string> = {}) {
  const world = {
    now: noon,
    hidden: false,
    answers: 0,
    content: { profile: { name: 'Lina', profession: '', bio: '', specialties: [], imageUrl: '' }, links: [] } as PageContent,
    online: true,
    timers: new Map<number, { run: () => void; at: number }>(),
    stored: new Map(Object.entries(saved)),
  };
  let nextId = 1;
  const host: Host = {
    now: () => world.now,
    isHidden: () => world.hidden,
    setTimer(run, delay) {
      assert.ok(delay <= MINUTE, `a timer of ${delay} ms`);
      world.timers.set(nextId, { run, at: world.now + delay });
      return nextId++;
    },
    clearTimer: (id) => void world.timers.delete(id),
    store: {
      getItem: (key) => world.stored.get(key) ?? null,
      setItem: (key, value) => void world.stored.set(key, value),
      removeItem: (key) => void world.stored.delete(key),
    },
  };
  const load = async () => {
    if (!world.online) throw new Error('offline');
    world.answers += 1;
    return world.content;
  };
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  /** Lets time pass and fires timers in order, as an awake tab would. */
  const pass = async (milliseconds: number) => {
    const until = world.now + milliseconds;
    for (;;) {
      const due = [...world.timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      world.timers.delete(due[0]);
      world.now = Math.max(world.now, due[1].at);
      due[1].run();
      await settle();
    }
    world.now = until;
  };
  return { world, host, load, settle, pass };
}

const shown = (visit: ReturnType<typeof openVisit>) => visit.getState().view.visible.map((link) => link.name);

describe('an open visit', () => {
  it('drops and adds links on the exact boundary', async () => {
    const { world, host, load, settle, pass } = createWorld();
    world.content.links = [item('Before', null, '2026-05-04T12:20:30Z'), item('After', '2026-05-04T12:20:30Z')];
    const visit = openVisit(load, host);
    await settle();

    await pass(20.5 * MINUTE - 1);
    assert.deepEqual(shown(visit), ['Before']);
    await pass(1);
    assert.deepEqual(shown(visit), ['After']);
  });

  it('reaches a boundary further away than one timer can count', async () => {
    const { world, host, load, settle, pass } = createWorld();
    world.content.links = [item('Far', new Date(noon + 40 * DAY).toISOString())];
    const visit = openVisit(load, host);
    await settle();
    await pass(40 * DAY - 1);
    assert.deepEqual(shown(visit), []);
    await pass(1);
    assert.deepEqual(shown(visit), ['Far']);
  });

  it('sets no timers while hidden and catches up on return', async () => {
    const { world, host, load, settle } = createWorld();
    world.content.links = [item('Ends', null, '2026-05-04T13:00:00Z')];
    const visit = openVisit(load, host);
    await settle();

    world.hidden = true;
    visit.comeBack();
    assert.equal(world.timers.size, 0);

    world.now += 3 * 60 * MINUTE;
    world.hidden = false;
    visit.comeBack();
    assert.deepEqual(shown(visit), []);
    assert.equal(world.timers.size, 1);
    await settle();
    assert.equal(world.answers, 2);
  });

  it('shows the saved copy at once and stays on schedule offline', async () => {
    const first = createWorld();
    first.world.content.links = [item('Always'), item('Ends', null, '2026-05-04T13:00:00Z')];
    openVisit(first.load, first.host);
    await first.settle();

    const second = createWorld(Object.fromEntries(first.world.stored));
    second.world.online = false;
    second.world.now = noon + 2 * 60 * MINUTE;
    const visit = openVisit(second.load, second.host);
    assert.equal(visit.getState().view.mode, 'saved');
    assert.deepEqual(shown(visit), ['Always']);
    await second.settle();
    assert.equal(visit.getState().view.mode, 'offline');
  });

  it('asks again as soon as the connection returns', async () => {
    const { world, host, load, settle } = createWorld();
    world.online = false;
    world.content.links = [item('Always')];
    const visit = openVisit(load, host);
    await settle();
    assert.equal(visit.getState().view.mode, 'unavailable');

    world.online = true;
    visit.comeBack();
    await settle();
    assert.deepEqual(shown(visit), ['Always']);
  });
});
