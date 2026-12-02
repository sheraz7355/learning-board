// The folders on the left: which folder each board and lesson is in, and the order you arranged them in.
// Kept in this browser (localStorage), next to the boards; nothing here changes a board itself.
// Nothing is ever sorted by "last edited", so opening or editing a board leaves the list exactly where it was.
//
// Keys: a folder is "f:<id>", a board "b:<id>", a lesson "l:<id>". A parent is a folder id, or ROOT.

export const ROOT = 'root';
export type Folder = { id: string; name: string; parent: string };
export type Tree = {
  folders: Record<string, Folder>;
  /** Where a board or lesson was put (a folder id or ROOT). Absent: it sits in its home (see Entry). */
  place: Record<string, string>;
  /** A folder's children in the order you dragged them into. Children not listed follow, sorted by name. */
  order: Record<string, string[]>;
  /** Folders that are open. */
  open: string[];
  /** Where lessons sit until moved. */
  lessonsHome: string;
};
/** A board or lesson to show. `home`: where it sits until moved. `rank`: breaks ties (lower first). */
export type Entry = { key: string; name: string; home: string; rank: number };
export type TNode = {
  key: string; name: string; folder: boolean; parent: string; depth: number;
  children: TNode[];
  /** Boards and lessons inside (at any depth). */
  count: number;
};

export const folderKey = (id: string) => `f:${id}`;
export const isFolderKey = (k: string) => k.startsWith('f:');
export const idOf = (k: string) => k.slice(2);
/** File-name order: "L2" before "L10", "lecture 4" next to "Lecture 4". */
export const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

const STORE = 'lb:tree';
const LESSONS = 'lessons';

export function emptyTree(): Tree {
  return { folders: { [LESSONS]: { id: LESSONS, name: 'Lessons', parent: ROOT } }, place: {}, order: {}, open: [], lessonsHome: LESSONS };
}

export function loadTree(): Tree {
  try {
    const t = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (t && typeof t === 'object' && t.folders && typeof t.folders === 'object') {
      return repair({
        folders: t.folders,
        place: t.place && typeof t.place === 'object' ? t.place : {},
        order: t.order && typeof t.order === 'object' ? t.order : {},
        open: Array.isArray(t.open) ? t.open : [],
        lessonsHome: typeof t.lessonsHome === 'string' ? t.lessonsHome : ROOT,
      });
    }
  } catch { /* private mode or bad data: start fresh */ }
  return emptyTree();
}

export function saveTree(t: Tree) {
  try { localStorage.setItem(STORE, JSON.stringify(t)); } catch { /* private mode */ }
}

const exists = (t: Tree, f: string) => f === ROOT || !!t.folders[f];

/** A folder whose parent chain loops back on itself goes to the top level. */
function repair(t: Tree): Tree {
  const folders = { ...t.folders };
  for (const id of Object.keys(folders)) {
    const seen = new Set<string>([id]);
    let p = folders[id].parent;
    while (p && p !== ROOT && folders[p]) {
      if (seen.has(p)) { folders[id] = { ...folders[id], parent: ROOT }; break; }
      seen.add(p);
      p = folders[p].parent;
    }
  }
  return { ...t, folders };
}

export function parentOfFolder(t: Tree, id: string): string {
  const p = t.folders[id]?.parent;
  return p && p !== id && exists(t, p) ? p : ROOT;
}

export function parentOf(t: Tree, key: string, home: string = ROOT): string {
  if (isFolderKey(key)) return parentOfFolder(t, idOf(key));
  const p = t.place[key];
  if (p && exists(t, p)) return p;
  return exists(t, home) ? home : ROOT;
}

/** Is `target` the folder `id` itself, or somewhere inside it? */
export function isInside(t: Tree, id: string, target: string): boolean {
  for (let p = target, n = 0; p !== ROOT && n < 1000; p = parentOfFolder(t, p), n++) if (p === id) return true;
  return false;
}

/** Folder names from the top down to `folder` (empty for ROOT). */
export function folderPath(t: Tree, folder: string): string[] {
  const out: string[] = [];
  for (let p = folder, n = 0; p !== ROOT && t.folders[p] && n < 1000; p = parentOfFolder(t, p), n++) out.unshift(t.folders[p].name);
  return out;
}

export function buildTree(t: Tree, entries: Entry[]): TNode[] {
  const kids = new Map<string, string[]>();
  const name = new Map<string, string>();
  const rank = new Map<string, number>();
  const add = (p: string, k: string) => { const l = kids.get(p); if (l) l.push(k); else kids.set(p, [k]); };
  for (const f of Object.values(t.folders)) { const k = folderKey(f.id); name.set(k, f.name); add(parentOfFolder(t, f.id), k); }
  for (const e of entries) { if (name.has(e.key)) continue; name.set(e.key, e.name); rank.set(e.key, e.rank); add(parentOf(t, e.key, e.home), e.key); }
  const seen = new Set<string>();
  const build = (parent: string, depth: number): TNode[] => {
    const out: TNode[] = [];
    for (const k of sortKeys(t, parent, kids.get(parent) ?? [], name, rank)) {
      if (seen.has(k)) continue;
      seen.add(k);
      if (isFolderKey(k)) {
        const children = build(idOf(k), depth + 1);
        out.push({ key: k, name: name.get(k)!, folder: true, parent, depth, children, count: children.reduce((n, c) => n + (c.folder ? c.count : 1), 0) });
      } else {
        out.push({ key: k, name: name.get(k)!, folder: false, parent, depth, children: [], count: 0 });
      }
    }
    return out;
  };
  return build(ROOT, 0);
}

function sortKeys(t: Tree, parent: string, keys: string[], name: Map<string, string>, rank: Map<string, number>): string[] {
  const here = new Set(keys);
  const pinned = [...new Set((t.order[parent] ?? []).filter((k) => here.has(k)))];
  const isPinned = new Set(pinned);
  const rest = keys.filter((k) => !isPinned.has(k)).sort((a, b) =>
    (Number(isFolderKey(b)) - Number(isFolderKey(a)))
    || natural(name.get(a) ?? '', name.get(b) ?? '')
    || (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
  return [...pinned, ...rest];
}

/** The rows on screen: open folders show what is inside them. */
export function visibleRows(nodes: TNode[], open: ReadonlySet<string>): TNode[] {
  const out: TNode[] = [];
  const walk = (ns: TNode[]) => { for (const n of ns) { out.push(n); if (n.folder && open.has(idOf(n.key))) walk(n.children); } };
  walk(nodes);
  return out;
}

/** Every board and lesson, top to bottom, with the folders it is in. */
export function allItems(nodes: TNode[]): { node: TNode; folders: string[] }[] {
  const out: { node: TNode; folders: string[] }[] = [];
  const walk = (ns: TNode[], up: string[]) => {
    for (const n of ns) { if (n.folder) walk(n.children, [...up, n.key]); else out.push({ node: n, folders: up }); }
  };
  walk(nodes, []);
  return out;
}

export function findNode(nodes: TNode[], key: string): TNode | null {
  for (const n of nodes) {
    if (n.key === key) return n;
    const inner = n.folder ? findNode(n.children, key) : null;
    if (inner) return inner;
  }
  return null;
}

/** The folders that hold `key`, outermost first. */
export function ancestors(t: Tree, key: string, home: string = ROOT): string[] {
  const out: string[] = [];
  for (let p = parentOf(t, key, home), n = 0; p !== ROOT && n < 1000; p = parentOfFolder(t, p), n++) out.unshift(p);
  return out;
}

export const newFolderId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function addFolder(t: Tree, name: string, parent: string = ROOT, id: string = newFolderId()): [Tree, string] {
  const to = exists(t, parent) ? parent : ROOT;
  const open = to !== ROOT && !t.open.includes(to) ? [...t.open, to] : t.open;
  const order = t.order[to]?.length ? { ...t.order, [to]: [...t.order[to], folderKey(id)] } : t.order;
  return [{ ...t, folders: { ...t.folders, [id]: { id, name, parent: to } }, open, order }, id];
}

export function renameFolder(t: Tree, id: string, name: string): Tree {
  if (!t.folders[id] || !name.trim()) return t;
  return { ...t, folders: { ...t.folders, [id]: { ...t.folders[id], name: name.trim() } } };
}

/** Removes the folder only: what was inside it moves up into its parent. */
export function removeFolder(t: Tree, id: string): Tree {
  if (!t.folders[id]) return t;
  const up = parentOfFolder(t, id);
  const folders = { ...t.folders };
  delete folders[id];
  for (const f of Object.values(folders)) if (f.parent === id) folders[f.id] = { ...f, parent: up };
  const place = { ...t.place };
  for (const k of Object.keys(place)) if (place[k] === id) place[k] = up;
  const order = { ...t.order };
  const inner = order[id] ?? [];
  delete order[id];
  if (order[up]) {
    const i = order[up].indexOf(folderKey(id));
    order[up] = i < 0 ? order[up] : [...order[up].slice(0, i), ...inner, ...order[up].slice(i + 1)];
  }
  return { folders, place, order, open: t.open.filter((f) => f !== id), lessonsHome: t.lessonsHome === id ? up : t.lessonsHome };
}

/**
 * Puts `keys` into folder `to`. With `siblings` (the folder's children as shown now) the order is kept by hand:
 * they go just before `before`, or at the end. Without it they take their place by name.
 * A folder is never put inside itself.
 */
export function move(t: Tree, keys: string[], to: string, opts: { before?: string | null; siblings?: string[] } = {}): Tree {
  const dest = exists(t, to) ? to : ROOT;
  const folders = { ...t.folders };
  const place = { ...t.place };
  const moved: string[] = [];
  for (const k of keys) {
    if (isFolderKey(k)) {
      const id = idOf(k);
      if (!folders[id] || isInside({ ...t, folders }, id, dest)) continue;
      folders[id] = { ...folders[id], parent: dest };
    } else {
      place[k] = dest;
    }
    moved.push(k);
  }
  if (!moved.length) return t;
  const gone = new Set(moved);
  const order: Record<string, string[]> = {};
  for (const [f, list] of Object.entries(t.order)) order[f] = list.filter((k) => !gone.has(k));
  if (opts.siblings) {
    const list = opts.siblings.filter((k) => !gone.has(k));
    const i = opts.before ? list.indexOf(opts.before) : -1;
    list.splice(i < 0 ? list.length : i, 0, ...moved);
    order[dest] = list;
  } else if (order[dest]?.length) {
    order[dest] = [...order[dest], ...moved];
  }
  return { ...t, folders, place, order };
}

export function setOpen(t: Tree, ids: string[], on: boolean): Tree {
  const s = new Set(t.open);
  for (const id of ids) { if (on) s.add(id); else s.delete(id); }
  if (s.size === t.open.length && ids.every((id) => t.open.includes(id) === on)) return t;
  return { ...t, open: [...s] };
}

/** Makes (or finds) the folders `names` under `parent`, one inside the next; returns the innermost. */
export function ensurePath(t: Tree, names: string[], parent: string = ROOT): [Tree, string, string[]] {
  let cur = parent;
  let tree = t;
  const made: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const found = Object.values(tree.folders).find((f) => parentOfFolder(tree, f.id) === cur && f.name.toLowerCase() === name.toLowerCase());
    if (found) { cur = found.id; continue; }
    const [next, id] = addFolder(tree, name, cur);
    tree = next;
    made.push(id);
    cur = id;
  }
  return [tree, cur, made];
}

/** Boards from a .zip go into the folders they were in inside the zip, in the zip's order. */
export function placeImported(t: Tree, items: { key: string; path: string[] }[]): Tree {
  let tree = t;
  const fresh = new Set<string>();
  for (const it of items) {
    if (!it.path.length) continue;
    const [next, folder, made] = ensurePath(tree, it.path);
    made.forEach((m) => fresh.add(m));
    tree = { ...next, place: { ...next.place, [it.key]: folder } };
    if (fresh.has(folder)) tree = { ...tree, order: { ...tree.order, [folder]: [...(tree.order[folder] ?? []), it.key] } };
  }
  return tree;
}

// ── Tidy up: put boards named like lectures, and lessons that share a name prefix, into folders ─────────────

const LECTURE = /^\s*(?:lecture|lect|lec|l)\s*\.?\s*(\d{1,3})(?!\d)\s*([a-z])?(?![a-z])/i;
const PREFIX = /^([^·]+?)\s*·\s+\S/;

/** "L4 · Patterns" → { n: 4, part: '' }; "L13b · Pow" → { n: 13, part: 'b' }; "Lecture 7 notes" → { n: 7 }. */
export function lectureOf(name: string): { n: number; part: string } | null {
  const m = LECTURE.exec(name);
  return m ? { n: Number(m[1]), part: (m[2] ?? '').toLowerCase() } : null;
}

/** "OS · Semaphores" → "OS"; "Mid Q3 · Table" → "Mid"; "OS exam · map" → "OS". */
export function prefixOf(name: string): string | null {
  const m = PREFIX.exec(name);
  const word = m?.[1].match(/^[\p{L}\p{N}]+/u)?.[0];
  return word && word.length <= 24 ? word : null;
}

export type Group = { parent: string; name: string; keys: string[]; folder: string | null; lecture: boolean };

/** Folders that would tidy what has never been moved by hand. Nothing changes until applyGroups. */
export function suggestGroups(t: Tree, entries: Entry[]): Group[] {
  const groups = new Map<string, Group>();
  const childFolder = (parent: string, name: string) =>
    Object.values(t.folders).find((f) => parentOfFolder(t, f.id) === parent && f.name.toLowerCase() === name.toLowerCase())?.id ?? null;
  const lectureFolderIn = (parent: string) => Object.values(t.folders).some((f) => parentOfFolder(t, f.id) === parent && /^lecture \d+$/i.test(f.name));
  const lectures = new Map<string, number>();
  for (const e of entries) {
    if (t.place[e.key] !== undefined) continue;
    const parent = parentOf(t, e.key, e.home);
    const lec = lectureOf(e.name);
    const name = lec ? `Lecture ${lec.n}` : prefixOf(e.name);
    if (!name) continue;
    if (lec) lectures.set(parent, (lectures.get(parent) ?? 0) + 1);
    const id = `${parent}\u0000${name.toLowerCase()}`;
    const g = groups.get(id) ?? { parent, name, keys: [], folder: childFolder(parent, name), lecture: !!lec };
    g.keys.push(e.key);
    groups.set(id, g);
  }
  // A lecture gets its own folder (even with one board) once there are lectures to sort; any other group needs two.
  return [...groups.values()].filter((g) =>
    g.folder ? true : g.lecture ? (lectures.get(g.parent) ?? 0) >= 2 || lectureFolderIn(g.parent) : g.keys.length >= 2)
    .sort((a, b) => natural(a.name, b.name));
}

export function applyGroups(t: Tree, groups: Group[], entries: Entry[]): Tree {
  const byKey = new Map(entries.map((e) => [e.key, e]));
  let tree = t;
  for (const g of groups) {
    let folder = g.folder && tree.folders[g.folder] ? g.folder : null;
    const fresh = !folder;
    if (!folder) [tree, folder] = addFolder(tree, g.name, g.parent);
    tree = move(tree, g.keys, folder);
    if (fresh && g.lecture) {
      // Part a before part b; parts without a letter in the order they were made (or imported).
      const sorted = [...g.keys].sort((a, b) => {
        const ea = byKey.get(a), eb = byKey.get(b);
        const pa = lectureOf(ea?.name ?? '')?.part ?? '', pb = lectureOf(eb?.name ?? '')?.part ?? '';
        return pa.localeCompare(pb) || (ea?.rank ?? 0) - (eb?.rank ?? 0);
      });
      tree = { ...tree, order: { ...tree.order, [folder]: sorted } };
    }
  }
  // Folders stay open or closed as they were: tidying should not make the list longer.
  return { ...tree, open: t.open };
}

/** "Not now": leave these where they are and stop suggesting them. */
export function keepWhereTheyAre(t: Tree, groups: Group[]): Tree {
  const place = { ...t.place };
  for (const g of groups) for (const k of g.keys) place[k] = g.parent;
  return { ...t, place };
}
