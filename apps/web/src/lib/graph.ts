import data from '../data/graph.json';

/** One function of Vein's own code: its name, file, line and the functions that call it. */
type Row = [name: string, file: number, line: number, callers: number[]];
type Point = [number, number];

export const TAU = Math.PI * 2;
export { clamp } from './math';

const rows = data.functions as Row[];

export const functions = rows.map(([name, file, line, callers]) => ({ name, at: `${data.files[file]}:${line}`, file, callers, calls: [] as number[] }));
functions.forEach((f, i) => f.callers.forEach((c) => functions[c].calls.push(i)));

const packages = functions.map((f) => data.files[f.file].split('/').slice(0, 2).join('/'));

/** Where each function sits on the ring. Packages have a small gap between them. */
export const angles = (() => {
  const gap = 5;
  const total = functions.length + new Set(packages).size * gap;
  let slot = 0;
  let previous = '';
  return functions.map((_, i) => {
    if (packages[i] !== previous) {
      slot += gap;
      previous = packages[i];
    }
    return (slot++ / total) * TAU;
  });
})();

/** A name as common as `is_empty` would drown the rest, because calls are matched by name. */
export const isDrawn = (callers: number) => callers <= 90;

/** Calls as [callee, caller]. */
export const calls: [number, number][] = functions.flatMap((f, i) => (!isDrawn(f.callers.length) ? [] : f.callers.map((c): [number, number] => [i, c])));

function middles(key: (i: number) => string | number) {
  const sums = new Map<string | number, Point>();
  functions.forEach((_, i) => {
    const [sum, count] = sums.get(key(i)) ?? [0, 0];
    sums.set(key(i), [sum + angles[i], count + 1]);
  });
  return (i: number) => {
    const [sum, count] = sums.get(key(i))!;
    return sum / count;
  };
}
const middleOfFile = middles((i) => functions[i].file);
const middleOfPackage = middles((i) => packages[i]);

const at = (angle: number, radius: number): Point => [Math.cos(angle) * radius, Math.sin(angle) * radius];

/** The posts a thread bends around, so that threads bundle through their file and their package. */
function posts(a: number, b: number): Point[] {
  const from = at(angles[a], 0.992);
  const to = at(angles[b], 0.992);
  const fileA = middleOfFile(a);
  const fileB = middleOfFile(b);
  if (functions[a].file === functions[b].file) {
    return [from, at((angles[a] + angles[b]) / 2, 0.93 - Math.min(0.2, Math.abs(angles[a] - angles[b]) * 0.9)), to];
  }
  if (packages[a] === packages[b]) {
    return [from, at(fileA, 0.8), at((middleOfPackage(a) * 2 + fileA + fileB) / 4, 0.6), at(fileB, 0.8), to];
  }
  const c = at(middleOfPackage(a), 0.42);
  const d = at(middleOfPackage(b), 0.42);
  return [from, at(fileA, 0.8), c, [(c[0] + d[0]) * 0.22, (c[1] + d[1]) * 0.22], d, at(fileB, 0.8), to];
}

/** `count` points along the smooth way between two functions. */
export function threadPoints(a: number, b: number, count: number): Point[] {
  const p = posts(a, b);
  const pieces = p.length - 2;
  const halfway = (i: number): Point => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
  return Array.from({ length: count }, (_, k) => {
    const along = (k / (count - 1)) * pieces;
    const piece = Math.min(pieces - 1, Math.floor(along));
    const t = along - piece;
    const start = piece ? halfway(piece) : p[0];
    const bend = p[piece + 1];
    const end = piece === pieces - 1 ? p[pieces + 1] : halfway(piece + 1);
    const mix = (axis: 0 | 1) => (1 - t) ** 2 * start[axis] + 2 * t * (1 - t) * bend[axis] + t * t * end[axis];
    return [mix(0), mix(1)];
  });
}
