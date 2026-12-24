import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * How the mark is ruled. Everything is measured in line spacings, so that on
 * screen a spacing can be a whole number of pixels and every line equally sharp.
 */
export interface Ruling {
  /** Height of the mark. */
  lines: number;
  /** Weight of a line beside the letters and inside them. */
  thin: number;
  thick: number;
  /** How far a line climbs onto the letters, and over what distance. */
  rise: number;
  soft: number;
}

/** One stretch of one line. Lines count from the top of the mark. */
export interface Cut {
  line: number;
  path: string;
}

export interface Engraving {
  width: number;
  height: number;
  viewBox: string;
  cuts: Cut[];
}

type Point = [x: number, y: number];
type Edge = [from: Point, to: Point];
type Span = [from: number, to: number];

/** Paths are written in whole numbers, this many to a line spacing. */
const GRAIN = 50;
const MARK = { width: 449, height: 265 };

/** Reads the drawing in mark.svg, which is made of moves, curves and straight lines only. */
export function readEdges(svg: string): Edge[] {
  const edges: Edge[] = [];
  // The drawing counts in tenths and from the bottom up.
  const place = ([x, y]: Point): Point => [x / 10, MARK.height - y / 10];

  for (const [, path = ''] of svg.matchAll(/<path d="([^"]+)"/g)) {
    let here: Point = [0, 0];
    let start = here;
    const lineTo = (to: Point) => {
      edges.push([place(here), place(to)]);
      here = to;
    };
    for (const [, command, list = ''] of path.matchAll(/([Mclz])([^Mclz]*)/g)) {
      const points = [...list.matchAll(/(-?\d+)\s*(-?\d+)/g)].map(([, x, y]): Point => [Number(x), Number(y)]);
      if (command === 'M') here = start = points[0]!;
      if (command === 'z') lineTo(start);
      if (command === 'l') for (const [x, y] of points) lineTo([here[0] + x, here[1] + y]);
      if (command === 'c') {
        while (points.length > 0) {
          const from = here;
          const [a, b, end] = points.splice(0, 3) as [Point, Point, Point];
          for (let step = 1; step <= 16; step += 1) {
            const t = step / 16;
            const at = (axis: 0 | 1) => from[axis] + 3 * (1 - t) ** 2 * t * a[axis] + 3 * (1 - t) * t ** 2 * b[axis] + t ** 3 * end[axis];
            lineTo([at(0), at(1)]);
          }
        }
      }
    }
  }
  return edges;
}

/** Where a horizontal line at `y` runs inside the drawing. */
export function spansAt(edges: readonly Edge[], y: number): Span[] {
  const crossings = edges
    .filter(([[, y0], [, y1]]) => y0 <= y !== y1 <= y)
    .map(([[x0, y0], [x1, y1]]) => ({ x: x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), turn: Math.sign(y1 - y0) }))
    .sort((a, b) => a.x - b.x);
  const spans: Span[] = [];
  let [from, depth] = [0, 0];
  for (const { x, turn } of crossings) {
    if (depth === 0) from = x;
    depth += turn;
    if (depth === 0) spans.push([from, x]);
  }
  return spans;
}

/** Area under the bell curve up to `x` (Abramowitz and Stegun 26.2.17). */
function bellUpTo(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = Math.exp((-x * x) / 2) * 0.3989423 * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - tail : tail;
}

interface Sample {
  x: number;
  top: number;
  bottom: number;
}

/** Drops every sample that a straight line between its neighbours already gives. */
function simplify(samples: Sample[], tolerance: number): Sample[] {
  const [first, last] = [samples[0]!, samples.at(-1)!];
  let [worst, at] = [tolerance, 0];
  samples.forEach((sample, index) => {
    const t = (sample.x - first.x) / (last.x - first.x || 1);
    const miss = (edge: 'top' | 'bottom') => Math.abs(sample[edge] - first[edge] - t * (last[edge] - first[edge]));
    const most = Math.max(miss('top'), miss('bottom'));
    if (most > worst) [worst, at] = [most, index];
  });
  if (at === 0) return [first, last];
  return [...simplify(samples.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(samples.slice(at), tolerance)];
}

/** Along the top of a line, back along the bottom, each corner written as a step from the last. */
function toPath(samples: Sample[]): string {
  const outline = [...samples.map(({ x, top }): Point => [x, top]), ...samples.toReversed().map(({ x, bottom }): Point => [x, bottom])];
  let last: Point = [0, 0];
  const steps = outline.map(([x, y]) => {
    const here: Point = [Math.round(x * GRAIN), Math.round(y * GRAIN)];
    const step = `${here[0] - last[0]} ${here[1] - last[1]}`;
    last = here;
    return step;
  });
  return `M${steps[0]}l${steps.slice(1).join(' ')}z`.replaceAll(' -', '-');
}

/**
 * Banknote portraits are drawn like this: ruled lines that swell and climb where
 * the picture is. The mark is softened first, and its height at a point decides
 * the weight and the lift of the line that passes there.
 */
export function engrave(edges: readonly Edge[], { lines, thin, thick, rise, soft }: Ruling): Engraving {
  const scale = lines / MARK.height;
  const width = MARK.width * scale;
  const reach = Math.ceil(soft * 3);
  // The heights to look at above and below a line, and how much each one counts.
  const near = Array.from({ length: 17 }, (_, index) => (index / 8 - 1) * 3).map((z) => ({ offset: z * soft, weight: Math.exp((-z * z) / 2) }));
  const total = near.reduce((sum, { weight }) => sum + weight, 0);

  const cuts: Cut[] = [];
  for (let line = -reach; line < lines + reach; line += 1) {
    const middle = line + thick / 2;
    const layers = near.map(({ offset, weight }) => ({ weight, spans: spansAt(edges, (middle + offset) / scale) }));
    let run: Sample[] = [];
    const finish = () => {
      // On top of a letter every line lies exactly level, on a whole spacing, or it would blur.
      const level = (sample: Sample): Sample => (sample.top - line < 0.04 ? { ...sample, top: line, bottom: line + thick } : sample);
      if (run.length > 1) cuts.push({ line, path: toPath(simplify(run, 0.03).map(level)) });
      run = [];
    };
    for (let x = -reach; x <= width + reach; x += 0.125) {
      const inside = ([from, to]: Span) => bellUpTo((x - from * scale) / soft) - bellUpTo((x - to * scale) / soft);
      const cover = layers.reduce((sum, { weight, spans }) => sum + weight * spans.reduce((part, span) => part + inside(span), 0), 0);
      const share = cover / total;
      const height = share * share * (3 - 2 * share);
      if (height < 0.02) {
        finish();
        continue;
      }
      const centre = middle + rise * (1 - height);
      const half = (thin + (thick - thin) * height) / 2;
      run.push({ x, top: centre - half, bottom: centre + half });
    }
    finish();
  }
  return { width, height: lines, viewBox: `0 0 ${width * GRAIN} ${lines * GRAIN}`, cuts };
}

const ID = 'virtual:engraving';

/**
 * Draws the mark twice while building: close lines for a wide page, where the
 * rules between the links run through it, and fewer of them for a phone.
 */
export function engraving(drawing: string): Plugin {
  return {
    name: 'engraving',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return undefined;
      const edges = readEdges(readFileSync(drawing, 'utf8'));
      const wide = engrave(edges, { lines: 91, thin: 0.11, thick: 0.56, rise: 1.9, soft: 0.556 });
      const small = engrave(edges, { lines: 52, thin: 0.19, thick: 0.625, rise: 1.625, soft: 0.5625 });
      return `export const wide = ${JSON.stringify(wide)};\nexport const small = ${JSON.stringify(small)};`;
    },
  };
}
