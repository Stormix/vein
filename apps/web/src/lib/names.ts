import { functions, isDrawn } from './graph';

/** A name used more than once leads to the function with the most callers. */
export const byName = new Map<string, number>();
functions.forEach((f, i) => {
  const other = byName.get(f.name);
  if (other === undefined || functions[other].callers.length < f.callers.length) byName.set(f.name, i);
});
const mostCalled = [...byName.keys()].sort((a, b) => callersOf(b) - callersOf(a));
const suggestions = mostCalled.filter((name) => isDrawn(callersOf(name)));

export function callersOf(name: string) {
  return functions[byName.get(name)!].callers.length;
}

/** Spaces count as underscores, so "folder of" finds folder_of. */
export const plain = (typed: string) => typed.trim().toLowerCase().replace(/\s+/g, '_');

/** The whole name first, then names that start with it, then a word that does, then the rest. The most called lead each group. */
export function search(typed: string) {
  const wanted = plain(typed);
  if (!wanted) return suggestions;
  const rank = (name: string) => {
    const lower = name.toLowerCase();
    if (lower === wanted) return 0;
    if (lower.startsWith(wanted)) return 1;
    if (lower.includes(`_${wanted}`) || lower.includes(`.${wanted}`)) return 2;
    return lower.includes(wanted) ? 3 : 4;
  };
  return mostCalled
    .map((name) => ({ name, rank: rank(name) }))
    .filter((one) => one.rank < 4)
    .sort((a, b) => a.rank - b.rank)
    .map((one) => one.name);
}
