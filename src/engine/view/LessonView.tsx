// The lesson board: an editorial column of blocks with a quiet top bar. Lint runs live, so swapping a flavor
// immediately re-checks the no-repeat rule.

import { useCallback, useMemo, type ReactNode } from 'react';
import '../engine.css';
import { lint } from '../ingest';
import type { Block, InkStroke, LessonDoc } from '../types';
import { BlockFrame, IssueLine } from './BlockFrame';
import { Glossed, KeyTerms } from './Glossary';
import { InkLayer, InkTools, useInk } from './LessonInk';
import { palFor, paletteVars } from './render';

export function LessonView({ doc, boardId, dark, topbar, onDoc, onSend }: {
  doc: LessonDoc; boardId: string; dark: boolean;
  /** The top bar; given the Draw button so it can place it. */
  topbar: (drawButton: ReactNode) => ReactNode;
  onDoc: (doc: LessonDoc) => void; onSend: (block: Block) => void;
}) {
  const pal = palFor(dark);
  const issues = useMemo(() => lint(doc), [doc]);
  const boardIssues = issues.filter((x) => x.block === undefined);
  const swap = (blockId: string, flavor: string) => onDoc({ ...doc, blocks: doc.blocks.map((b) => (b.id === blockId ? { ...b, flavor } : b)) });
  const families = new Set(doc.blocks.map((b) => b.flavor)).size;
  const strokes = doc.ink ?? [];
  const saveInk = useCallback((ink: InkStroke[]) => onDoc({ ...doc, ink }), [doc, onDoc]);
  const ink = useInk(strokes, saveInk);
  const drawButton = (
    <button type="button" className={`lbx-btn${ink.active ? ' primary' : ''}`} aria-pressed={ink.active} onClick={() => ink.setActive((a) => !a)} title="Draw and highlight on this lesson">✎ Draw</button>
  );

  return (
    <div className={`lbx-doc lbx-shell${ink.active ? ' drawing' : ''}`} style={{ ...paletteVars(pal), colorScheme: dark ? 'dark' : 'light' }}>
      <div className="lbx-topbar">{topbar(drawButton)}</div>
      <article className="lbx-col">
        <InkLayer strokes={strokes} dark={dark} active={ink.active} tool={ink.tool} color={ink.color} onChange={ink.change} />
        <header className="lbx-head">
          <p className="lbx-kicker">Lesson · {doc.blocks.length} block{doc.blocks.length === 1 ? '' : 's'} · {families} visual{families === 1 ? '' : 's'}{doc.source ? ` · from ${doc.source}` : ''}</p>
          <h1 className="lbx-title">{doc.title}</h1>
          {doc.thesis && <p className="lbx-thesis"><Glossed text={doc.thesis} terms={doc.glossary ?? []} /></p>}
          {doc.glossary && <KeyTerms entries={doc.glossary} label="Terms used in this lesson" />}
          {boardIssues.length > 0 && <div className="lbx-lint">{boardIssues.map((x, i) => <IssueLine key={i} issue={x} />)}</div>}
        </header>
        {doc.blocks.map((b, i) => (
          <BlockFrame
            key={b.id}
            block={b}
            index={i}
            pal={pal}
            issues={issues.filter((x) => x.block === i)}
            stateKey={`${boardId}:${b.id}`}
            boardTerms={doc.glossary}
            onSwap={(f) => swap(b.id, f)}
            onSend={() => onSend(b)}
          />
        ))}
      </article>
      {ink.active && (
        <InkTools tool={ink.tool} color={ink.color} canUndo={ink.canUndo} canClear={strokes.length > 0}
          onTool={ink.setTool} onColor={ink.setColor} onUndo={ink.undo} onClear={ink.clear} onDone={() => ink.setActive(false)} />
      )}
    </div>
  );
}
