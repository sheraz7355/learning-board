// Drawing on the lesson itself: a pen / highlighter / eraser layer over the lesson column. Strokes are stored in
// column coordinates on the lesson (doc.ink), so they scroll with the blocks and are saved with the board.
// Off: the layer shows the ink but lets every click through. On: it takes the pointer (mouse, pen or touch).

import { useCallback, useEffect, useRef, useState } from 'react';
import type { InkStroke, InkColor } from '../types';

const COLORS: { id: InkColor; label: string; light: string; dark: string }[] = [
  { id: 'ink', label: 'Ink', light: '#1b1b1f', dark: '#ececf1' },
  { id: 'red', label: 'Red', light: '#d6336c', dark: '#ff6b9a' },
  { id: 'blue', label: 'Blue', light: '#1c7ed6', dark: '#5fb2ff' },
  { id: 'green', label: 'Green', light: '#2b8a3e', dark: '#5fd17a' },
  { id: 'yellow', label: 'Yellow', light: '#f5c518', dark: '#f5c518' },
];
const colorOf = (c: InkColor, dark: boolean) => { const x = COLORS.find((k) => k.id === c) ?? COLORS[0]; return dark ? x.dark : x.light; };

type Tool = 'pen' | 'highlighter' | 'eraser';

/** A smooth SVG path through the points (midpoint quadratic curves). */
function pathOf(p: number[]): string {
  if (p.length < 4) return p.length === 2 ? `M${p[0]} ${p[1]}l0.01 0` : '';
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2;
    d += `Q${p[i]} ${p[i + 1]} ${mx} ${my}`;
  }
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
}

const near = (s: InkStroke, x: number, y: number, r: number) => {
  for (let i = 0; i < s.pts.length; i += 2) if (Math.hypot(s.pts[i] - x, s.pts[i + 1] - y) <= r + s.w / 2) return true;
  return false;
};

export function InkLayer({ strokes, dark, active, tool, color, onChange }: {
  strokes: InkStroke[]; dark: boolean; active: boolean; tool: Tool; color: InkColor;
  onChange: (next: InkStroke[]) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<InkStroke | null>(null);
  const work = useRef<{ strokes: InkStroke[]; erased: boolean } | null>(null);

  const at = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10] as const;
  };

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!active || e.button > 0) return;
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    if (tool === 'eraser') {
      work.current = { strokes, erased: false };
      erase(x, y);
      return;
    }
    const hl = tool === 'highlighter';
    setLive({ tool: hl ? 'highlighter' : 'pen', color: hl && color === 'ink' ? 'yellow' : color, w: hl ? 16 : 2.5, pts: [x, y] });
  };
  const erase = (x: number, y: number) => {
    const w = work.current!;
    const keep = w.strokes.filter((s) => !near(s, x, y, 8));
    if (keep.length !== w.strokes.length) { w.strokes = keep; w.erased = true; onChange(keep); }
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!active) return;
    if (tool === 'eraser') { if (work.current) erase(...at(e)); return; }
    if (!live) return;
    const [x, y] = at(e);
    const n = live.pts.length;
    if (Math.hypot(x - live.pts[n - 2], y - live.pts[n - 1]) < 1.5) return;
    setLive({ ...live, pts: [...live.pts, x, y] });
  };
  const up = () => {
    if (work.current) { work.current = null; return; }
    if (live) { onChange([...strokes, live]); setLive(null); }
  };

  const draw = (s: InkStroke, i: number) => (
    <path key={i} d={pathOf(s.pts)} fill="none" stroke={colorOf(s.color, dark)} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round"
      opacity={s.tool === 'highlighter' ? (dark ? 0.4 : 0.35) : 1} style={s.tool === 'highlighter' && !dark ? { mixBlendMode: 'multiply' } : undefined} />
  );

  return (
    <svg
      ref={svg}
      className={`lbx-ink${active ? ' on' : ''} tool-${tool}`}
      aria-hidden={!active}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {strokes.map(draw)}
      {live && draw(live, -1)}
    </svg>
  );
}

/** The floating tool strip shown while drawing. */
export function InkTools({ tool, color, canUndo, canClear, onTool, onColor, onUndo, onClear, onDone }: {
  tool: Tool; color: InkColor; canUndo: boolean; canClear: boolean;
  onTool: (t: Tool) => void; onColor: (c: InkColor) => void; onUndo: () => void; onClear: () => void; onDone: () => void;
}) {
  return (
    <div className="lbx-inkbar" role="toolbar" aria-label="Drawing tools">
      <button type="button" aria-pressed={tool === 'pen'} onClick={() => onTool('pen')} title="Pen (P)">✎ Pen</button>
      <button type="button" aria-pressed={tool === 'highlighter'} onClick={() => onTool('highlighter')} title="Highlighter (H)">▮ Highlight</button>
      <button type="button" aria-pressed={tool === 'eraser'} onClick={() => onTool('eraser')} title="Eraser (E)">⌫ Eraser</button>
      <span className="lbx-inkbar-sep" />
      {COLORS.map((c) => (
        <button key={c.id} type="button" className="lbx-swatch" aria-pressed={color === c.id} aria-label={c.label} title={c.label}
          style={{ ['--sw' as string]: c.light }} onClick={() => { onColor(c.id); if (tool === 'eraser') onTool('pen'); }} />
      ))}
      <span className="lbx-inkbar-sep" />
      <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo (⌘Z)">↶ Undo</button>
      <button type="button" onClick={onClear} disabled={!canClear} title="Remove all drawing on this lesson">Clear</button>
      <button type="button" className="done" onClick={onDone} title="Stop drawing (Esc)">Done</button>
    </div>
  );
}

/** Draw-mode state for one lesson: tool, colour, undo history, keyboard shortcuts. */
export function useInk(strokes: InkStroke[], save: (next: InkStroke[]) => void) {
  const [active, setActive] = useState(false);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState<InkColor>('ink');
  const history = useRef<InkStroke[][]>([]);
  const current = useRef(strokes);
  current.current = strokes;

  const change = useCallback((next: InkStroke[]) => {
    history.current.push(current.current);
    if (history.current.length > 100) history.current.shift();
    save(next);
  }, [save]);
  const undo = useCallback(() => { const prev = history.current.pop(); if (prev) save(prev); }, [save]);
  const clear = useCallback(() => { if (current.current.length) change([]); }, [change]);

  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') setActive(false);
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'p') setTool('pen'); else if (k === 'h') setTool('highlighter'); else if (k === 'e') setTool('eraser');
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active, undo]);

  return { active, setActive, tool, setTool, color, setColor, change, undo, clear, canUndo: history.current.length > 0 };
}
