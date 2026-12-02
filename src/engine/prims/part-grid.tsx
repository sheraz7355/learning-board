// Grids: heatmap (sequential, or diverging when values cross zero), dependency matrix (DSM), calendar heatmap,
// and marimekko (column width = category total, segment height = share within it).

import type { PrimProps } from '../types';
import type { CalendarData, MatrixData } from '../shapes';
import { clip, divColor, fmt, onFill, seqColor, textWidth } from '../theme';
import { Empty, Legend, legendLayout, Svg, T } from './svg';
import { cat, inkOn, pct, pos } from './part-util';

export function PartGrid(props: PrimProps) {
  const mode = (props.params.mode as string) ?? 'heatmap';
  if (mode === 'calendar') return <Calendar {...(props as PrimProps<CalendarData>)} />;
  if (mode === 'marimekko') return <Marimekko {...(props as PrimProps<MatrixData>)} />;
  return <Heat {...(props as PrimProps<MatrixData>)} dsm={mode === 'dsm'} />;
}

/** Stepped legend (no gradients): 5 swatches with end labels. */
function StepLegend({ pal, x, y, colors, lo, hi }: { pal: PrimProps['pal']; x: number; y: number; colors: string[]; lo: string; hi: string }) {
  const sw = 18;
  return (
    <g transform={`translate(${x},${y})`}>
      <T pal={pal} x={-6} y={10} size={11} muted textAnchor="end">{lo}</T>
      {colors.map((c, i) => <rect key={i} x={i * (sw + 2)} y={0} width={sw} height={12} rx={2} fill={c} />)}
      <T pal={pal} x={colors.length * (sw + 2) + 4} y={10} size={11} muted>{hi}</T>
    </g>
  );
}

function Heat({ data, pal, width, dsm }: PrimProps<MatrixData> & { dsm: boolean }) {
  const rows = data.rows, cols = data.cols;
  const val = (i: number, j: number) => { const v = data.values[i]?.[j]; return typeof v === 'number' && Number.isFinite(v) ? v : NaN; };
  const all = rows.flatMap((_, i) => cols.map((_, j) => val(i, j))).filter(Number.isFinite);
  if (!all.length) return <Empty pal={pal} width={width} msg="No numbers in this grid" />;
  const lo = Math.min(...all), hi = Math.max(...all);
  const diverging = !dsm && lo < 0 && hi > 0;
  const absMax = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
  // Values spanning 3+ orders of magnitude read on a log scale (stated in the legend).
  const logScale = !dsm && lo > 0 && hi / lo >= 1000;
  const t01 = (v: number) => (logScale ? (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) : hi > lo ? (v - lo) / (hi - lo) : 0.5);
  const color = (v: number) => {
    if (!Number.isFinite(v)) return pal.mutedFill;
    if (dsm) return v > 0 ? (hi > 1 ? seqColor(pal, 0.45 + 0.55 * (v / hi)) : pal.accent) : pal.surface;
    if (diverging) return divColor(pal, v / absMax);
    return seqColor(pal, t01(v));
  };
  const rowW = Math.min(180, Math.max(...rows.map((r) => textWidth(r, 12))) + 12);
  const cell = Math.max(14, Math.min(56, Math.floor((width - rowW) / cols.length)));
  const colLabelsFit = cols.every((c) => textWidth(c, 11.5) <= cell - 4);
  const headH = colLabelsFit ? 20 : Math.min(110, Math.max(...cols.map((c) => textWidth(c, 11.5))) * 0.72 + 14);
  const showVals = cell >= 30 && all.every((v) => textWidth(fmt(v), 11) <= cell - 6);
  const legY = headH + cell * rows.length + 14;
  return (
    <Svg width={width} height={legY + 24 + (dsm ? 4 : 0)} pal={pal} label={`${dsm ? 'Dependency matrix' : 'Heatmap'}: ${rows.length} rows × ${cols.length} columns`}>
      {cols.map((c, j) => {
        const x = rowW + j * cell + cell / 2;
        return colLabelsFit
          ? <T key={j} pal={pal} x={x} y={headH - 6} size={11.5} muted textAnchor="middle">{c}</T>
          : <T key={j} pal={pal} x={0} y={0} size={11.5} muted textAnchor="start" transform={`translate(${x - 2},${headH - 6}) rotate(-45)`}>{clip(c, 140, 11.5)}</T>;
      })}
      {rows.map((r, i) => (
        <g key={i}>
          <T pal={pal} x={rowW - 8} y={headH + i * cell + cell / 2 + 4} size={12} textAnchor="end">{clip(r, rowW - 10, 12)}</T>
          {cols.map((c, j) => {
            const v = val(i, j);
            const diag = dsm && i === j;
            const fill = diag ? pal.mutedFill : color(v);
            const x = rowW + j * cell, y = headH + i * cell;
            return (
              <g key={j}>
                <title>{dsm ? (diag ? r : v > 0 ? `${r} depends on ${c}${v !== 1 ? ` (${fmt(v)})` : ''}` : `${r} does not depend on ${c}`) : `${r} · ${c}: ${fmt(v, data.unit)}`}</title>
                <rect x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={3} fill={fill} stroke={dsm && !diag && !(v > 0) ? pal.grid : 'none'} strokeWidth={1} />
                {showVals && !dsm && Number.isFinite(v) && <T pal={pal} x={x + cell / 2} y={y + cell / 2 + 4} size={11} textAnchor="middle" fill={inkOn(fill)} style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(v)}</T>}
                {dsm && !diag && v > 0 && cell >= 20 && v !== 1 && <T pal={pal} x={x + cell / 2} y={y + cell / 2 + 4} size={11} textAnchor="middle" fill={inkOn(fill)}>{fmt(v)}</T>}
              </g>
            );
          })}
        </g>
      ))}
      {dsm
        ? <T pal={pal} x={rowW} y={legY + 10} size={11.5} muted>Read across: each row depends on the columns filled in.</T>
        : diverging
          ? <StepLegend pal={pal} x={rowW + 40} y={legY} colors={[-1, -0.5, 0, 0.5, 1].map((t) => divColor(pal, t))} lo={fmt(-absMax, data.unit)} hi={fmt(absMax, data.unit)} />
          : <StepLegend pal={pal} x={rowW + 40} y={legY} colors={[0, 0.25, 0.5, 0.75, 1].map((t) => seqColor(pal, t))} lo={fmt(lo, data.unit)} hi={`${fmt(hi, data.unit)}${logScale ? '  (log scale)' : ''}`} />}
    </Svg>
  );
}

const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Calendar({ data, pal, width }: PrimProps<CalendarData>) {
  let start = Date.parse(`${data.start.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(start)) start = Date.parse('2026-01-05T00:00:00Z');
  const vals = data.values;
  const firstDow = (new Date(start).getUTCDay() + 6) % 7; // Monday = 0
  const weeks = Math.ceil((firstDow + vals.length) / 7);
  const left = 28;
  const cell = Math.max(8, Math.min(22, Math.floor((width - left) / weeks)));
  const top = 18;
  const max = Math.max(...vals.map(pos), 0);
  const bins = [0.2, 0.45, 0.7, 1];
  const color = (v: number) => (!(v > 0) || max <= 0 ? pal.mutedFill : seqColor(pal, 0.15 + 0.85 * (bins.find((b) => v / max <= b) ?? 1)));
  const monthMarks: { x: number; label: string }[] = [];
  let lastMonth = -1;
  vals.forEach((_, k) => {
    const d = new Date(start + k * DAY);
    if (d.getUTCMonth() !== lastMonth && (d.getUTCDate() <= 7 || k === 0)) {
      const w = Math.floor((firstDow + k) / 7);
      if (!monthMarks.length || w * cell - monthMarks[monthMarks.length - 1].x > 28) monthMarks.push({ x: w * cell, label: MONTHS[d.getUTCMonth()] });
      lastMonth = d.getUTCMonth();
    }
  });
  const H = top + cell * 7 + 34;
  return (
    <Svg width={width} height={H} pal={pal} label={`Calendar from ${data.start}, ${vals.length} days`}>
      {monthMarks.map((m) => <T key={m.x} pal={pal} x={left + m.x} y={11} size={11} muted>{m.label}</T>)}
      {['Mon', 'Wed', 'Fri'].map((d, i) => <T key={d} pal={pal} x={left - 6} y={top + (i * 2) * cell + cell / 2 + 4} size={10} muted textAnchor="end">{d}</T>)}
      {vals.map((v, k) => {
        const idx = firstDow + k;
        const w = Math.floor(idx / 7), dow = idx % 7;
        const d = new Date(start + k * DAY);
        return (
          <rect key={k} x={left + w * cell + 1} y={top + dow * cell + 1} width={cell - 2} height={cell - 2} rx={2} fill={color(v)}>
            <title>{`${d.toISOString().slice(0, 10)}: ${fmt(v, data.unit)}`}</title>
          </rect>
        );
      })}
      <StepLegend pal={pal} x={left + 34} y={top + cell * 7 + 14} colors={[pal.mutedFill, ...bins.map((b) => seqColor(pal, 0.15 + 0.85 * b))]} lo="less" hi={`more (max ${fmt(max, data.unit)})`} />
    </Svg>
  );
}

function Marimekko({ data, pal, width }: PrimProps<MatrixData>) {
  const rows = data.rows.slice(0, 8), cols = data.cols;
  const v = (i: number, j: number) => pos(data.values[i]?.[j]);
  const colTot = cols.map((_, j) => rows.reduce((a, _r, i) => a + v(i, j), 0));
  const grand = colTot.reduce((a, b) => a + b, 0);
  if (grand <= 0) return <Empty pal={pal} width={width} msg="Every cell is zero" />;
  const legendItems = rows.map((r, i) => ({ label: r, color: cat(pal, i) }));
  const lg = legendLayout(legendItems, width);
  const top = rows.length >= 2 ? lg.height + 6 : 0;
  const H = 300;
  let x = 0;
  const colsX = colTot.map((t) => { const w = (t / grand) * width; const r = { x, w }; x += w; return r; });
  return (
    <Svg width={width} height={top + H + 40} pal={pal} label={`Marimekko of ${rows.join(', ')} across ${cols.join(', ')}`}>
      <Legend pal={pal} items={legendItems} x={0} y={0} width={width} />
      <g transform={`translate(0,${top})`}>
        {cols.map((c, j) => {
          const { x: cx, w } = colsX[j];
          let y = 0;
          return (
            <g key={j}>
              {rows.map((r, i) => {
                const share = colTot[j] > 0 ? v(i, j) / colTot[j] : 0;
                const h = share * H;
                const fill = cat(pal, i);
                const y0 = y; y += h;
                const label = pct(v(i, j), colTot[j]);
                const fits = h >= 18 && w - 8 >= textWidth(label, 11);
                return (
                  <g key={i}>
                    <title>{`${c} · ${r}: ${fmt(v(i, j), data.unit)} (${label} of ${c})`}</title>
                    {h > 0 && <rect x={cx + 1} y={y0 + 1} width={Math.max(0, w - 2)} height={Math.max(0, h - 2)} rx={2} fill={fill} />}
                    {fits && <T pal={pal} x={cx + 6} y={y0 + 15} size={11} fill={onFill(fill)}>{label}</T>}
                  </g>
                );
              })}
              <T pal={pal} x={cx + w / 2} y={H + 16} size={12} textAnchor="middle" bold>{clip(c, Math.max(20, w - 4), 12)}</T>
              <T pal={pal} x={cx + w / 2} y={H + 31} size={11} textAnchor="middle" muted>{w > 34 ? pct(colTot[j], grand) : ''}</T>
            </g>
          );
        })}
      </g>
    </Svg>
  );
}
