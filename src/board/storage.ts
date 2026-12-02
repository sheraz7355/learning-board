// Boards are kept in the browser's own database (IndexedDB) on this computer: fast, offline, private.
// A list of names is kept separately so the board list opens instantly however big the boards are.
// To share a board, download it as a file (it opens in Learning Board and in excalidraw.com too).

import { loadFromBlob, serializeAsJSON } from '@excalidraw/excalidraw';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import type { El } from './elements';
import type { LessonDoc } from '../engine/types';
import { makeZip, readZip } from './zip';

export type BoardMeta = { id: string; name: string; createdAt: number; updatedAt: number; lessonId?: string; kind?: 'doc' };
export type Board = BoardMeta & {
  elements: readonly El[];
  appState: { viewBackgroundColor?: string; gridModeEnabled?: boolean };
  files: BinaryFiles;
  /** The note for each step: [0] = the introduction, [n] = step n. */
  notes: string[];
  /** The art style chosen for this board (learn/styles.ts). */
  style?: string;
  /** A lesson board (engine/): rendered as an editorial column of blocks instead of the drawing canvas. */
  doc?: LessonDoc;
  /** The text it was imported from, for "Edit source". */
  docSource?: string;
  /** For a drawing board made by "Send to canvas": the lesson board it belongs to. */
  canvasFor?: string;
  /** For a lesson board: the drawing board its blocks are sent to. */
  sketch?: string;
};

const DB = 'learning-board';
let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('boards')) d.createObjectStore('boards', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function req<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function listBoards(): Promise<BoardMeta[]> {
  const d = await db();
  const all = await req(d.transaction('meta').objectStore('meta').getAll()) as BoardMeta[];
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getBoard(id: string): Promise<Board | null> {
  const d = await db();
  return ((await req(d.transaction('boards').objectStore('boards').get(id))) as Board) ?? null;
}

export async function saveBoard(board: Board): Promise<void> {
  const d = await db();
  const tx = d.transaction(['meta', 'boards'], 'readwrite');
  const meta: BoardMeta = { id: board.id, name: board.name, createdAt: board.createdAt, updatedAt: board.updatedAt, lessonId: board.lessonId, kind: board.doc ? 'doc' : undefined };
  tx.objectStore('meta').put(meta);
  tx.objectStore('boards').put(board);
  await done(tx);
}

export async function deleteBoard(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['meta', 'boards'], 'readwrite');
  tx.objectStore('meta').delete(id);
  tx.objectStore('boards').delete(id);
  await done(tx);
}

export const newBoardId = () => `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function blankBoard(name = 'Untitled board'): Board {
  const now = Date.now();
  return { id: newBoardId(), name, createdAt: now, updatedAt: now, elements: [], appState: { viewBackgroundColor: '#ffffff' }, files: {}, notes: [] };
}

/** A board as a .excalidraw file, with the learning notes alongside (other apps simply ignore them). */
export function boardToFile(board: Board): Blob {
  const base = JSON.parse(serializeAsJSON(board.elements as never, board.appState as Partial<AppState> as never, board.files, 'local'));
  base.learningBoard = { name: board.name, notes: board.notes, style: board.style, lessonId: board.lessonId, doc: board.doc, docSource: board.docSource, canvasFor: board.canvasFor };
  return new Blob([JSON.stringify(base, null, 2)], { type: 'application/json' });
}

export async function boardFromFile(file: File): Promise<Board> {
  const text = await file.text();
  let extra: { name?: string; notes?: string[]; style?: string; lessonId?: string; doc?: LessonDoc; docSource?: string; canvasFor?: string } = {};
  try { extra = JSON.parse(text)?.learningBoard ?? {}; } catch { /* not ours: fine */ }
  const scene = await loadFromBlob(new Blob([text], { type: 'application/json' }), null, null);
  const b = blankBoard(extra.name || file.name.replace(/\.(excalidraw|json)$/i, '') || 'Imported board');
  return {
    ...b,
    elements: scene.elements as readonly El[],
    appState: { viewBackgroundColor: scene.appState.viewBackgroundColor, gridModeEnabled: scene.appState.gridModeEnabled },
    files: scene.files ?? {},
    notes: Array.isArray(extra.notes) ? extra.notes.map(String) : [],
    style: typeof extra.style === 'string' ? extra.style : undefined,
    lessonId: typeof extra.lessonId === 'string' ? extra.lessonId : undefined,
    doc: extra.doc && typeof extra.doc === 'object' && Array.isArray(extra.doc.blocks) ? extra.doc : undefined,
    docSource: typeof extra.docSource === 'string' ? extra.docSource : undefined,
    canvasFor: typeof extra.canvasFor === 'string' ? extra.canvasFor : undefined,
  };
}

/** A file name that works on Windows, Mac and Linux. */
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 120) || 'board';

/** Many boards in one .zip: one .excalidraw file each, numbered so they keep their order, inside their folders. */
export async function boardsToZip(boards: Board[], paths: string[][] = []): Promise<Blob> {
  const used = new Set<string>();
  const pad = String(boards.length).length;
  const entries = await Promise.all(boards.map(async (b, i) => {
    const dir = (paths[i] ?? []).map(safeName).map((p) => `${p}/`).join('');
    const num = String(i + 1).padStart(pad, '0');
    let name = `${dir}${num} ${safeName(b.name)}.excalidraw`;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${dir}${num} ${safeName(b.name)} (${n}).excalidraw`;
    used.add(name.toLowerCase());
    return { name, data: new Uint8Array(await boardToFile(b).arrayBuffer()) };
  }));
  entries.push({
    name: 'How to open.txt',
    data: new TextEncoder().encode(
      'These are Learning Board boards.\r\n\r\n'
      + 'To open them all: in Learning Board, open Boards (Shift+Tab, or the button at the top right) -> ⋯ -> Open file... and pick this .zip file.\r\n'
      + 'Boards come back in the same folders. Each .excalidraw file also opens on its own, in Learning Board or on excalidraw.com.\r\n',
    ),
  });
  return makeZip(entries);
}

/** Every board inside a .zip (files that are not boards are skipped), with the folders it was in. */
export async function boardsFromZip(file: Blob): Promise<{ board: Board; path: string[] }[]> {
  const entries = (await readZip(file))
    .filter((e) => /\.(excalidraw|json)$/i.test(e.name) && !/(^|\/)(__MACOSX\/|\._)/.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const out: { board: Board; path: string[] }[] = [];
  for (const e of entries) {
    const parts = e.name.split('/').filter(Boolean);
    const base = parts.pop()!.replace(/^\d+ /, '');
    try { out.push({ board: await boardFromFile(new File([e.data as BlobPart], base)), path: parts }); } catch { /* not a board: skip */ }
  }
  return out;
}

export const isZip = async (f: Blob) => {
  const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  return head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4;
};

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const LAST = 'lb:lastBoard';
export const rememberLast = (id: string) => { try { localStorage.setItem(LAST, id); } catch { /* private mode */ } };
export const lastBoardId = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
