// One block on the lesson board: intent kicker, title, the visual, the takeaway, a short note, and quiet
// actions (data table, swap flavor, send to canvas). Lint issues for the block sit under it, in words.

import { useState } from 'react';
import { FLAVOR_BY_ID, FLAVORS } from '../flavors';
import { describeShape } from '../shapes';
import type { Block, GlossaryEntry, Issue, Palette } from '../types';
import { canExport } from './exportSvg';
import { Glossed, KeyTerms } from './Glossary';
import { BlockVisual, useWidth } from './render';

export function BlockFrame({ block, index, pal, issues, stateKey, boardTerms = [], onSwap, onSend }: {
  block: Block; index: number; pal: Palette; issues: Issue[]; stateKey?: string;
  /** The lesson's board-wide glossary: highlighted here too (the block's own terms win). */
  boardTerms?: GlossaryEntry[];
  onSwap?: (flavorId: string) => void; onSend?: () => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [show, setShow] = useState<'none' | 'data' | 'swap'>('none');
  const flavor = FLAVOR_BY_ID.get(block.flavor);

  if (block.broken || !flavor) {
    return (
      <section className="lbx-block lbx-broken" aria-label={`Block ${index + 1} could not be read`}>
        <p className="lbx-kicker">Block {index + 1} · not drawn</p>
        <h2>{block.title ?? 'This block could not be read'}</h2>
        <div className="lbx-issues">
          <IssueLine issue={{ level: 'error', msg: block.broken ?? `unknown flavor "${block.flavor}"`, hint: flavor ? `“${flavor.id}” reads ${describeShape(flavor.shape)}` : 'Use a flavor id from LEARNING_BOARD_SKILL.md (or Visuals).' }} />
          {issues.map((x, i) => <IssueLine key={i} issue={x} />)}
        </div>
        <pre>{JSON.stringify(block.raw ?? block, null, 2)}</pre>
      </section>
    );
  }

  const own = block.glossary ?? [];
  const terms = [...own, ...boardTerms.filter((g) => !own.some((o) => o.term.toLowerCase() === g.term.toLowerCase()))];
  const marked = new Set<string>(); // each term is underlined once per block, at its first appearance
  const swaps = FLAVORS.filter((f) => f.id !== flavor.id && f.shape === flavor.shape);
  const suggested = new Set(issues.flatMap((x) => x.suggest ?? []));
  swaps.sort((a, b) => Number(suggested.has(b.id)) - Number(suggested.has(a.id)) || Number(b.intents.includes(block.intent!)) - Number(a.intents.includes(block.intent!)));

  return (
    <section className="lbx-block" id={`blk-${block.id}`} aria-labelledby={`blk-${block.id}-t`}>
      <div className="lbx-block-head">
        <p className="lbx-kicker">{(block.intent ?? flavor.intents[0]).replace(/-/g, ' ')} · {flavor.name}</p>
        {block.title && <h2 id={`blk-${block.id}-t`}>{block.title}</h2>}
      </div>
      <div className="lbx-visual" ref={ref}>
        <BlockVisual block={block} pal={pal} width={width} stateKey={stateKey} />
      </div>
      {block.takeaway && <p className="lbx-takeaway"><Glossed text={block.takeaway} terms={terms} skip={marked} /></p>}
      {block.note && <p className="lbx-note"><Glossed text={block.note} terms={terms} skip={marked} /></p>}
      {block.deepDive && (
        <details className="lbx-deep">
          <summary>Go deeper</summary>
          {block.deepDive.split(/\n{2,}/).map((para, i) => <p key={i}><Glossed text={para} terms={terms} skip={marked} /></p>)}
        </details>
      )}
      <KeyTerms entries={own} />
      {issues.length > 0 && <div className="lbx-issues">{issues.map((x, i) => <IssueLine key={i} issue={x} onSwap={onSwap} />)}</div>}
      <div className="lbx-actions">
        <button type="button" className="lbx-act" aria-pressed={show === 'data'} onClick={() => setShow((s) => (s === 'data' ? 'none' : 'data'))}>Data</button>
        {onSwap && swaps.length > 0 && <button type="button" className="lbx-act" aria-pressed={show === 'swap'} onClick={() => setShow((s) => (s === 'swap' ? 'none' : 'swap'))}>Swap visual ({swaps.length})</button>}
        <span className="lbx-spacer" />
        {onSend && <button type="button" className="lbx-act" disabled={!canExport(block)} title={canExport(block) ? 'Add this block to a drawing board as an image' : 'Interactive blocks stay in the lesson view'} onClick={onSend}>Send to canvas</button>}
      </div>
      {show === 'data' && <DataView data={block.data} />}
      {show === 'swap' && (
        <div className="lbx-swaps" role="group" aria-label="Other visuals for the same data">
          {swaps.map((f) => (
            // A card, not a <button>: interactive previews contain buttons of their own (made inert here).
            <div key={f.id} className="lbx-swap" onClick={() => { onSwap?.(f.id); setShow('none'); }} title={f.use}>
              <div className="lbx-swap-pic" aria-hidden="true" inert>
                <BlockVisual block={{ ...block, flavor: f.id }} pal={pal} width={360} still />
              </div>
              <button type="button" className="lbx-swap-name">{f.name}{suggested.has(f.id) && <small>suggested</small>}</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function IssueLine({ issue, onSwap }: { issue: Issue; onSwap?: (id: string) => void }) {
  const label = issue.level === 'error' ? 'Error' : issue.level === 'warn' ? 'Check' : 'Fixed';
  return (
    <p className={`lbx-issue ${issue.level}`} style={{ margin: 0 }}>
      <span>
        <b>{label}:</b> {issue.msg}{issue.path ? <> <small>({issue.path})</small></> : null}
        {issue.hint && <> — {issue.hint}</>}
        {onSwap && issue.suggest?.length ? (
          <> {issue.suggest.slice(0, 3).map((id) => (
            <button key={id} type="button" className="lbx-chip" style={{ marginLeft: 6, padding: '1px 8px' }} onClick={() => onSwap(id)}>use {FLAVOR_BY_ID.get(id)?.name ?? id}</button>
          ))}</>
        ) : null}
      </span>
    </p>
  );
}

/** The table view the dataviz rules ask for: a real table for flat lists, JSON for nested data. */
function DataView({ data }: { data: unknown }) {
  const d = data as Record<string, unknown>;
  const list = (['items', 'points', 'links', 'events', 'steps', 'rows'] as const).map((k) => d?.[k]).find(Array.isArray) as Record<string, unknown>[] | undefined;
  if (list && list.length && list.every((r) => r && typeof r === 'object' && Object.values(r).every((v) => typeof v !== 'object' || v === null))) {
    const cols = [...new Set(list.flatMap((r) => Object.keys(r)))];
    return (
      <div className="lbx-data">
        <table>
          <thead><tr>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{list.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{r[c] === undefined ? '' : String(r[c])}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  const s = d as { x?: string[]; series?: { name: string; values: number[] }[] };
  if (Array.isArray(s?.x) && Array.isArray(s?.series)) {
    return (
      <div className="lbx-data">
        <table>
          <thead><tr><th scope="col" />{s.series.map((x) => <th key={x.name} scope="col">{x.name}</th>)}</tr></thead>
          <tbody>{s.x.map((x, i) => <tr key={i}><th scope="row">{x}</th>{s.series!.map((r) => <td key={r.name}>{r.values[i] ?? ''}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  return <div className="lbx-data"><pre>{JSON.stringify(data, null, 2)}</pre></div>;
}
