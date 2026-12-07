// "Send to canvas": a lesson block becomes an image on the lesson's own drawing board (made on first use, named
// "<lesson> · sketch"), placed under whatever is already there, so you can annotate it with the pen.

import { convertToExcalidrawElements } from '@excalidraw/excalidraw';
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import { blockToImage } from '../engine/view/exportSvg';
import type { Block } from '../engine/types';
import type { El } from './elements';
import { blankBoard, getBoard, saveBoard, type Board } from './storage';
import { LESSON_PAPER } from './lessons';

export async function sendToSketch(lesson: Board, block: Block): Promise<{ sketch: Board; lesson: Board; created: boolean } | null> {
  const img = await blockToImage(block);
  if (!img) return null;
  let sketch = lesson.sketch ? await getBoard(lesson.sketch) : null;
  const created = !sketch;
  if (!sketch) sketch = { ...blankBoard(`${lesson.name} · sketch`), canvasFor: lesson.id, appState: { viewBackgroundColor: LESSON_PAPER } };

  let maxY = -Infinity, minX = Infinity;
  for (const e of sketch.elements) {
    if (e.isDeleted) continue;
    maxY = Math.max(maxY, e.y + Math.abs(e.height));
    minX = Math.min(minX, e.x);
  }
  const x = Number.isFinite(minX) ? minX : 0;
  const y = Number.isFinite(maxY) ? maxY + 60 : 0;
  const fileId = `lbx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const [el] = convertToExcalidrawElements([{ type: 'image', x, y, width: img.width, height: img.height, fileId: fileId as never, status: 'saved' }] as never, { regenerateIds: true }) as El[];
  const file: BinaryFileData = { id: fileId as never, mimeType: 'image/svg+xml', dataURL: img.dataURL as never, created: Date.now() };
  sketch = { ...sketch, elements: [...sketch.elements, el], files: { ...sketch.files, [fileId]: file }, updatedAt: Date.now() };
  await saveBoard(sketch);
  const nextLesson = lesson.sketch === sketch.id ? lesson : { ...lesson, sketch: sketch.id, updatedAt: Date.now() };
  if (nextLesson !== lesson) await saveBoard(nextLesson);
  return { sketch, lesson: nextLesson, created };
}

const wrapText = (s: string, n = 64) => s.split(/\s+/).reduce<string[]>((lines, w) => {
  const last = lines[lines.length - 1];
  if (last !== undefined && (last + ' ' + w).length <= n) lines[lines.length - 1] = last + ' ' + w; else lines.push(w);
  return lines;
}, []).join('\n');

/**
 * "Edit on canvas": the whole lesson laid out on its drawing board (title, thesis, then every block in order:
 * a picture for each visual, the title and takeaway as text for interactive ones), so every drawing tool works on it.
 * Made once; afterwards the existing board is reused so your drawings are never overwritten.
 */
export async function lessonToCanvas(lesson: Board): Promise<{ sketch: Board; lesson: Board; created: boolean } | null> {
  const doc = lesson.doc;
  if (!doc) return null;
  const existing = lesson.sketch ? await getBoard(lesson.sketch) : null;
  if (existing && existing.elements.some((e) => !e.isDeleted)) return { sketch: existing, lesson, created: false };

  const skeleton: unknown[] = [];
  const files: Record<string, BinaryFileData> = {};
  let y = 0;
  skeleton.push({ type: 'text', x: 0, y, text: wrapText(doc.title, 40), fontSize: 36 });
  y += 56 * Math.ceil(doc.title.length / 40);
  if (doc.thesis) { const t = wrapText(doc.thesis, 70); skeleton.push({ type: 'text', x: 0, y, text: t, fontSize: 20 }); y += 30 * t.split('\n').length + 40; }
  for (const block of doc.blocks) {
    if (block.broken) continue;
    const img = await blockToImage(block).catch(() => null);
    if (img) {
      const fileId = `lbx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      files[fileId] = { id: fileId as never, mimeType: 'image/svg+xml', dataURL: img.dataURL as never, created: Date.now() };
      skeleton.push({ type: 'image', x: 0, y, width: img.width, height: img.height, fileId, status: 'saved' });
      y += img.height + 60;
    } else {
      const t = [block.title, block.takeaway].filter(Boolean).map((s) => wrapText(s!, 64)).join('\n\n');
      if (!t) continue;
      skeleton.push({ type: 'text', x: 0, y, text: t, fontSize: 20 });
      y += 30 * t.split('\n').length + 60;
    }
  }
  const elements = convertToExcalidrawElements(skeleton as never, { regenerateIds: true }) as El[];
  const base = existing ?? { ...blankBoard(`${lesson.name} · canvas`), canvasFor: lesson.id, appState: { viewBackgroundColor: LESSON_PAPER } };
  const sketch: Board = { ...base, elements, files: { ...base.files, ...files }, updatedAt: Date.now() };
  await saveBoard(sketch);
  const nextLesson = lesson.sketch === sketch.id ? lesson : { ...lesson, sketch: sketch.id, updatedAt: Date.now() };
  if (nextLesson !== lesson) await saveBoard(nextLesson);
  return { sketch, lesson: nextLesson, created: !existing };
}
