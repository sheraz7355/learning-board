// The lesson board: an editorial column of blocks with a quiet top bar. Lint runs live, so swapping a flavor
// immediately re-checks the no-repeat rule.

import { useMemo, type ReactNode } from 'react';
import '../engine.css';
import { lint } from '../ingest';
import type { Block, LessonDoc } from '../types';
import { BlockFrame, IssueLine } from './BlockFrame';
import { Glossed, KeyTerms } from './Glossary';
import { palFor, paletteVars } from './render';

export function LessonView({ doc, boardId, dark, topbar, onDoc, onSend }: {
  doc: LessonDoc; boardId: string; dark: boolean; topbar: ReactNode;
  onDoc: (doc: LessonDoc) => void; onSend: (block: Block) => void;
}) {
  const pal = palFor(dark);
  const issues = useMemo(() => lint(doc), [doc]);
  const boardIssues = issues.filter((x) => x.block === undefined);
  const swap = (blockId: string, flavor: string) => onDoc({ ...doc, blocks: doc.blocks.map((b) => (b.id === blockId ? { ...b, flavor } : b)) });
  const families = new Set(doc.blocks.map((b) => b.flavor)).size;

  return (
    <div className="lbx-doc lbx-shell" style={{ ...paletteVars(pal), colorScheme: dark ? 'dark' : 'light' }}>
      <div className="lbx-topbar">{topbar}</div>
      <article className="lbx-col">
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
    </div>
  );
}
