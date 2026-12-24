import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LONGEST_SLEEP, planWake } from '../../src/engine/wake.ts';

const minute = Date.parse('2026-05-04T12:00:00Z');
const DAY = 86_400_000;

/** Runs a plan the way a browser would, on a clock the test controls. */
function wakeUps(from: number, boundary: number, limit = 100_000) {
  let now = from;
  for (let count = 1; count <= limit; count += 1) {
    const { delay, reason } = planWake(now, boundary);
    assert.ok(delay <= LONGEST_SLEEP);
    now += delay;
    if (reason === 'boundary') return { now, count };
  }
  throw new Error('never reached the boundary');
}

describe('planWake', () => {
  it('sleeps to the next whole minute when nothing is scheduled', () => {
    assert.deepEqual(planWake(minute + 15_000, null), { delay: 45_000, reason: 'checkpoint' });
    assert.deepEqual(planWake(minute, null), { delay: LONGEST_SLEEP, reason: 'checkpoint' });
  });

  it('wakes on the exact millisecond of a boundary inside the minute', () => {
    assert.deepEqual(planWake(minute + 15_000, minute + 20_250), { delay: 5_250, reason: 'boundary' });
    assert.equal(planWake(minute, minute + LONGEST_SLEEP).reason, 'boundary');
  });

  it('never asks for a delay that setTimeout would overflow', () => {
    const farAway = minute + 90 * DAY;
    assert.ok(farAway - minute > 2 ** 31 - 1);
    assert.equal(planWake(minute, farAway).delay, LONGEST_SLEEP);
    assert.equal(wakeUps(minute, minute + 30 * DAY).now, minute + 30 * DAY);
  });

  it('wakes at once when the boundary passed while the device was asleep', () => {
    assert.deepEqual(planWake(minute + DAY, minute), { delay: 0, reason: 'boundary' });
  });

  it('aims again when a timer fires a millisecond early', () => {
    assert.deepEqual(planWake(minute - 1, minute), { delay: 1, reason: 'boundary' });
  });
});
