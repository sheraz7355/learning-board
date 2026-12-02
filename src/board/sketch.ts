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
