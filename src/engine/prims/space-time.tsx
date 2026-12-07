// Time primitive (params.variant):
//   points  timeline: point events on one track, labels alternating above/below so they never collide
//   bands   era bands: spans (`when` → `end`), stacked into rows when they overlap
//   gantt   tasks per `lane` (left column), bars when → end, milestones (no end) as diamonds
// Time values: years / plain numbers ("1897", "-300", "300 BC", "1990s") and ISO dates ("2024-03", "2024-03-15") are
// placed on a linear scale; anything else ("W1", "Day 2", "Boot") is ordinal (natural order when they share a prefix).

import type { EventsData } from '../shapes';
import { clip, mix, textWidth, ticks, wrap } from '../theme';
import type { Palette, PrimProps } from '../types';
import { Empty, PAD, Svg, T } from './svg';
import { packRows } from './space-util';
import { halo } from './space-pos';

type Ev = EventsData['events'][number];

type TimeScale = {
  kind: 'number' | 'date' | 'ordinal';
  /** position of a time string in domain units (ordinal: slot index) */
  at: (s: string) => number;
  dom: [number, number];
  tickVals: number[];
  tickLabel: (v: number) => string;
  /** ordinal slots have width 1 (an event sits in the middle of its slot) */
  slot: number;
};

function parseNumber(s: string): number | undefined {
  const t = s.trim();
  let m = /^(\d+)\s*(BC|BCE)$/i.exec(t);
  if (m) return -Number(m[1]);
  m = /^(\d+)\s*(AD|CE)$/i.exec(t);
  if (m) return Number(m[1]);
  m = /^(\d{3,4})s$/.exec(t);
  if (m) return Number(m[1]);
  if (/^[-−]?\d+(\.\d+)?$/.test(t)) return Number(t.replace('−', '-'));
  return undefined;
}
function parseDate(s: string): number | undefined {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s.trim());
  if (!m) return undefined;
  const v = Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1);
  return Number.isFinite(v) ? v : undefined;
}

export function timeScale(events: Ev[]): TimeScale {
  const all = events.flatMap((e) => (e.end ? [e.when, e.end] : [e.when]));
  const nums = all.map(parseNumber);
  const dates = all.map(parseDate);
  if (nums.every((v) => v !== undefined)) {
    let lo = Math.min(...(nums as number[])), hi = Math.max(...(nums as number[]));
    if (hi === lo) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.04;
    const dom: [number, number] = [lo - pad, hi + pad];
    const years = (nums as number[]).every((v) => Number.isInteger(v));
    const tv = ticks(lo, hi, 6).filter((t) => !years || Number.isInteger(t));
    return { kind: 'number', at: (s) => parseNumber(s) ?? lo, dom, tickVals: tv, tickLabel: (v) => (v < 0 && years ? `${-v} BC` : String(v)), slot: 0 };
  }
  if (dates.every((v) => v !== undefined)) {
    let lo = Math.min(...(dates as number[])), hi = Math.max(...(dates as number[]));
    if (hi === lo) { lo -= 864e5 * 15; hi += 864e5 * 15; }
    const pad = (hi - lo) * 0.04;
    const spanDays = (hi - lo) / 864e5;
    const fmt = (v: number) => {
      const iso = new Date(v).toISOString();
      return spanDays > 365 * 3 ? iso.slice(0, 4) : spanDays > 60 ? iso.slice(0, 7) : iso.slice(5, 10);
    };
    // ticks at month or year starts
    const tv: number[] = [];
    const d0 = new Date(lo), stepMonths = spanDays > 365 * 6 ? 12 * Math.ceil(spanDays / 365 / 6) : spanDays > 365 * 3 ? 12 : spanDays > 300 ? 3 : spanDays > 60 ? 1 : 0;
    if (stepMonths) {
      let y = d0.getUTCFullYear(), mo = d0.getUTCMonth() + 1;
      if (stepMonths >= 12) { mo = 0; y += 1; }
      for (let k = 0; k < 40; k++) {
        const v = Date.UTC(y, mo, 1);
        if (v > hi) break;
        if (v >= lo) tv.push(v);
        mo += stepMonths;
        while (mo >= 12) { mo -= 12; y++; }
      }
    } else {
      const step = Math.max(1, Math.round(spanDays / 6)) * 864e5;
      for (let v = lo; v <= hi; v += step) tv.push(v);
    }
    return { kind: 'date', at: (s) => parseDate(s) ?? lo, dom: [lo - pad, hi + pad], tickVals: tv, tickLabel: fmt, slot: 0 };
  }
  // ordinal
  const uniq: string[] = [];
  for (const s of all) if (!uniq.includes(s)) uniq.push(s);
  const m = uniq.map((s) => /^(.*?)(\d+)$/.exec(s.trim()));
  if (m.every((x) => x) && new Set(m.map((x) => x![1].toLowerCase())).size === 1) uniq.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const idx = new Map(uniq.map((s, i) => [s, i]));
  return { kind: 'ordinal', at: (s) => idx.get(s) ?? 0, dom: [0, uniq.length], tickVals: uniq.map((_, i) => i), tickLabel: (v) => uniq[v] ?? '', slot: 1 };
}

const tip = (e: Ev) => `${e.when}${e.end ? ` – ${e.end}` : ''}: ${e.label}${e.note ? ` — ${e.note}` : ''}`;

// ── Timeline (points) ─────────────────────────────────────────────────────────
function Points({ data, pal, width }: PrimProps<EventsData>) {
  const ev = data.events;
  const sc = timeScale(ev);
  const x0 = PAD + 8, x1 = width - PAD - 8;
  const X = (v: number) => x0 + ((v + sc.slot / 2 - sc.dom[0]) / (sc.dom[1] - sc.dom[0])) * (x1 - x0);
  const blocks = ev.map((e) => {
    const lines = wrap(e.label, 138, 12, 2);
    const w = Math.max(textWidth(e.when, 11), ...lines.map((l) => textWidth(l, 12))) + 6;
    return { e, lines, w, cx: X(sc.at(e.when)) };
  });
  const { row, left } = packRows(blocks, PAD, width - PAD, { alternate: true, maxRows: 6, gap: 12 });
  const rowH = 50;
  const above = (r: number) => r % 2 === 0, level = (r: number) => Math.floor(r / 2);
  const nA = Math.max(0, ...row.map((r) => (above(r) ? level(r) + 1 : 0)));
  const nB = Math.max(0, ...row.map((r) => (!above(r) ? level(r) + 1 : 0)));
  const trackY = PAD + nA * rowH + 12;
  const H = trackY + 12 + nB * rowH + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Timeline: ${ev.map((e) => `${e.when} ${e.label}`).join('; ')}`}>
      <line x1={x0} x2={x1} y1={trackY} y2={trackY} stroke={pal.axis} strokeWidth={2} strokeLinecap="round" />
      {blocks.map((b, i) => {
        const a = above(row[i]), lv = level(row[i]);
        const blockH = 14 + b.lines.length * 15;
        const top = a ? trackY - 14 - lv * rowH - blockH : trackY + 16 + lv * rowH;
        const centered = Math.abs(left[i] - (b.cx - b.w / 2)) < 0.5;
        const tx = centered ? b.cx : left[i] + 3, anchor = centered ? 'middle' : 'start';
        const ly1 = a ? top + blockH + 2 : trackY + 6, ly2 = a ? trackY - 6 : top - 2;
        return (
          <g key={i}>
            <title>{tip(b.e)}</title>
            {ly2 - ly1 > 2 && <line x1={b.cx} x2={b.cx} y1={ly1} y2={ly2} stroke={pal.grid} />}
            <circle cx={b.cx} cy={trackY} r={5} fill={pal.accent} stroke={pal.ring} strokeWidth={2} />
            <T pal={pal} x={tx} y={top + 11} size={11} muted bold textAnchor={anchor} style={{ fontVariantNumeric: 'tabular-nums' }} {...halo(pal)}>{clip(b.e.when, b.w, 11)}</T>
            <T pal={pal} x={tx} y={top + 26} size={12} textAnchor={anchor} {...halo(pal)}>
              {b.lines.map((l, j) => <tspan key={j} x={tx} dy={j ? 15 : 0}>{l}</tspan>)}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/** Axis with tick labels (thinned so they never overlap) and optional vertical gridlines. */
function TimeAxis({ pal, sc, X, y, y0, y1, grid }: { pal: Palette; sc: TimeScale; X: (v: number) => number; y: number; y0?: number; y1?: number; grid?: boolean }) {
  const shown: number[] = [];
  let lastR = -Infinity;
  for (const v of sc.tickVals) {
    const cx = X(v + sc.slot / 2), w = textWidth(sc.tickLabel(v), 11);
    if (cx - w / 2 > lastR + 8) { shown.push(v); lastR = cx + w / 2; }
  }
  return (
    <g>
      {grid && sc.tickVals.map((v) => <line key={`g${v}`} x1={X(v)} x2={X(v)} y1={y0} y2={y1} stroke={pal.grid} />)}
      {shown.map((v) => <T key={v} pal={pal} x={X(v + sc.slot / 2)} y={y} size={11} muted textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{sc.tickLabel(v)}</T>)}
    </g>
  );
}

// ── Era bands ─────────────────────────────────────────────────────────────────
function Bands({ data, pal, width }: PrimProps<EventsData>) {
  const ev = data.events;
  const sc = timeScale(ev);
  const x0 = PAD + 4, x1 = width - PAD - 4;
  const X = (v: number) => x0 + ((v - sc.dom[0]) / (sc.dom[1] - sc.dom[0])) * (x1 - x0);
  const span = (e: Ev) => {
    const a = sc.at(e.when), b = e.end ? sc.at(e.end) + sc.slot : a + sc.slot;
    const xa = X(Math.min(a, b)), xb = X(Math.max(a, b));
    return { xa, xb: Math.max(xb, xa + 6) };
  };
  const items = ev.map((e) => ({ e, ...span(e) })).map((s, i) => ({ ...s, i })).sort((p, q) => p.xa - q.xa);
  // stack overlapping spans into rows; a label that does not fit inside sits to the right and counts toward the reach
  const ends: number[] = [];
  const rowOf = new Map<number, number>();
  const inside = new Map<number, boolean>();
  for (const s of items) {
    const lw = textWidth(s.e.label, 12);
    const fits = lw + 16 <= s.xb - s.xa;
    inside.set(s.i, fits);
    const reach = fits ? s.xb : s.xb + 6 + lw + 6;
    let r = ends.findIndex((end) => end + 4 <= s.xa);
    if (r < 0) { r = ends.length; ends.push(0); }
    ends[r] = reach;
    rowOf.set(s.i, r);
  }
  const rowH = 34, top = PAD + 4;
  const nRows = Math.max(1, ends.length);
  const axisY = top + nRows * rowH + 16;
  const H = axisY + PAD + 2;
  return (
    <Svg width={width} height={H} pal={pal} label={`Eras: ${ev.map((e) => `${e.label} (${e.when}${e.end ? `–${e.end}` : ''})`).join('; ')}`}>
      <line x1={x0} x2={x1} y1={axisY - 14} y2={axisY - 14} stroke={pal.axis} />
      <TimeAxis pal={pal} sc={sc} X={(v) => X(v)} y={axisY} y0={top} y1={axisY - 14} grid />
      {items.map((s) => {
        const r = rowOf.get(s.i) ?? 0;
        const y = top + r * rowH;
        const w = s.xb - s.xa;
        const fits = inside.get(s.i) ?? false;
        return (
          <g key={s.i}>
            <title>{tip(s.e)}</title>
            <rect x={s.xa} y={y} width={w} height={rowH - 8} rx={4} fill={mix(pal.surface, pal.accent, pal.dark ? 0.2 : 0.12)} />
            <rect x={s.xa} y={y} width={Math.min(3, w)} height={rowH - 8} fill={pal.accent} />
            <T pal={pal} x={fits ? s.xa + 10 : s.xb + 6} y={y + (rowH - 8) / 2 + 4} size={12} bold={fits}>{fits ? s.e.label : clip(s.e.label, Math.max(40, width - PAD - s.xb - 6), 12)}</T>
          </g>
        );
      })}
    </Svg>
  );
}

// ── Gantt ─────────────────────────────────────────────────────────────────────
function Gantt({ data, pal, width }: PrimProps<EventsData>) {
  const ev = data.events;
  const sc = timeScale(ev);
  const lanes: string[] = [];
  ev.forEach((e, i) => { const l = e.lane ?? e.label ?? `#${i + 1}`; if (!lanes.includes(l)) lanes.push(l); });
  const laneW = Math.min(170, Math.max(70, ...lanes.map((l) => textWidth(l, 12) + 16)));
  const x0 = PAD + laneW, x1 = width - PAD - 6;
  const X = (v: number) => x0 + ((v - sc.dom[0]) / (sc.dom[1] - sc.dom[0])) * (x1 - x0);
  // sub-rows inside each lane for overlapping tasks
  const rows: { lane: string; tasks: { e: Ev; xa: number; xb: number; milestone: boolean }[] }[] = [];
  for (const lane of lanes) {
    const tasks = ev.filter((e, i) => (e.lane ?? e.label ?? `#${i + 1}`) === lane).map((e) => {
      const a = sc.at(e.when);
      const milestone = !e.end;
      const b = e.end ? sc.at(e.end) + sc.slot : a;
      const xa = X(milestone ? a + sc.slot / 2 : Math.min(a, b)), xb = X(milestone ? a + sc.slot / 2 : Math.max(a, b));
      return { e, xa, xb: milestone ? xa : Math.max(xb, xa + 4), milestone };
    }).sort((p, q) => p.xa - q.xa);
    const sub: (typeof tasks)[] = [];
    for (const t of tasks) {
      const r = sub.findIndex((s) => s[s.length - 1].xb - 1 <= t.xa);
      if (r < 0) sub.push([t]); else sub[r].push(t);
    }
    sub.forEach((s, k) => rows.push({ lane: k === 0 ? lane : '', tasks: s }));
  }
  const rowH = 32, top = PAD + 24;
  const H = top + rows.length * rowH + PAD;
  return (
    <Svg width={width} height={H} pal={pal} label={`Schedule: ${ev.map((e) => `${e.label} ${e.when}${e.end ? `–${e.end}` : ''}`).join('; ')}`}>
      <TimeAxis pal={pal} sc={sc} X={X} y={PAD + 10} y0={top - 6} y1={H - PAD} grid />
      {rows.map((r, i) => {
        const y = top + i * rowH;
        return (
          <g key={i}>
            {r.lane && i > 0 && <line x1={PAD} x2={x1} y1={y - 2} y2={y - 2} stroke={pal.grid} />}
            {r.lane && <T pal={pal} x={PAD} y={y + rowH / 2 + 2} size={12} bold>{clip(r.lane, laneW - 12, 12)}</T>}
            {r.tasks.map((t, k) => {
              const cy = y + rowH / 2 - 2;
              const showLabel = t.e.lane !== undefined && t.e.label !== r.lane;
              if (t.milestone) {
                return (
                  <g key={k}>
                    <title>{tip(t.e)}</title>
                    <path d={`M${t.xa},${cy - 8} L${t.xa + 8},${cy} L${t.xa},${cy + 8} L${t.xa - 8},${cy} Z`} fill={pal.ink} stroke={pal.ring} strokeWidth={2} />
                    {showLabel && (textWidth(t.e.label, 11.5) + 12 <= x1 - t.xa
                      ? <T pal={pal} x={t.xa + 12} y={cy + 4} size={11.5}>{t.e.label}</T>
                      : <T pal={pal} x={t.xa - 12} y={cy + 4} size={11.5} textAnchor="end">{clip(t.e.label, Math.max(30, t.xa - x0 - 12), 11.5)}</T>)}
                  </g>
                );
              }
              const w = t.xb - t.xa;
              const lw = textWidth(t.e.label, 11.5);
              const inside = showLabel && lw + 14 <= w;
              const next = r.tasks[k + 1]?.xa ?? x1;
              return (
                <g key={k}>
                  <title>{tip(t.e)}</title>
                  <rect x={t.xa + 1} y={cy - 9} width={Math.max(2, w - 2)} height={18} rx={4} fill={pal.accent} />
                  {showLabel && (inside
                    ? <T pal={pal} x={t.xa + 8} y={cy + 4} size={11.5} fill="#ffffff">{t.e.label}</T>
                    : lw + 12 <= next - t.xb || t.xa - x0 < lw + 12
                      ? <T pal={pal} x={t.xb + 6} y={cy + 4} size={11.5}>{clip(t.e.label, Math.max(30, next - t.xb - 12), 11.5)}</T>
                      : <T pal={pal} x={t.xa - 6} y={cy + 4} size={11.5} textAnchor="end">{t.e.label}</T>)}
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
}

export function Time(p: PrimProps<EventsData>) {
  if (!p.data?.events?.length) return <Empty pal={p.pal} width={p.width} msg="No events" />;
  const v = String(p.params.variant ?? 'points');
  return v === 'bands' ? <Bands {...p} /> : v === 'gantt' ? <Gantt {...p} /> : <Points {...p} />;
}
