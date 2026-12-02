// Boards on the left, as a file tree: folders you make, boards and lessons inside them.
// Nothing here re-sorts by "last edited": opening a board only highlights it, so the list never jumps and
// the scroll position is kept, even after closing and reopening (Shift+Tab).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent as RPointerEvent } from 'react';
import type { BoardMeta } from '../board/storage';
import type { LessonRow } from '../board/lessons';
import {
  addFolder, allItems, ancestors, applyGroups, buildTree, folderKey, idOf, isFolderKey, isInside, keepWhereTheyAre,
  move, newFolderId, removeFolder, renameFolder, ROOT, setOpen, suggestGroups, visibleRows, type Entry, type TNode, type Tree,
} from '../board/tree';
import { useKeys } from './shortcuts';

export type ZipPick = { key: string; path: string[] };

type Props = {
  tree: Tree;
  onTree: (change: (t: Tree) => Tree) => void;
  current: { id: string; name: string; lessonId?: string };
  boards: BoardMeta[];
  lessons: LessonRow[];
  onOpen: (id: string) => void;
  onOpenLesson: (id: string) => void;
  onRebuildLesson: (id: string) => void;
  /** Makes a board in this folder, opens it, and asks for its name (renameKey). */
  onNew: (folder: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onDownloadBoard: (id: string) => void;
  onImport: (files: File[]) => void;
  onDownloadZip: (picks: ZipPick[]) => void;
  packing: boolean;
  /** A row to start renaming (a new board). */
  renameKey: string | null;
  onRenameStarted: () => void;
  /** Changes when the tree was opened from the keyboard or a button, so it takes the keyboard. */
  focusTick: number;
  onWidth: (w: number, done: boolean) => void;
  onClose: () => void;
};

type Row = { node: TNode; depth: number; path?: string };
type Zone = 'before' | 'after' | 'into';
type Menu = { key: string; x: number; y: number; mode: 'main' | 'move' };

// Kept while the page is open, so the list comes back where you left it.
let lastScroll = 0;
const MIN_W = 220, MAX_W = 560;
const narrow = () => window.innerWidth < 760;

export function Explorer(p: Props) {
  const { hint } = useKeys();
  const { tree, onTree } = p;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ key: string; draft: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drop, setDrop] = useState<{ key: string; zone: Zone } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragKeys = useRef<string[] | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reveal = useRef(true);

  // ── What to show ──────────────────────────────────────────────────────────
  const lessonIds = useMemo(() => new Set(p.lessons.map((l) => l.id)), [p.lessons]);
  const lessonById = useMemo(() => new Map(p.lessons.map((l) => [l.id, l])), [p.lessons]);
  const boardById = useMemo(() => new Map(p.boards.map((b) => [b.id, b])), [p.boards]);
  // A lesson you opened is one row (the lesson), not a second copy among the boards.
  const edited = useMemo(() => new Set(p.boards.filter((b) => b.lessonId && lessonIds.has(b.lessonId)).map((b) => b.lessonId!)), [p.boards, lessonIds]);
  const entries = useMemo<Entry[]>(() => [
    ...p.boards.filter((b) => !(b.lessonId && lessonIds.has(b.lessonId))).map((b) => ({ key: `b:${b.id}`, name: b.name, home: ROOT, rank: b.createdAt })),
    ...p.lessons.map((l, i) => ({ key: `l:${l.id}`, name: l.title || l.id, home: tree.lessonsHome, rank: i })),
  ], [p.boards, p.lessons, lessonIds, tree.lessonsHome]);
  const homeOf = (k: string) => (k.startsWith('l:') ? tree.lessonsHome : ROOT);
  const nodes = useMemo(() => {
    const all = buildTree(tree, entries);
    // An empty Lessons folder is only noise when there are no lessons at all.
    return p.lessons.length ? all : all.filter((n) => !(n.key === folderKey(tree.lessonsHome) && !n.children.length));
  }, [tree, entries, p.lessons.length]);
  const openSet = useMemo(() => new Set(tree.open), [tree.open]);
  const currentKey = p.current.lessonId && lessonIds.has(p.current.lessonId) ? `l:${p.current.lessonId}` : `b:${p.current.id}`;
  const holdsCurrent = useMemo(() => new Set(ancestors(tree, currentKey, homeOf(currentKey))), [tree, currentKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const siblings = useMemo(() => {
    const m = new Map<string, string[]>();
    const walk = (ns: TNode[], parent: string) => { m.set(parent, ns.map((n) => n.key)); for (const n of ns) if (n.folder) walk(n.children, idOf(n.key)); };
    walk(nodes, ROOT);
    return m;
  }, [nodes]);
  const folderList = useMemo(() => {
    const out: { id: string; name: string; depth: number }[] = [];
    const walk = (ns: TNode[]) => { for (const n of ns) if (n.folder) { out.push({ id: idOf(n.key), name: n.name, depth: n.depth }); walk(n.children); } };
    walk(nodes);
    return out;
  }, [nodes]);

  const q = query.trim().toLowerCase();
  const rows = useMemo<Row[]>(() => {
    if (!q) return visibleRows(nodes, openSet).map((n) => ({ node: n, depth: n.depth }));
    // A number matches that whole number: "lecture 4" finds L4 and Lecture 4, not L14.
    const terms = q.split(/\s+/).map((t) => (/^\d+$/.test(t) ? new RegExp(`(^|\\D)0*${t}(\\D|$)`) : t));
    return allItems(nodes)
      .map(({ node, folders }) => ({ node, path: folders.map((f) => tree.folders[idOf(f)]?.name ?? '').join(' › ') }))
      .filter((r) => { const hay = `${r.node.name} ${r.path}`.toLowerCase(); return terms.every((t) => (typeof t === 'string' ? hay.includes(t) : t.test(hay))); })
      .map((r) => ({ ...r, depth: 0 }));
  }, [q, nodes, openSet, tree.folders]);

  const groups = useMemo(() => suggestGroups(tree, entries), [tree, entries]);

  // ── Keep your place ───────────────────────────────────────────────────────
  // The folders holding the open board are opened, and it is scrolled into view only if it is off screen.
  useEffect(() => {
    reveal.current = true;
    const up = ancestors(tree, currentKey, homeOf(currentKey));
    if (up.some((id) => !tree.open.includes(id))) onTree((t) => setOpen(t, up, true));
  }, [currentKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => { if (listRef.current) listRef.current.scrollTop = lastScroll; }, []);

  useLayoutEffect(() => {
    if (!reveal.current || q) return;
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-key="${CSS.escape(currentKey)}"]`);
    if (!list || !el) {
      if (ancestors(tree, currentKey, homeOf(currentKey)).every((id) => openSet.has(id))) reveal.current = false;
      return;
    }
    reveal.current = false;
    const a = list.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) list.scrollTop += b.top - a.top - (a.height - b.height) / 2;
  });

  // Opened from the keyboard or a button: the tree takes the keyboard (↑ ↓ ← → Enter).
  useEffect(() => {
    if (!p.focusTick) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(currentKey)}"]`) ?? listRef.current?.querySelector<HTMLElement>('[data-key]');
    el?.focus({ preventScroll: true });
    if (el) setActive(el.dataset.key ?? null);
  }, [p.focusTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Closing with the keyboard inside hands it back to the board, so P, V, … work straight away.
  const hasFocus = useRef(false);
  useEffect(() => () => {
    if (hasFocus.current) setTimeout(() => document.querySelector<HTMLElement>('.excalidraw-container')?.focus(), 0);
  }, []);

  // A new board asks for its name.
  useEffect(() => {
    if (!p.renameKey) return;
    const n = p.boards.find((b) => `b:${b.id}` === p.renameKey);
    if (!n) return;
    setRenaming({ key: p.renameKey, draft: n.name });
    setActive(p.renameKey);
    p.onRenameStarted();
  }, [p.renameKey, p.boards]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e.target as HTMLElement).closest?.('.lb-menu')) setMenu(null); };
    const gone = () => setMenu(null);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('resize', gone);
    return () => { window.removeEventListener('pointerdown', close, true); window.removeEventListener('resize', gone); };
  }, [menu]);

  // ── Doing things ─────────────────────────────────────────────────────────
  const nameOf = (key: string) => {
    if (isFolderKey(key)) return tree.folders[idOf(key)]?.name ?? '';
    if (key.startsWith('l:')) { const l = lessonById.get(idOf(key)); return l?.title || idOf(key); }
    return boardById.get(idOf(key))?.name ?? '';
  };
  const parentOfKey = (key: string) => ancestors(tree, key, homeOf(key)).at(-1) ?? ROOT;
  /** Where "+ Board" puts a board: in the folder you are on, or next to the row you are on. */
  const here = () => {
    const k = active ?? currentKey;
    return isFolderKey(k) && tree.folders[idOf(k)] ? idOf(k) : parentOfKey(k);
  };
  const hereName = () => { const h = here(); return h === ROOT ? 'at the top' : `in ${tree.folders[h]?.name}`; };

  const toggleFolder = (fid: string) => onTree((t) => setOpen(t, [fid], !t.open.includes(fid)));
  const openRow = (n: TNode) => {
    setActive(n.key);
    if (n.folder) { toggleFolder(idOf(n.key)); return; }
    if (n.key === currentKey) { if (narrow()) p.onClose(); return; }
    if (n.key.startsWith('l:')) p.onOpenLesson(idOf(n.key)); else p.onOpen(idOf(n.key));
    if (narrow()) p.onClose();
  };

  const nameNewFolder = (id: string) => { setRenaming({ key: folderKey(id), draft: 'New folder' }); setActive(folderKey(id)); };
  const newFolder = (parent: string) => {
    const id = newFolderId();
    onTree((t) => addFolder(t, 'New folder', parent, id)[0]);
    nameNewFolder(id);
  };

  const commitRename = () => {
    if (!renaming) return;
    const { key, draft } = renaming;
    setRenaming(null);
    const name = draft.trim();
    if (!name || name === nameOf(key)) return;
    if (isFolderKey(key)) onTree((t) => renameFolder(t, idOf(key), name));
    else if (key.startsWith('b:')) p.onRename(idOf(key), name);
    focusRow(key);
  };

  const removeFolderRow = (key: string) => {
    setConfirming(null);
    onTree((t) => removeFolder(t, idOf(key)));
  };

  const moveTo = (keys: string[], folder: string) => {
    onTree((t) => (folder === ROOT ? move(t, keys, ROOT) : setOpen(move(t, keys, folder), [folder], true)));
  };
  const moveToNewFolder = (keys: string[]) => {
    const id = newFolderId();
    const parents = new Set(keys.map(parentOfKey));
    const parent = parents.size === 1 ? [...parents][0] : ROOT;
    onTree((t) => setOpen(move(addFolder(t, 'New folder', parent, id)[0], keys, id), [id], true));
    nameNewFolder(id);
  };

  const focusRow = (key: string) => setTimeout(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  }, 0);

  // ── Selecting several (to move, or download as one .zip) ──────────────────
  const toggleEditing = () => { if (editing) setPicked(new Set()); setEditing(!editing); setMenu(null); };
  const insidePicked = (key: string) => ancestors(tree, key, homeOf(key)).some((f) => picked.has(folderKey(f)));
  const togglePick = (key: string) => setPicked((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const topKeys = nodes.map((n) => n.key);
  const allPicked = topKeys.length > 0 && topKeys.every((k) => picked.has(k));
  const moveKeys = [...picked].filter((k) => !insidePicked(k));
  const zipPicks: ZipPick[] = allItems(nodes)
    .filter(({ node, folders }) => (picked.has(node.key) || folders.some((f) => picked.has(f))) && !(node.key.startsWith('l:') && lessonById.get(idOf(node.key))?.error))
    .map(({ node, folders }) => ({ key: node.key, path: folders.map((f) => tree.folders[idOf(f)]?.name ?? '') }));

  // ── Dragging rows into folders, or between rows to reorder ────────────────
  const zoneFor = (e: DragEvent, n: TNode): Zone => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    if (n.folder) return y < 0.25 ? 'before' : y > 0.75 && !(openSet.has(idOf(n.key)) && n.children.length) ? 'after' : 'into';
    return y < 0.5 ? 'before' : 'after';
  };
  const canDrop = (keys: string[], target: string) => keys.every((k) => !isFolderKey(k) || !isInside(tree, idOf(k), target));
  const onDragStart = (e: DragEvent, n: TNode) => {
    if (q || renaming) { e.preventDefault(); return; }
    dragKeys.current = editing && picked.has(n.key) ? [...picked].filter((k) => !insidePicked(k)) : [n.key];
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', n.name);
    setTimeout(() => setDragging(true), 0); // changing the page during dragstart can cancel the drag
  };
  const onDragOver = (e: DragEvent, n: TNode | null) => {
    if (n) e.stopPropagation();
    const keys = dragKeys.current;
    if (!keys) { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } return; }
    const zone = n ? zoneFor(e, n) : 'into';
    const target = !n ? ROOT : zone === 'into' ? idOf(n.key) : n.parent;
    if ((n && keys.includes(n.key)) || !canDrop(keys, target)) { setDrop(null); return; }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const key = n?.key ?? ROOT;
    if (drop?.key !== key || drop.zone !== zone) setDrop({ key, zone });
  };
  const onDrop = (e: DragEvent, n: TNode | null) => {
    e.preventDefault();
    e.stopPropagation();
    const keys = dragKeys.current;
    dragKeys.current = null;
    setDrop(null);
    setDragging(false);
    if (!keys) { const files = Array.from(e.dataTransfer.files); if (files.length) p.onImport(files); return; }
    if (!n) { onTree((t) => move(t, keys, ROOT)); return; }
    const zone = zoneFor(e, n);
    if (zone === 'into') { moveTo(keys, idOf(n.key)); return; }
    const sibs = siblings.get(n.parent) ?? [];
    const before = zone === 'before' ? n.key : sibs.slice(sibs.indexOf(n.key) + 1).find((k) => !keys.includes(k)) ?? null;
    onTree((t) => move(t, keys, n.parent, { before, siblings: sibs }));
  };
  const onDragEnd = () => { dragKeys.current = null; setDrop(null); setDragging(false); };

  // ── Keyboard: ↑ ↓ move, → opens a folder, ← closes it (or goes to its folder), Enter opens, F2 renames ──
  const onRowKey = (e: KeyboardEvent, n: TNode, i: number) => {
    if (e.target !== e.currentTarget) return;
    const go = (j: number) => { const r = rows[Math.max(0, Math.min(rows.length - 1, j))]; if (r) { setActive(r.node.key); focusRow(r.node.key); } };
    const fid = n.folder ? idOf(n.key) : null;
    switch (e.key) {
      case 'ArrowDown': go(i + 1); break;
      case 'ArrowUp': if (i === 0) searchRef.current?.focus(); else go(i - 1); break;
      case 'Home': go(0); break;
      case 'End': go(rows.length - 1); break;
      case 'ArrowRight':
        if (fid && !openSet.has(fid)) onTree((t) => setOpen(t, [fid], true));
        else if (fid && n.children.length) go(i + 1);
        break;
      case 'ArrowLeft':
        if (fid && openSet.has(fid)) onTree((t) => setOpen(t, [fid], false));
        else if (!q && n.parent !== ROOT) { const k = folderKey(n.parent); setActive(k); focusRow(k); }
        break;
      case 'Enter': case ' ': openRow(n); break;
      case 'F2': if (!n.key.startsWith('l:')) setRenaming({ key: n.key, draft: n.name }); break;
      case 'Delete': case 'Backspace': if (n.key.startsWith('b:')) setConfirming(n.key); else if (n.folder) setConfirming(n.key); break;
      case 'ContextMenu': { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ key: n.key, x: r.left + 40, y: r.bottom, mode: 'main' }); break; }
      default:
        if (e.key === 'F10' && e.shiftKey) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ key: n.key, x: r.left + 40, y: r.bottom, mode: 'main' }); break; }
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const onRootKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (menu) { setMenu(null); return; }
    if (confirming) { setConfirming(null); return; }
    if (query) { setQuery(''); return; }
    if (editing) { toggleEditing(); return; }
    p.onClose();
  };

  const openMenu = (e: MouseEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(key);
    if (menu?.key === key) { setMenu(null); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // Level with its own row, just right of it, so it is clear which row it belongs to.
    setMenu({ key, x: e.type === 'contextmenu' ? e.clientX : r.right + 6, y: e.type === 'contextmenu' ? e.clientY : r.top - 4, mode: 'main' });
  };

  // ── Resize by dragging the edge ──────────────────────────────────────────
  const onResize = (e: RPointerEvent) => {
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const left = rootRef.current?.getBoundingClientRect().left ?? 0;
    const w = (x: number) => Math.round(Math.max(MIN_W, Math.min(MAX_W, x - left)));
    const moveIt = (m: PointerEvent) => p.onWidth(w(m.clientX), false);
    const up = (m: PointerEvent) => { el.removeEventListener('pointermove', moveIt); el.removeEventListener('pointerup', up); p.onWidth(w(m.clientX), true); };
    el.addEventListener('pointermove', moveIt);
    el.addEventListener('pointerup', up);
  };

  // ── The tidy-up suggestion ───────────────────────────────────────────────
  const suggestion = (() => {
    if (!groups.length || q || editing) return null;
    const lec = groups.filter((g) => g.lecture);
    const other = groups.filter((g) => !g.lecture);
    const things = (gs: typeof groups) => {
      const keys = gs.flatMap((g) => g.keys);
      const b = keys.filter((k) => k.startsWith('b:')).length, l = keys.length - b;
      return [b && `${b} board${b === 1 ? '' : 's'}`, l && `${l} lesson${l === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
    };
    const parts: string[] = [];
    if (lec.length) {
      const ns = lec.map((g) => Number(g.name.replace(/\D+/g, ''))).sort((a, b) => a - b);
      parts.push(`${things(lec)} into ${ns.length === 1 ? `the Lecture ${ns[0]} folder` : `Lecture ${ns[0]}–${ns[ns.length - 1]} folders`}`);
    }
    if (other.length) {
      const names = other.map((g) => g.name);
      parts.push(`${things(other)} into ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''} folder${names.length === 1 ? '' : 's'}`);
    }
    return parts.join(', and ');
  })();

  // ── Rows ─────────────────────────────────────────────────────────────────
  const when = (t: number) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const focusKey = rows.some((r) => r.node.key === active) ? active : rows.some((r) => r.node.key === currentKey) ? currentKey : rows[0]?.node.key;

  const renderRow = ({ node: n, depth, path }: Row, i: number) => {
    const isLesson = n.key.startsWith('l:');
    const lesson = isLesson ? lessonById.get(idOf(n.key)) : undefined;
    const board = n.key.startsWith('b:') ? boardById.get(idOf(n.key)) : undefined;
    const fid = n.folder ? idOf(n.key) : '';
    const isOpen = n.folder && openSet.has(fid);
    const on = n.key === currentKey;
    const dz = drop?.key === n.key ? drop.zone : null;
    const tip = n.folder ? `${n.name} — ${n.count} inside` : board ? `${n.name}\nEdited ${when(board.updatedAt)}` : lesson?.error ? `${n.name}: has an error` : `${n.name}${edited.has(idOf(n.key)) ? '\nLesson (with your edits)' : '\nLesson'}`;
    const ticked = picked.has(n.key) || insidePicked(n.key);
    return (
      <div
        key={n.key}
        data-key={n.key}
        role="treeitem"
        aria-level={depth + 1}
        aria-expanded={n.folder ? isOpen : undefined}
        aria-selected={on}
        aria-current={on ? 'true' : undefined}
        aria-disabled={lesson?.error ? true : undefined}
        tabIndex={n.key === focusKey ? 0 : -1}
        className={`lb-row-t${on ? ' on' : ''}${n.folder ? ' folder' : ''}${lesson?.error ? ' broken' : ''}${dz ? ` drop-${dz}` : ''}${menu?.key === n.key ? ' menu-on' : ''}`}
        style={{ paddingLeft: 6 + depth * 16 }}
        title={tip}
        draggable={!q && !renaming}
        onDragStart={(e) => onDragStart(e, n)}
        onDragOver={(e) => onDragOver(e, n)}
        onDragLeave={() => { if (drop?.key === n.key) setDrop(null); }}
        onDrop={(e) => onDrop(e, n)}
        onDragEnd={onDragEnd}
        onClick={() => {
          if (renaming?.key === n.key || lesson?.error) return;
          if (editing && !insidePicked(n.key)) { setActive(n.key); togglePick(n.key); } else openRow(n);
        }}
        onDoubleClick={(e) => { if (!isLesson && !n.folder) { e.preventDefault(); setRenaming({ key: n.key, draft: n.name }); } }}
        onContextMenu={(e) => openMenu(e, n.key)}
        onKeyDown={(e) => onRowKey(e, n, i)}
        onFocus={() => setActive(n.key)}
      >
        {n.folder
          ? <span className="lb-t-toggle" onClick={(e) => { e.stopPropagation(); setActive(n.key); toggleFolder(fid); }}><Chevron open={!!isOpen} /></span>
          : <span className="lb-t-gap" />}
        {editing && (
          <input type="checkbox" className="lb-tick" tabIndex={-1} checked={ticked} disabled={insidePicked(n.key) || !!lesson?.error}
            onClick={(e) => e.stopPropagation()} onChange={() => togglePick(n.key)} aria-label={`Select ${n.name}`} />
        )}
        <Icon kind={n.folder ? (isOpen ? 'open' : 'folder') : isLesson || boardById.get(n.key.slice(2))?.kind === 'doc' ? 'lesson' : 'board'} />
        {renaming?.key === n.key ? (
          <input
            className="lb-t-rename"
            autoFocus
            value={renaming.draft}
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRenaming({ key: n.key, draft: e.target.value })}
            onBlur={commitRename}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') { setRenaming(null); focusRow(n.key); }
            }}
          />
        ) : (
          <span className="lb-t-name">
            {n.name}
            {path && <small>{path}</small>}
          </span>
        )}
        {n.folder && !isOpen && holdsCurrent.has(fid) && <span className="lb-t-here" title="The open board is in here" />}
        {n.folder && <span className="lb-t-count">{n.count || ''}</span>}
        {isLesson && edited.has(idOf(n.key)) && <span className="lb-t-dot" title="You have edited this lesson's board" />}
        {confirming === n.key ? (
          <span className="lb-confirm" onClick={(e) => e.stopPropagation()}>
            {n.folder
              ? <button type="button" className="lb-btn danger" onClick={() => removeFolderRow(n.key)} title="Only the folder goes; what is inside moves up">Remove folder</button>
              : <button type="button" className="lb-btn danger" onClick={() => { setConfirming(null); p.onDelete(idOf(n.key)); }}>Delete</button>}
            <button type="button" className="lb-btn" autoFocus onClick={() => { setConfirming(null); focusRow(n.key); }}>Keep</button>
          </span>
        ) : (
          <button type="button" className="lb-t-more" tabIndex={-1} onClick={(e) => openMenu(e, n.key)} aria-label={`More for ${n.name}`} title="Rename, move, delete…">⋯</button>
        )}
      </div>
    );
  };

  // ── The menu (⋯ or right-click) ──────────────────────────────────────────
  const renderMenu = () => {
    if (!menu) return null;
    const k = menu.key;
    const close = () => setMenu(null);
    const style = { left: Math.min(menu.x, window.innerWidth - 240), top: Math.min(menu.y, window.innerHeight - 320) };
    if (k === '__more') {
      return (
        <div className="lb-menu" style={style} role="menu">
          <button type="button" role="menuitem" onClick={() => { close(); p.onDownloadBoard(p.current.id); }}>Download this board</button>
          <button type="button" role="menuitem" onClick={() => { close(); fileRef.current?.click(); }}>Open file… <small>.excalidraw or .zip</small></button>
          <button type="button" role="menuitem" onClick={toggleEditing}>{editing ? 'Stop selecting' : 'Select several…'} <small>move or download as .zip</small></button>
          <hr />
          <button type="button" role="menuitem" onClick={() => { close(); onTree((t) => ({ ...t, open: [] })); }}>Collapse all folders</button>
          <button type="button" role="menuitem" onClick={() => { close(); onTree((t) => ({ ...t, open: Object.keys(t.folders) })); }}>Expand all folders</button>
        </div>
      );
    }
    const keys = editing && picked.has(k) ? moveKeys : [k];
    if (menu.mode === 'move') {
      const blocked = (fid: string) => keys.some((x) => isFolderKey(x) && isInside(tree, idOf(x), fid));
      const from = parentOfKey(k);
      return (
        <div className="lb-menu lb-menu-move" style={style} role="menu" aria-label="Move to">
          <div className="lb-menu-head">Move {keys.length > 1 ? `${keys.length} things` : `“${nameOf(k)}”`} to</div>
          <button type="button" role="menuitem" disabled={from === ROOT} onClick={() => { close(); moveTo(keys, ROOT); }}><Icon kind="top" /> Top level</button>
          {folderList.map((f) => (
            <button key={f.id} type="button" role="menuitem" disabled={f.id === from || blocked(f.id)} style={{ paddingLeft: 10 + f.depth * 14 }}
              onClick={() => { close(); moveTo(keys, f.id); }}>
              <Icon kind="folder" /> {f.name}
            </button>
          ))}
          <hr />
          <button type="button" role="menuitem" onClick={() => { close(); moveToNewFolder(keys); }}>＋ New folder…</button>
        </div>
      );
    }
    const isLesson = k.startsWith('l:');
    const folder = isFolderKey(k);
    const id = idOf(k);
    return (
      <div className="lb-menu" style={style} role="menu">
        {folder ? (
          <>
            <button type="button" role="menuitem" onClick={() => { close(); p.onNew(id); }}>＋ New board here</button>
            <button type="button" role="menuitem" onClick={() => { close(); newFolder(id); }}>＋ New folder here</button>
            <hr />
          </>
        ) : (
          <button type="button" role="menuitem" onClick={() => { close(); const n = rows.find((r) => r.node.key === k)?.node; if (n) openRow(n); }}>Open</button>
        )}
        {!isLesson && <button type="button" role="menuitem" onClick={() => { close(); setRenaming({ key: k, draft: nameOf(k) }); }}>Rename <small>F2</small></button>}
        <button type="button" role="menuitem" onClick={() => setMenu({ ...menu, mode: 'move' })}>Move to… <small>or drag it</small></button>
        {k.startsWith('b:') && <button type="button" role="menuitem" onClick={() => { close(); p.onDownloadBoard(id); }}>Download</button>}
        {isLesson && edited.has(id) && <button type="button" role="menuitem" onClick={() => { close(); p.onRebuildLesson(id); }}>Rebuild from the lesson file <small>replaces your edits</small></button>}
        {isLesson && <a role="menuitem" href={`/player/#${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" onClick={close}>Open in the lesson player</a>}
        {!isLesson && <hr />}
        {k.startsWith('b:') && <button type="button" role="menuitem" className="danger" onClick={() => { close(); setConfirming(k); }}>Delete…</button>}
        {folder && (
          <button type="button" role="menuitem" className="danger" onClick={() => {
            close();
            const n = rows.find((r) => r.node.key === k)?.node;
            if (n && !n.count && !n.children.length) removeFolderRow(k); else setConfirming(k);
          }}>Remove folder <small>keeps what is inside</small></button>
        )}
      </div>
    );
  };

  return (
    <aside
      ref={rootRef}
      className="lb-explorer"
      aria-label="Boards and lessons"
      onKeyDown={onRootKey}
      onFocus={() => { hasFocus.current = true; }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hasFocus.current = false; }}
    >
      <header className="lb-ex-head">
        <h2>Boards</h2>
        <span className="lb-grow" />
        <button type="button" className="lb-ex-btn" onClick={() => p.onNew(here())} title={`New board ${hereName()}`} aria-label="New board"><Icon kind="newBoard" /></button>
        <button type="button" className="lb-ex-btn" onClick={() => newFolder(ROOT)} title="New folder (drag boards onto it; ⋯ on a folder makes one inside it)" aria-label="New folder"><Icon kind="newFolder" /></button>
        <button type="button" className={`lb-ex-btn${menu?.key === '__more' ? ' on' : ''}`} onClick={(e) => openMenu(e, '__more')} title="Download, open file, select several…" aria-label="More">⋯</button>
        <button type="button" className="lb-ex-btn" onClick={p.onClose} aria-label="Close" title={`Close${hint('boards')}`}>×</button>
        <input ref={fileRef} type="file" accept=".excalidraw,.json,.zip,application/json,application/zip" multiple hidden
          onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) p.onImport(f); e.target.value = ''; }} />
      </header>
      <div className="lb-ex-search">
        <input
          ref={searchRef}
          type="search"
          placeholder="Find a board or lesson…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && rows[0]) { e.preventDefault(); setActive(rows[0].node.key); focusRow(rows[0].node.key); }
            if (e.key === 'Enter' && q && rows[0]) { e.preventDefault(); openRow(rows[0].node); }
          }}
          aria-label="Find a board or lesson"
        />
      </div>
      {suggestion && (
        <div className="lb-ex-tip">
          <p><b>Tidy up?</b> Put {suggestion}.</p>
          <div>
            <button type="button" className="lb-btn primary" onClick={() => onTree((t) => applyGroups(t, groups, entries))}>Make the folders</button>
            <button type="button" className="lb-link" onClick={() => onTree((t) => keepWhereTheyAre(t, groups))}>Not now</button>
          </div>
        </div>
      )}
      <div
        ref={listRef}
        className="lb-ex-list"
        role="tree"
        aria-label="Boards and lessons"
        onScroll={(e) => { lastScroll = e.currentTarget.scrollTop; }}
        onDragOver={(e) => onDragOver(e, null)}
        onDrop={(e) => onDrop(e, null)}
      >
        {rows.map(renderRow)}
        {!rows.length && <p className="lb-hint lb-ex-empty">{q ? 'Nothing matches.' : 'No boards yet.'}</p>}
        <div className={`lb-ex-end${drop?.key === ROOT ? ' drop-into' : ''}`} aria-hidden="true">{dragging ? 'Drop here for the top level' : ''}</div>
      </div>
      {editing && (
        <div className="lb-ex-bar">
          <label className="lb-check" title="Select everything">
            <input type="checkbox" checked={allPicked} onChange={(e) => setPicked(e.target.checked ? new Set(topKeys) : new Set())} /> All
          </label>
          <select
            value=""
            disabled={!moveKeys.length}
            onChange={(e) => { const v = e.target.value; if (!v) return; if (v === '__new') moveToNewFolder(moveKeys); else moveTo(moveKeys, v); setPicked(new Set()); }}
            aria-label="Move the selected to a folder"
          >
            <option value="">Move to…</option>
            <option value={ROOT}>Top level</option>
            {folderList.map((f) => <option key={f.id} value={f.id} disabled={moveKeys.some((x) => isFolderKey(x) && isInside(tree, idOf(x), f.id))}>{'  '.repeat(f.depth)}{f.name}</option>)}
            <option value="__new">＋ New folder…</option>
          </select>
          <button type="button" className="lb-btn primary" disabled={!zipPicks.length || p.packing} onClick={() => p.onDownloadZip(zipPicks)}
            title="One .zip with the selected boards, in their folders. On the other computer: Boards → ⋯ → Open file… and pick the zip.">
            {p.packing ? 'Packing…' : `⬇ ${zipPicks.length || ''} as .zip`}
          </button>
          <span className="lb-grow" />
          <button type="button" className="lb-btn" onClick={toggleEditing}>Done</button>
        </div>
      )}
      {renderMenu()}
      <div className="lb-ex-resize" onPointerDown={onResize} onDoubleClick={() => p.onWidth(300, true)} title="Drag to resize (double-click: default)" aria-hidden="true" />
    </aside>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={`lb-t-chev${open ? ' open' : ''}`} viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}

function Icon({ kind }: { kind: 'folder' | 'open' | 'board' | 'lesson' | 'newBoard' | 'newFolder' | 'top' }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg className={`lb-t-icon ${kind}`} viewBox="0 0 16 16" aria-hidden="true">
      {kind === 'folder' && <path {...s} d="M2 4.6C2 3.7 2.7 3 3.6 3h2.6l1.6 1.6h4.6c.9 0 1.6.7 1.6 1.6v5.2c0 .9-.7 1.6-1.6 1.6H3.6c-.9 0-1.6-.7-1.6-1.6z" />}
      {kind === 'open' && <path {...s} d="M2 11.4V4.6C2 3.7 2.7 3 3.6 3h2.6l1.6 1.6h4.2c.9 0 1.6.7 1.6 1.6V7M2 11.4 3.6 7.6c.2-.4.6-.6 1-.6h9.2c.5 0 .8.5.6 1l-1.5 3.9c-.2.4-.6.7-1 .7H3.6C2.7 13 2 12.3 2 11.4z" />}
      {kind === 'board' && <><rect {...s} x="2.5" y="2.5" width="11" height="11" rx="2" /><path {...s} d="M5 9.5c1-2 2-2 3 0s2 2 3 0" /></>}
      {kind === 'lesson' && <><path {...s} d="M3 3.5c1.8-.6 3.5-.4 5 .8 1.5-1.2 3.2-1.4 5-.8v8.6c-1.8-.6-3.5-.4-5 .8-1.5-1.2-3.2-1.4-5-.8z" /><path {...s} d="M8 4.3v8.6" /></>}
      {kind === 'newBoard' && <><rect {...s} x="2.5" y="2.5" width="9" height="11" rx="1.6" /><path {...s} d="M12.5 9v5M10 11.5h5" /></>}
      {kind === 'newFolder' && <><path {...s} d="M2 4.6C2 3.7 2.7 3 3.6 3h2.6l1.6 1.6h4.6c.9 0 1.6.7 1.6 1.6V8M8.5 13H3.6c-.9 0-1.6-.7-1.6-1.6V6.5" /><path {...s} d="M12.5 9.5v5M10 12h5" /></>}
      {kind === 'top' && <path {...s} d="M3 3h10M8 13V6M5 8.5 8 5.5l3 3" />}
    </svg>
  );
}
