import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLOSING, LINKS, MINUTE, OPENING } from '../../src/lab/day.ts';
import { explainLink, explainPage } from '../../src/lab/explain.ts';
import { CHANGES, simulate, SITUATIONS, type Situation } from '../../src/lab/simulate.ts';

const at = (time: string) => Date.parse(`2026-03-20T${time}:00Z`);
const run = (situation: Situation, time: string, privateServer = false) => {
  const setup = { situation, now: at(time), privateServer };
  return { setup, outcome: simulate(setup) };
};
const shown = (situation: Situation, time: string, privateServer = false) =>
  run(situation, time, privateServer).outcome.view.visible.map((link) => link.name);

describe('the lab', () => {
  it('hands over at noon in every situation that has links', () => {
    for (const situation of ['open', 'reopened', 'offline'] as const) {
      assert.deepEqual(shown(situation, '11:59'), ['Portfolio', 'Early tickets', 'Booking form'], situation);
      assert.deepEqual(shown(situation, '12:00'), ['Portfolio', 'Standard tickets', 'Booking form'], situation);
    }
  });

  it('drops a link switched off by hand once the server can say so', () => {
    assert.ok(!shown('open', '13:00').includes('Booking form'));
    const { outcome } = run('reopened', '13:00');
    assert.ok(outcome.view.visible.some((link) => link.name === 'Booking form'));
    assert.deepEqual(outcome.settled?.map((link) => link.name), ['Portfolio', 'Standard tickets']);
  });

  it('admits that an offline copy cannot know about it', () => {
    const { outcome, setup } = run('offline', '16:00');
    const outdated = LINKS.filter((link) => explainLink(link, outcome, setup.now).outdated);
    assert.deepEqual(outdated.map((link) => link.name), ['Booking form']);
  });

  it('shows the price of keeping future links private', () => {
    assert.ok(shown('offline', '12:00').includes('Standard tickets'));
    assert.ok(!shown('offline', '12:00', true).includes('Standard tickets'));
    assert.ok(shown('open', '14:10').includes('Live stream'));
    assert.ok(!shown('open', '14:14', true).includes('Live stream'));
    assert.ok(shown('open', '14:15', true).includes('Live stream'));
  });

  it('has nothing to show on a first visit without an answer', () => {
    assert.equal(run('first', '12:00').outcome.view.mode, 'unavailable');
  });

  it('names what a page that filters once would get wrong', () => {
    const { outcome } = run('open', '12:00');
    assert.deepEqual(outcome.filteredOnce.stillShown.map((link) => link.name), ['Early tickets']);
    assert.deepEqual(outcome.filteredOnce.missed.map((link) => link.name), ['Standard tickets']);
  });

  it('steps through the changes of the day in order', () => {
    assert.deepEqual(CHANGES, ['12:00', '13:00', '14:10', '15:30', '17:00'].map(at));
  });

  it('explains every link and every fact at every minute', () => {
    for (const situation of SITUATIONS) {
      for (const privateServer of [false, true]) {
        for (let now = OPENING; now <= CLOSING; now += MINUTE) {
          const setup = { situation, now, privateServer };
          const outcome = simulate(setup);
          const verdicts = LINKS.map((link) => ({ link, ...explainLink(link, outcome, now) }));
          assert.deepEqual(
            verdicts.filter((verdict) => verdict.shown).map(({ link }) => link),
            outcome.view.visible,
          );
          for (const text of [...verdicts.map(({ reason }) => reason), ...explainPage(setup, outcome).map(({ body }) => body)]) {
            assert.ok(text.length > 0 && !/undefined|NaN|null/.test(text), text);
          }
        }
      }
    }
  });
});
