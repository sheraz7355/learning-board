// Lessons: the explanation files written into lessons/ (the format in README.md, "Lesson format"). They are
// served by the local server (npm start). Opening one makes an editable board: boxes, attached arrows, the
// steps, each step's note, flowing dots, ticks and crosses. Without the server (or with no lessons) the
// list is simply empty.

import { convertToExcalidrawElements, FONT_FAMILY, ROUNDNESS } from '@excalidraw/excalidraw';
import { type El, edgePoint } from './elements';

export type LessonRow = { id: string; title?: string; error?: string; updatedAt?: number };
type Flowing = { flowKind?: string; flowColor?: string };
type Node = { id: string; label?: string; sub?: string; col?: number; row?: number; kind?: string; quiz?: boolean };
type Arrow = Flowing & { id?: string; from: string; to: string; label?: string; dashed?: boolean; bend?: number };
/** A free shape drawn at board coordinates: a picture of the thing itself, next to (or instead of) boxes. */
type Draw = Flowing & {
  id?: string; shape?: string; group?: string;
  x?: number; y?: number; w?: number; h?: number; points?: number[][];
  text?: string; label?: string; size?: number; align?: string; font?: string; color?: string;
  stroke?: string; fill?: string; width?: number; dashed?: boolean; dotted?: boolean; round?: boolean;
  rough?: number; opacity?: number; head?: string; pulse?: boolean; quiz?: boolean;
};
type Step = { say?: string; show?: string[]; flow?: string[]; cross?: string[]; ok?: string[] };
export type Lesson = { title?: string; oneLine?: string; nodes?: Node[]; arrows?: Arrow[]; draw?: Draw[]; steps?: Step[] };

export async function fetchLessons(): Promise<LessonRow[]> {
  try {
    const r = await fetch('/api/lessons', { cache: 'no-store' });
    if (!r.ok) return [];
    const rows = await r.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function fetchLesson(id: string): Promise<Lesson> {
  const r = await fetch(`/api/lessons/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Lesson ${id} not found`);
  return JSON.parse(await r.text());
}

// The lessons' look (the Sketch style): rough hand-drawn lines, the old player's soft fills, handwriting,
// and a small picture for each kind of box.
const KIND: Record<string, { type: 'rectangle' | 'ellipse' | 'diamond'; w: number; h: number; bg: string; icon: string }> = {
  server: { type: 'rectangle', w: 230, h: 110, bg: '#eef3fb', icon: '🖥️' },
  database: { type: 'ellipse', w: 240, h: 125, bg: '#edf6ef', icon: '🗄️' },
  phone: { type: 'rectangle', w: 160, h: 170, bg: '#f3effa', icon: '📱' },
  person: { type: 'ellipse', w: 180, h: 125, bg: '#fbf0e6', icon: '🙂' },
  cloud: { type: 'ellipse', w: 250, h: 125, bg: '#eef6fb', icon: '☁️' },
  note: { type: 'rectangle', w: 240, h: 130, bg: '#fff1a8', icon: '📝' },
  switch: { type: 'diamond', w: 250, h: 160, bg: '#fbf0e6', icon: '🔀' },
};
const INK = '#1f2429';
export const LESSON_STYLE = 'sketch';
export const LESSON_PAPER = '#fdfdfa';

/** Text is measured when it is made: the handwriting font must be loaded first, or words are cut off. */
export async function fontsReady() {
  try {
    await Promise.all([document.fonts.load('20px Excalifont'), document.fonts.load('20px Nunito')]);
  } catch { /* measured with what is there */ }
}

/** A lesson as board elements plus the note for each step ([0] = the one-line answer). */
export function lessonToBoard(lesson: Lesson): { elements: El[]; notes: string[] } {
  const nodes = (lesson.nodes ?? []).slice(0, 12);
  const arrows = (lesson.arrows ?? []).slice(0, 16);
  const steps = (lesson.steps ?? []).slice(0, 10);
  const drawings = (Array.isArray(lesson.draw) ? lesson.draw : []).slice(0, 200).filter((d) => d && typeof d === 'object');
  const nodeIds = new Set(nodes.map((n) => n.id));

  // Steps are cumulative: an element appears in the first step that shows it; never shown = step 1.
  const firstShown = new Map<string, number>();
  steps.forEach((s, i) => (s.show ?? []).forEach((id) => { if (!firstShown.has(id)) firstShown.set(id, i + 1); }));
  const stepFor = (id: string) => (steps.length ? firstShown.get(id) ?? 1 : 0);

  const flowAt = new Map<string, number[]>();
  const marks = new Map<string, Record<number, 'ok' | 'cross'>>();
  steps.forEach((s, i) => {
    for (const id of s.flow ?? []) flowAt.set(id, [...(flowAt.get(id) ?? []), i + 1]);
    for (const id of s.cross ?? []) marks.set(id, { ...(marks.get(id) ?? {}), [i + 1]: 'cross' });
    for (const id of s.ok ?? []) marks.set(id, { ...(marks.get(id) ?? {}), [i + 1]: 'ok' });
  });

  const used = new Set<string>();
  const skeleton: unknown[] = [];
  const boxes = new Map<string, El>(); // where each box sits, to start and end arrows on their outlines
  if (lesson.title) {
    skeleton.push({
      type: 'text', x: 60, y: 0, text: lesson.title, fontSize: 38, fontFamily: FONT_FAMILY.Excalifont, strokeColor: INK,
    });
  }
  // Free shapes go first, so boxes and arrows sit on top of them. A shape appears in the first step that
  // shows its id, or else its group's name.
  const anchored: { id: string; x: number; align: string }[] = []; // texts placed by their centre or right edge
  drawings.forEach((d, i) => {
    const type = SHAPES[d.shape ?? 'box'];
    if (!type) return;
    const id = d.id ?? `draw${i + 1}`;
    const s = steps.length ? firstShown.get(id) ?? (d.group ? firstShown.get(d.group) : undefined) ?? 1 : 0;
    const font = d.font === 'plain' ? FONT_FAMILY.Nunito : FONT_FAMILY.Excalifont;
    const size = clamp(num(d.size, 20), 8, 96);
    const base = {
      id, strokeColor: colour(d.stroke, INK), backgroundColor: colour(d.fill, 'transparent'), fillStyle: 'solid',
      strokeWidth: clamp(num(d.width, 2), 0.5, 16), roughness: clamp(num(d.rough, 1), 0, 2),
      strokeStyle: d.dotted ? 'dotted' : d.dashed ? 'dashed' : 'solid', opacity: clamp(num(d.opacity, 100), 0, 100),
      groupIds: d.group ? [`g-${d.group}`] : [],
      customData: learning(s, flowAt.get(id), marks.get(id), { ...flowLook(d), quiet: !d.pulse || undefined, cover: d.quiz || undefined }),
    };
    const x = num(d.x, 0), y = num(d.y, 0);
    if (type === 'text') {
      const align = d.align === 'center' || d.align === 'right' ? d.align : 'left';
      if (align !== 'left') anchored.push({ id, x, align });
      skeleton.push({ ...base, type, x, y, text: d.text ?? d.label ?? '', fontSize: size, fontFamily: font, textAlign: align, strokeColor: colour(d.color ?? d.stroke, INK) });
    } else if (type === 'line' || type === 'arrow') {
      const pts = (d.points ?? []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (pts.length < 2) return;
      const [x0, y0] = pts[0];
      const head = d.head ?? (type === 'arrow' ? 'end' : 'none');
      skeleton.push({
        ...base, type, x: x0, y: y0, points: pts.map(([px, py]) => [px - x0, py - y0]),
        roundness: d.round ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
        startArrowhead: head === 'start' || head === 'both' ? 'arrow' : null,
        endArrowhead: head === 'end' || head === 'both' ? 'arrow' : null,
        label: d.label ? { text: d.label, fontSize: size, fontFamily: font, strokeColor: colour(d.color, '#5a636c') } : undefined,
      });
    } else {
      skeleton.push({
        ...base, type, x, y, width: Math.max(1, num(d.w, 100)), height: Math.max(1, num(d.h, 60)),
        roundness: d.round && type === 'rectangle' ? { type: ROUNDNESS.ADAPTIVE_RADIUS } : null,
        label: d.label ? { text: d.label, fontSize: size, fontFamily: font, strokeColor: colour(d.color, INK) } : undefined,
      });
    }
  });
  for (const n of nodes) {
    const k = KIND[n.kind ?? 'server'] ?? KIND.server;
    let col = Math.max(0, Math.min(4, Math.round(n.col ?? 0)));
    let row = Math.max(0, Math.min(3, Math.round(n.row ?? 0)));
    while (used.has(`${col},${row}`) && col < 5) col++;
    used.add(`${col},${row}`);
    const cx = 160 + col * 350, cy = 170 + row * 240;
    const text = `${k.icon} ${n.label ?? n.id}${n.sub ? `\n${n.sub}` : ''}`;
    boxes.set(n.id, { type: k.type, x: cx - k.w / 2, y: cy - k.h / 2, width: k.w, height: k.h, angle: 0 } as unknown as El);
    skeleton.push({
      type: k.type, id: n.id, x: cx - k.w / 2, y: cy - k.h / 2, width: k.w, height: k.h,
      backgroundColor: k.bg, fillStyle: 'solid', strokeColor: INK, strokeWidth: 2, roughness: 1,
      roundness: k.type === 'rectangle' ? { type: ROUNDNESS.ADAPTIVE_RADIUS } : null,
      label: { text, fontSize: 19, fontFamily: FONT_FAMILY.Excalifont, strokeColor: INK },
      customData: learning(stepFor(n.id), undefined, marks.get(n.id), { cover: n.quiz || undefined }),
    });
  }
  arrows.forEach((a, i) => {
    if (!nodeIds.has(a.from) || !nodeIds.has(a.to) || a.from === a.to) return;
    const id = a.id ?? `arrow${i + 1}`;
    const s = Math.max(stepFor(id), stepFor(a.from), stepFor(a.to));
    const from = boxes.get(a.from)!, to = boxes.get(a.to)!;
    const centre = (b: El) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    // Two arrows between the same two boxes (there and back) curve apart, each to its own right, so
    // neither the lines nor their labels sit on top of each other. A lesson's own `bend` wins.
    const twoWay = arrows.some((o) => o !== a && ((o.from === a.to && o.to === a.from) || (o.from === a.from && o.to === a.to)));
    const bend = typeof a.bend === 'number' ? Math.max(-220, Math.min(220, a.bend)) : twoWay ? 55 : 0;
    const c1 = centre(from), c2 = centre(to);
    const len = Math.hypot(c2.x - c1.x, c2.y - c1.y) || 1;
    const nx = -(c2.y - c1.y) / len, ny = (c2.x - c1.x) / len; // the right-hand side of the direction of travel
    const mid = { x: (c1.x + c2.x) / 2 + nx * bend, y: (c1.y + c2.y) / 2 + ny * bend };
    const p = edgePoint(from, bend ? mid : c2, 8), q = edgePoint(to, bend ? mid : c1, 8);
    const points = bend ? [[0, 0], [mid.x - p.x, mid.y - p.y], [q.x - p.x, q.y - p.y]] : [[0, 0], [q.x - p.x, q.y - p.y]];
    skeleton.push({
      type: 'arrow', id, x: p.x, y: p.y, points, roundness: bend ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
      strokeColor: INK, strokeWidth: 2, roughness: 1,
      strokeStyle: a.dashed ? 'dashed' : 'solid', endArrowhead: 'arrow',
      start: { id: a.from }, end: { id: a.to },
      label: a.label ? { text: a.label, fontSize: 17, fontFamily: FONT_FAMILY.Excalifont, strokeColor: '#5a636c' } : undefined,
      customData: learning(s, flowAt.get(id), undefined, flowLook(a)),
    });
  });
  let elements = convertToExcalidrawElements(skeleton as never, { regenerateIds: false }) as El[];
  // A text's width is known only once it is measured: now move centred and right-aligned ones into place.
  if (anchored.length) {
    const at = new Map(anchored.map((a) => [a.id, a]));
    elements = elements.map((e) => {
      const a = at.get(e.id);
      return a ? ({ ...e, x: a.x - (a.align === 'center' ? e.width / 2 : e.width) } as El) : e;
    });
  }
  const notes = [lesson.oneLine ?? '', ...steps.map((s) => s.say ?? '')];
  return { elements, notes };
}

const SHAPES: Record<string, 'rectangle' | 'ellipse' | 'diamond' | 'line' | 'arrow' | 'text'> = {
  box: 'rectangle', ellipse: 'ellipse', diamond: 'diamond', line: 'line', arrow: 'arrow', text: 'text',
};
const FLOW_KINDS = new Set(['dot', 'stream', 'comet', 'ants', 'wave']);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const colour = (v: unknown, d: string) => (typeof v === 'string' && /^(#[0-9a-f]{3,8}|transparent)$/i.test(v.trim()) ? v.trim() : d);
/** How dots flow along an arrow or line (the board's own Flow kinds and colours). */
const flowLook = (f: Flowing) => ({
  flowStyle: f.flowKind && FLOW_KINDS.has(f.flowKind) ? f.flowKind : undefined,
  flowColor: f.flowColor ? colour(f.flowColor, '') || undefined : undefined,
});

function learning(step: number, flowAt?: number[], marks?: Record<number, 'ok' | 'cross'>, extra?: Record<string, unknown>) {
  const d: Record<string, unknown> = {};
  if (step) d.step = step;
  if (flowAt?.length) d.flowAt = flowAt;
  if (marks) d.markAt = marks;
  for (const [k, v] of Object.entries(extra ?? {})) if (v !== undefined) d[k] = v;
  return Object.keys(d).length ? d : undefined;
}
