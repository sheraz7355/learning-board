// Static learning blocks drawn as SVG (so they export to the canvas as images): columns (pros/cons,
// before/after), analogy bridge, four-box, stat tiles, text (definition / quote / callout) and anatomy
// (formula dissector / anatomy callouts).

import type { AnatomyData, ContrastData, MappingData, QuadData, StatsData, TextData } from '../shapes';
import { catColor, onFill, textWidth, wrap } from '../theme';
import type { Palette, PrimProps } from '../types';
import { MarkerDefs, Svg, T, useMarkers } from './svg';

const LH = 1.38;

/** Multi-line text from pre-wrapped lines; y = first baseline. */
function Lines({ pal, x, y, lines, size = 13, muted, bold, anchor = 'start', mono, italic }: {
  pal: Palette; x: number; y: number; lines: string[]; size?: number; muted?: boolean; bold?: boolean; anchor?: 'start' | 'middle' | 'end'; mono?: boolean; italic?: boolean;
}) {
  return (
    <T pal={pal} x={x} y={y} size={size} muted={muted} bold={bold} textAnchor={anchor} mono={mono} fontStyle={italic ? 'italic' : undefined}>
      {lines.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : size * LH}>{l}</tspan>)}
    </T>
  );
}
const linesH = (n: number, size: number) => (n ? (n - 1) * size * LH + size : 0);

// ── Columns: pros / cons, before / after ──────────────────────────────────────
export function Columns({ data, params, pal, width }: PrimProps<ContrastData>) {
  const before = params.variant === 'before-after';
  const gap = before ? 56 : 32;
  const colW = (width - gap) / 2;
  const size = 13;
  const cols = [data.left, data.right];
  const rule = before ? [pal.axis, pal.accent] : [pal.good, pal.bad];
  const lay = cols.map((c) => {
    let y = 46;
    const pts = c.points.map((p) => {
      const lines = wrap(p, colW - 26, size, 4);
      const it = { lines, y: y + size };
      y += linesH(lines.length, size) + 12;
      return it;
    });
    return { pts, h: y };
  });
  const H = Math.max(...lay.map((l) => l.h)) + 2;
  return (
    <Svg width={width} height={H} pal={pal} label={`${data.left.label} versus ${data.right.label}`}>
      {cols.map((c, ci) => {
        const x0 = ci * (colW + gap);
        return (
          <g key={ci}>
            <T pal={pal} x={x0} y={20} size={15} bold>{wrap(c.label, colW, 15, 1)[0]}</T>
            <rect x={x0} y={30} width={colW} height={2} rx={1} fill={rule[ci]} />
            {lay[ci].pts.map((p, i) => (
              <g key={i}>
                <title>{c.points[i]}</title>
                {before ? (
                  <circle cx={x0 + 5} cy={p.y - 4} r={3.5} fill={ci ? pal.accent : pal.muted} />
                ) : (
                  <g>
                    <circle cx={x0 + 7} cy={p.y - 4.5} r={7} fill={rule[ci]} />
                    <T pal={pal} x={x0 + 7} y={p.y - 0.5} size={12} bold textAnchor="middle" fill={onFill(rule[ci])}>{ci ? '−' : '+'}</T>
                  </g>
                )}
                <Lines pal={pal} x={x0 + (before ? 16 : 22)} y={p.y} lines={p.lines} size={size} muted={before && ci === 0} />
              </g>
            ))}
          </g>
        );
      })}
      {before && (
        <g aria-hidden="true">
          <path d={`M${colW + gap / 2 - 5},${H / 2 - 9} L${colW + gap / 2 + 5},${H / 2} L${colW + gap / 2 - 5},${H / 2 + 9}`} fill="none" stroke={pal.ink2} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </g>
      )}
    </Svg>
  );
}

// ── Analogy bridge: familiar ↔ new ────────────────────────────────────────────
export function Bridge({ data, pal, width }: PrimProps<MappingData>) {
  const connW = 92;
  const boxW = (width - connW) / 2;
  const size = 13;
  let y = 40;
  const rows = data.pairs.map((p) => {
    const a = wrap(p.a, boxW - 24, size, 4), b = wrap(p.b, boxW - 24, size, 4);
    const h = Math.max(a.length, b.length) * size * LH + 18;
    const note = p.note ? wrap(p.note, width - 24, 12, 2) : [];
    const r = { a, b, y, h, note };
    y += h + (note.length ? linesH(note.length, 12) + 10 : 0) + 12;
    return r;
  });
  const H = y - 4;
  return (
    <Svg width={width} height={H} pal={pal} label={`${data.left} compared with ${data.right}`}>
      <T pal={pal} x={0} y={18} size={12} muted bold letterSpacing={0.6}>{data.left.toUpperCase()}</T>
      <T pal={pal} x={boxW + connW} y={18} size={12} muted bold letterSpacing={0.6}>{data.right.toUpperCase()}</T>
      <line x1={0} x2={width} y1={28} y2={28} stroke={pal.grid} />
      {rows.map((r, i) => {
        const cy = r.y + r.h / 2;
        const p = data.pairs[i];
        return (
          <g key={i}>
            <title>{`${p.a} ≈ ${p.b}`}</title>
            <rect x={0} y={r.y} width={boxW} height={r.h} rx={6} fill={pal.mutedFill} />
            <Lines pal={pal} x={12} y={r.y + (r.h - linesH(r.a.length, size)) / 2 + size - 1} lines={r.a} size={size} />
            <rect x={boxW + connW + 0.75} y={r.y + 0.75} width={boxW - 1.5} height={r.h - 1.5} rx={6} fill={pal.surface} stroke={pal.ink} strokeWidth={1.25} />
            <Lines pal={pal} x={boxW + connW + 12} y={r.y + (r.h - linesH(r.b.length, size)) / 2 + size - 1} lines={r.b} size={size} />
            <line x1={boxW + 6} x2={boxW + connW - 6} y1={cy} y2={cy} stroke={pal.axis} strokeWidth={1.5} />
            <circle cx={boxW + 6} cy={cy} r={3} fill={pal.axis} />
            <circle cx={boxW + connW - 6} cy={cy} r={3} fill={pal.ink} />
            <rect x={boxW + connW / 2 - 13} y={cy - 9} width={26} height={18} rx={9} fill={pal.surface} />
            <T pal={pal} x={boxW + connW / 2} y={cy + 4.5} size={13} muted textAnchor="middle">≈</T>
            {r.note.length > 0 && <Lines pal={pal} x={12} y={r.y + r.h + 8 + 12} lines={r.note} size={12} muted italic />}
          </g>
        );
      })}
    </Svg>
  );
}

// ── Four-box: a 2×2 of labelled text boxes, with optional axis names ─────────
export function FourBox({ data, pal, width }: PrimProps<QuadData>) {
  const ids = useMarkers();
  const left = data.y ? 26 : 0, bottom = data.x ? 28 : 0;
  const gap = 8;
  const bw = (width - left - gap) / 2;
  const size = 12.5;
  const boxes = data.quads.map((q) => {
    const title = wrap(q.label, bw - 28, 14, 2);
    const pts = q.points.map((p) => wrap(p, bw - 40, size, 3));
    const h = 16 + linesH(title.length, 14) + 10 + pts.reduce((s, l) => s + linesH(l.length, size) + 8, 0) + 8;
    return { title, pts, h };
  });
  const rowH = [Math.max(boxes[0].h, boxes[1].h, 70), Math.max(boxes[2].h, boxes[3].h, 70)];
  const H = rowH[0] + rowH[1] + gap + bottom;
  return (
    <Svg width={width} height={H} pal={pal} label={`Four boxes: ${data.quads.map((q) => q.label).join(', ')}`}>
      <MarkerDefs pal={pal} ids={ids} />
      {boxes.map((b, i) => {
        const x = left + (i % 2) * (bw + gap), y = i < 2 ? 0 : rowH[0] + gap;
        let py = y + 16 + linesH(b.title.length, 14) + 10;
        return (
          <g key={i}>
            <rect x={x} y={y} width={bw} height={rowH[i < 2 ? 0 : 1]} rx={8} fill={pal.mutedFill} />
            <Lines pal={pal} x={x + 14} y={y + 16 + 10} lines={b.title} size={14} bold />
            {b.pts.map((l, j) => {
              const yy = py + size;
              py += linesH(l.length, size) + 8;
              return (
                <g key={j}>
                  <circle cx={x + 18} cy={yy - 4} r={2.5} fill={pal.ink2} />
                  <Lines pal={pal} x={x + 28} y={yy} lines={l} size={size} />
                </g>
              );
            })}
          </g>
        );
      })}
      {data.y && (
        <g>
          <line x1={9} x2={9} y1={H - bottom - 4} y2={6} stroke={pal.axis} strokeWidth={1.5} markerEnd={`url(#${ids.arrowMuted})`} />
          <T pal={pal} x={0} y={0} size={11} muted textAnchor="middle" transform={`translate(${21},${(H - bottom) / 2}) rotate(-90)`}>{data.y}</T>
        </g>
      )}
      {data.x && (
        <g>
          <line x1={left} x2={width - 4} y1={H - 18} y2={H - 18} stroke={pal.axis} strokeWidth={1.5} markerEnd={`url(#${ids.arrowMuted})`} />
          <T pal={pal} x={left + (width - left) / 2} y={H - 3} size={11} muted textAnchor="middle">{data.x}</T>
        </g>
      )}
    </Svg>
  );
}

// ── Stat tiles (dataviz contract: label · value · context; one hero at most) ──
export function Stats({ data, pal, width }: PrimProps<StatsData>) {
  const n = data.items.length;
  const hero = n === 1;
  const cols = n <= 4 ? n : 3;
  const colW = width / cols;
  const base = hero ? 48 : 30;
  const tiles = data.items.map((it) => {
    const size = Math.min(base, Math.max(16, ((colW - 24) / Math.max(1, textWidth(it.value, 1))) | 0));
    const ctx = it.context ? wrap(it.context, colW - 24, 12, 2) : [];
    const label = wrap(it.label, colW - 24, 12.5, 2);
    return { size, ctx, label, h: 6 + linesH(label.length, 12.5) + 10 + size + 8 + (ctx.length ? linesH(ctx.length, 12) + 6 : 0) + 6 };
  });
  const rows = Math.ceil(n / cols);
  const rowH = Array.from({ length: rows }, (_, r) => Math.max(...tiles.slice(r * cols, r * cols + cols).map((t) => t.h)));
  const H = rowH.reduce((a, b) => a + b, 0) + (rows - 1) * 16;
  return (
    <Svg width={width} height={H} pal={pal} label={data.items.map((i) => `${i.label}: ${i.value}`).join('; ')}>
      {data.items.map((it, i) => {
        const t = tiles[i];
        const c = i % cols, r = Math.floor(i / cols);
        const x = c * colW + (c ? 16 : 0);
        const y0 = rowH.slice(0, r).reduce((a, b) => a + b, 0) + r * 16;
        const ly = y0 + 6 + 12.5;
        const vy = y0 + 6 + linesH(t.label.length, 12.5) + 10 + t.size * 0.86;
        return (
          <g key={i}>
            <title>{`${it.label}: ${it.value}${it.context ? ` (${it.context})` : ''}`}</title>
            {c > 0 && <line x1={c * colW} x2={c * colW} y1={y0} y2={y0 + rowH[r]} stroke={pal.grid} />}
            <Lines pal={pal} x={x} y={ly} lines={t.label} size={12.5} muted />
            <T pal={pal} x={x} y={vy} size={t.size} bold>{it.value}</T>
            {t.ctx.length > 0 && <Lines pal={pal} x={x} y={vy + 8 + 12 + t.size * 0.14} lines={t.ctx} size={12} muted />}
          </g>
        );
      })}
    </Svg>
  );
}

// ── Text: definition, pull quote, callout ─────────────────────────────────────
export function TextBlock({ data, params, pal, width }: PrimProps<TextData>) {
  const kind = params.kind ?? 'callout';
  if (kind === 'definition') {
    const term = data.term ? wrap(data.term, width - 24, 20, 2) : [];
    const def = wrap(data.text, width - 24, 15, 7);
    const ex = data.example ? wrap(`Example: ${data.example}`, width - 24, 13, 3) : [];
    const yDef = 8 + (term.length ? linesH(term.length, 20) + 12 : 0) + 15;
    const yEx = yDef + linesH(def.length, 15) - 15 + 14 + 13;
    const H = (ex.length ? yEx + linesH(ex.length, 13) - 13 : yDef + linesH(def.length, 15) - 15) + 10;
    return (
      <Svg width={width} height={H} pal={pal} label={`Definition${data.term ? ` of ${data.term}` : ''}`}>
        <rect x={0} y={0} width={3} height={H} rx={1.5} fill={pal.accent} />
        {term.length > 0 && <Lines pal={pal} x={16} y={8 + 20} lines={term} size={20} bold />}
        <Lines pal={pal} x={16} y={yDef + (term.length ? 6 : 0)} lines={def} size={15} />
        {ex.length > 0 && <Lines pal={pal} x={16} y={yEx + (term.length ? 6 : 0)} lines={ex} size={13} muted />}
      </Svg>
    );
  }
  if (kind === 'quote') {
    const q = wrap(data.text, width - 48, 19, 7);
    const yCite = 14 + linesH(q.length, 19) + 18;
    const H = yCite + (data.cite ? 6 : -14) + 4;
    return (
      <Svg width={width} height={H} pal={pal} label={`Quote${data.cite ? ` by ${data.cite}` : ''}`}>
        <T pal={pal} x={0} y={50} size={56} bold muted aria-hidden="true">“</T>
        <Lines pal={pal} x={36} y={14 + 19} lines={q} size={19} />
        {data.cite && <T pal={pal} x={36} y={yCite} size={13} muted>— {data.cite}</T>}
      </Svg>
    );
  }
  const body = wrap(data.text, width - 40, 17, 6);
  const H = 20 + 11 + 12 + linesH(body.length, 17) + 20;
  return (
    <Svg width={width} height={H} pal={pal} label={`Key idea: ${data.text}`}>
      <rect x={0} y={0} width={width} height={H} rx={8} fill={pal.mutedFill} />
      <rect x={0} y={0} width={4} height={H} rx={2} fill={pal.accent} />
      <T pal={pal} x={20} y={20 + 9} size={11} muted bold letterSpacing={0.8}>{(data.term ?? 'KEY IDEA').toUpperCase()}</T>
      <Lines pal={pal} x={20} y={20 + 11 + 12 + 15} lines={body} size={17} bold />
    </Svg>
  );
}

// ── Anatomy: formula dissector (leader lines below/above) and anatomy callouts (left/right) ──
type Span = { line: number; x0: number; x1: number; found: boolean };

function wrapMono(text: string, maxChars: number): string[] {
  const words = text.split(/(\s+)/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + w).length > maxChars && cur.trim()) { out.push(cur.trimEnd()); cur = w.trimStart(); }
    else cur += w;
    while (cur.length > maxChars) { out.push(cur.slice(0, maxChars)); cur = cur.slice(maxChars); }
  }
  if (cur.trim()) out.push(cur.trimEnd());
  return out.slice(0, 6);
}

/** Where each part's `match` sits in the laid-out subject lines (x relative to each line's start). */
function locate(lines: string[], parts: AnatomyData['parts'], size: number, mono: boolean): Span[] {
  const used = new Map<number, number>(); // line → search offset, so repeated matches move right
  return parts.map((p) => {
    const m = p.match.toLowerCase();
    for (let li = 0; li < lines.length; li++) {
      const l = lines[li].toLowerCase();
      let at = l.indexOf(m, used.get(li) ?? 0);
      if (at < 0) at = l.indexOf(m);
      if (at < 0) continue;
      used.set(li, at + 1);
      const w = (s: string) => textWidth(s, size, mono);
      return { line: li, x0: w(lines[li].slice(0, at)), x1: w(lines[li].slice(0, at + m.length)), found: true };
    }
    return { line: 0, x0: 0, x1: 0, found: false };
  });
}

function Badge({ pal, x, y, n, color }: { pal: Palette; x: number; y: number; n: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={9} fill={color} stroke={pal.ring} strokeWidth={2} />
      <T pal={pal} x={x} y={y + 4} size={11} bold textAnchor="middle" fill={onFill(color)}>{n}</T>
    </g>
  );
}

export function Anatomy({ data, params, pal, width }: PrimProps<AnatomyData>) {
  return params.mode === 'formula' ? <Formula data={data} pal={pal} width={width} /> : <Callouts data={data} pal={pal} width={width} />;
}

function Formula({ data, pal, width }: { data: AnatomyData; pal: Palette; width: number }) {
  const subj = data.subject;
  const size = Math.max(15, Math.min(30, (width - 24) / Math.max(1, subj.length * 0.6)));
  const lines = subj.length * 0.6 * size > width - 24 ? wrapMono(subj, Math.floor((width - 24) / (0.6 * size))) : [subj];
  const spans = locate(lines, data.parts, size, true);
  const order = data.parts.map((_, i) => i).sort((a, b) => (spans[a].found ? 0 : 1) - (spans[b].found ? 0 : 1) || spans[a].line - spans[b].line || spans[a].x0 - spans[b].x0);
  const n = order.length;
  const split = n > 4;
  const above = split ? order.filter((_, k) => k % 2 === 0) : [];
  const below = split ? order.filter((_, k) => k % 2 === 1) : order;
  const cell = (row: number[]) => width / Math.max(1, row.length);
  const card = (i: number, w: number) => ({ label: wrap(data.parts[i].label, w - 40, 13, 2), note: data.parts[i].note ? wrap(data.parts[i].note!, w - 36, 12, 3) : [] });
  // Card: label baseline at +13, note baseline below it; the badge sits left of the label (rows below the
  // formula) or under the card (rows above it), so leader lines never cross card text.
  const noteY = (c: ReturnType<typeof card>) => 13 + (c.label.length - 1) * 13 * LH + 18;
  const oneH = (c: ReturnType<typeof card>) => (c.note.length ? noteY(c) + (c.note.length - 1) * 12 * LH : 13 + (c.label.length - 1) * 13 * LH) + 4;
  const cardH = (row: number[]) => Math.max(0, ...row.map((i) => oneH(card(i, cell(row)))));
  const aboveH = above.length ? 6 + cardH(above) + 22 + 30 : 8;
  const lineGap = size * 1.5;
  const textTop = aboveH + size;
  const textBottom = textTop + (lines.length - 1) * lineGap + 10;
  const belowTop = textBottom + 46;
  const H = belowTop + cardH(below) + 8;
  const lineW = lines.map((l) => textWidth(l, size, true));
  const x0 = (li: number) => (width - lineW[li]) / 2;

  const renderRow = (row: number[], top: number, up: boolean) => row.map((i, k) => {
    const w = cell(row);
    const cx = k * w + 4;
    const c = card(i, w);
    const s = spans[i];
    const color = catColor(pal, i);
    const sx = x0(s.line) + (s.x0 + s.x1) / 2;
    const sy = up ? textTop + s.line * lineGap - size * 0.95 : textTop + s.line * lineGap + 8;
    const bx = up ? cx + 14 : cx + 9;
    const by = up ? top + cardH(row) + 14 : top + 9;
    const tx = up ? cx + 4 : cx + 24;
    return (
      <g key={i}>
        <title>{`${data.parts[i].label}${data.parts[i].note ? `: ${data.parts[i].note}` : ''}`}</title>
        {s.found && <line x1={sx} y1={sy} x2={bx} y2={up ? by + 9 : by - 9} stroke={pal.axis} strokeWidth={1} />}
        <Badge pal={pal} x={bx} y={by} n={i + 1} color={color} />
        <Lines pal={pal} x={tx} y={top + 13} lines={c.label} size={13} bold />
        {c.note.length > 0 && <Lines pal={pal} x={tx} y={top + noteY(c)} lines={c.note} size={12} muted />}
      </g>
    );
  });

  return (
    <Svg width={width} height={H} pal={pal} label={`Formula ${subj}, ${n} parts explained`}>
      {lines.map((l, li) => (
        <T key={li} pal={pal} x={x0(li)} y={textTop + li * lineGap} size={size} mono>{l}</T>
      ))}
      {spans.map((s, i) => s.found && (
        <rect key={i} x={x0(s.line) + s.x0} y={textTop + s.line * lineGap + 4} width={Math.max(4, s.x1 - s.x0)} height={2.5} rx={1} fill={catColor(pal, i)} />
      ))}
      {above.length > 0 && renderRow(above, 6, true)}
      {renderRow(below, belowTop, false)}
    </Svg>
  );
}

function Callouts({ data, pal, width }: { data: AnatomyData; pal: Palette; width: number }) {
  const mono = !!data.mono;
  const colW = Math.round(width * 0.27);
  const boxX = colW + 22, boxW = width - 2 * (colW + 22);
  const size = mono ? 14 : 16;
  const lines = mono ? wrapMono(data.subject, Math.floor((boxW - 28) / (0.6 * size))) : wrap(data.subject, boxW - 28, size, 6);
  const spans = locate(lines, data.parts, size, mono);
  const order = data.parts.map((_, i) => i).sort((a, b) => spans[a].line - spans[b].line || spans[a].x0 - spans[b].x0);
  const half = Math.ceil(order.length / 2);
  const sides = [order.slice(0, half), order.slice(half)];
  const cards = data.parts.map((p) => ({ label: wrap(p.label, colW - 24, 13, 2), note: p.note ? wrap(p.note, colW - 24, 12, 4) : [] }));
  const noteY = (i: number) => 13 + (cards[i].label.length - 1) * 13 * LH + 18;
  const cardH = (i: number) => (cards[i].note.length ? noteY(i) + (cards[i].note.length - 1) * 12 * LH : 13 + (cards[i].label.length - 1) * 13 * LH) + 4;
  const colH = sides.map((s) => s.reduce((acc, i) => acc + cardH(i) + 18, 0) - 18);
  const lineGap = size * 2.3;
  const textH = (lines.length - 1) * lineGap + size;
  const boxH = Math.max(textH + 44, 80);
  const H = Math.max(boxH, ...colH) + 16;
  const boxY = (H - boxH) / 2;
  const textTop = boxY + (boxH - textH) / 2 + size * 0.85;
  const lineX = (li: number) => boxX + (boxW - textWidth(lines[li], size, mono)) / 2;

  const side = (row: number[], right: boolean) => {
    let y = (H - colH[right ? 1 : 0]) / 2;
    return row.map((i) => {
      const top = y;
      y += cardH(i) + 18;
      const s = spans[i];
      const color = catColor(pal, i);
      const sy = s.found ? textTop + s.line * lineGap - size * 0.35 : boxY + boxH / 2;
      const edgeX = right ? boxX + boxW : boxX;
      const textX = right ? width - colW + 24 : 0;
      const badgeX = right ? width - colW + 9 : colW - 9;
      return (
        <g key={i}>
          <title>{`${data.parts[i].label}${data.parts[i].note ? `: ${data.parts[i].note}` : ''}`}</title>
          <path d={`M${right ? badgeX - 10 : badgeX + 10},${top + 9} L${edgeX + (right ? 10 : -10)},${sy} L${edgeX},${sy}`} fill="none" stroke={pal.axis} strokeWidth={1} />
          <Badge pal={pal} x={badgeX} y={top + 9} n={i + 1} color={color} />
          <Lines pal={pal} x={right ? textX : 0} y={top + 13} lines={cards[i].label} size={13} bold />
          {cards[i].note.length > 0 && <Lines pal={pal} x={right ? textX : 0} y={top + noteY(i)} lines={cards[i].note} size={12} muted />}
        </g>
      );
    });
  };
  // Left-side cards are drawn from x=0 but must stay clear of their badge: narrow their text column.
  return (
    <Svg width={width} height={H} pal={pal} label={`Anatomy of ${data.subject}`}>
      <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={10} fill={pal.mutedFill} stroke={pal.axis} strokeWidth={1} />
      {lines.map((l, li) => <T key={li} pal={pal} x={lineX(li)} y={textTop + li * lineGap} size={size} mono={mono} bold={!mono}>{l}</T>)}
      {spans.map((s, i) => s.found && (
        <g key={i}>
          <rect x={lineX(s.line) + s.x0} y={textTop + s.line * lineGap + 4} width={Math.max(4, s.x1 - s.x0)} height={2.5} rx={1} fill={catColor(pal, i)} />
          <T pal={pal} x={lineX(s.line) + (s.x0 + s.x1) / 2} y={textTop + s.line * lineGap - size - 1} size={9.5} bold muted textAnchor="middle">{i + 1}</T>
        </g>
      ))}
      {side(sides[0], false)}
      {side(sides[1], true)}
    </Svg>
  );
}
