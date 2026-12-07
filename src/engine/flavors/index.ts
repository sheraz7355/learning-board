// The Flavor Registry: 100+ flavors as data. A flavor = which shape it reads + which primitive draws it with
// which params + its visual family (for the no-repeat rule) + the intents it serves.

import type { Flavor, Intent } from '../types';
import { XY_FLAVORS } from './xy';
import { PART_FLAVORS } from './part';
import { GRAPH_FLAVORS } from './graph';
import { SPACE_FLAVORS } from './space';
import { LEARN_FLAVORS } from './learn';

export const FLAVORS: Flavor[] = [...XY_FLAVORS, ...PART_FLAVORS, ...GRAPH_FLAVORS, ...SPACE_FLAVORS, ...LEARN_FLAVORS];

export const FLAVOR_BY_ID = new Map<string, Flavor>();
for (const f of FLAVORS) {
  if (FLAVOR_BY_ID.has(f.id)) throw new Error(`Duplicate flavor id: ${f.id}`);
  FLAVOR_BY_ID.set(f.id, f);
}
const ALIAS = new Map<string, Flavor>();
for (const f of FLAVORS) for (const a of [f.id, f.id.replace(/-/g, ''), f.name.toLowerCase(), ...(f.aliases ?? [])]) if (!ALIAS.has(norm(a))) ALIAS.set(norm(a), f);

function norm(s: string) { return s.toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, ''); }

/** Exact id, alias or name; else the closest id by edit distance (≤ 3), preferring flavors that serve `intent`. */
export function resolveFlavor(raw: string, intent?: Intent): { flavor?: Flavor; guessed: boolean } {
  const k = norm(raw ?? '');
  const hit = FLAVOR_BY_ID.get(k) ?? ALIAS.get(k) ?? ALIAS.get(k.replace(/-/g, ''));
  if (hit) return { flavor: hit, guessed: false };
  let best: Flavor | undefined, bestD = Infinity;
  for (const f of FLAVORS) {
    const d = lev(k, f.id) - (intent && f.intents.includes(intent) ? 0.5 : 0);
    if (d < bestD) { bestD = d; best = f; }
  }
  return bestD <= 3 ? { flavor: best, guessed: true } : { guessed: true };
}

function lev(a: string, b: string) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= n; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[n];
}

/** Other flavors that serve the same intent, read the same shape, and are NOT in `family` (for no-repeat swaps). */
export function siblings(f: Flavor, avoidFamilies: string[]): Flavor[] {
  return FLAVORS.filter((o) => o.id !== f.id && o.shape === f.shape && !avoidFamilies.includes(o.family) && o.intents.some((i) => f.intents.includes(i)));
}
