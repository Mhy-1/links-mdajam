import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { engrave, readEdges, spansAt } from '../../build/engraving.ts';

const ruling = { lines: 53, thin: 0.1, thick: 0.6, rise: 2, soft: 0.5 };
const mark = readEdges(readFileSync('build/mark.svg', 'utf8'));
/** A square from 100 to 200 across and from 65 to 165 down, and a second one that covers half of it. */
const square = '<path d="M1000 2000l1000 0 0 -1000 -1000 0z"/>';
const second = '<path d="M1500 2000l1000 0 0 -1000 -1000 0z"/>';

/** The corners of a path, in line spacings. */
function corners(path: string): { x: number; y: number }[] {
  const numbers = path.match(/-?\d+/g)!.map(Number);
  let [x, y] = [0, 0];
  return numbers.flatMap((_, index) => {
    if (index % 2 === 1) return [];
    x += numbers[index]!;
    y += numbers[index + 1]!;
    return [{ x: x / 50, y: y / 50 }];
  });
}

describe('spansAt', () => {
  it('finds where a line runs inside a drawing', () => {
    assert.deepEqual(spansAt(readEdges(square), 100), [[100, 200]]);
    assert.deepEqual(spansAt(readEdges(square), 60), []);
  });

  it('counts overlapping shapes once', () => {
    assert.deepEqual(spansAt(readEdges(square + second), 100), [[100, 250]]);
  });

  it('follows the curves of the mark', () => {
    const spans = spansAt(mark, 132);
    // The left stem of the M, its two diagonals, its right stem, and the bowl of the D.
    assert.equal(spans.length, 5);
    assert.ok(spans.every(([from, to], index) => from < to && to <= (spans[index + 1]?.[0] ?? 449)));
  });
});

describe('engrave', () => {
  const { cuts, width, height } = engrave(readEdges(square), ruling);
  const middle = cuts.filter(({ line }) => line === 23);

  it('lifts and thickens a line inside the letter, onto a whole spacing', () => {
    assert.equal(middle.length, 1);
    const points = corners(middle[0]!.path);
    const inside = points.filter(({ x }) => x > 22 && x < 38).map(({ y }) => y);
    assert.ok(inside.every((y) => y === 23 || y === 23.6), inside.join());
    const ends = points.filter(({ x }) => x < 19.5 || x > 40.5).map(({ y }) => y);
    assert.ok(ends.length === 4 && ends.every((y) => y > 25), ends.join());
  });

  it('draws nothing beside the letter', () => {
    assert.ok(cuts.every(({ line }) => line >= 11 && line <= 35));
    assert.ok(cuts.flatMap(({ path }) => corners(path)).every(({ x }) => x > 18 && x < 42));
  });

  it('keeps the proportions of the drawing', () => {
    assert.ok(Math.abs(width / height - 449 / 265) < 1e-9);
  });

  it('crosses the whole mark, line by line', () => {
    const lines = new Set(engrave(mark, ruling).cuts.map(({ line }) => line));
    for (let line = 0; line < ruling.lines; line += 1) assert.ok(lines.has(line), `line ${line}`);
  });
});
