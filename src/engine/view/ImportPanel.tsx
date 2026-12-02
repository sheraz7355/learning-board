// Import: paste (or drop a file with) the AI's answer. It is parsed live, offline, as you paste: an outline of
// the blocks, what was repaired, what to check. Then it becomes a lesson board.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BorderBeam } from 'border-beam';
import '../engine.css';
import SKILL from '../../../LEARNING_BOARD_SKILL.md?raw';
import { FLAVOR_BY_ID, FLAVORS } from '../flavors';
import { ingest } from '../ingest';
import type { LessonDoc } from '../types';
import { IssueLine } from './BlockFrame';
import { palFor, paletteVars } from './render';

export function ImportPanel({ initial = '', dark, canReplace, onCreate, onClose, onGallery }: {
  initial?: string; dark: boolean; canReplace: boolean;
  onCreate: (doc: LessonDoc, source: string, mode: 'new' | 'replace') => void;
  onClose: () => void; onGallery: () => void;
}) {
  const [text, setText] = useState(initial);
  const [over, setOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(text);
  const result = useMemo(() => (deferred.trim() ? ingest(deferred) : null), [deferred]);
  useEffect(() => { area.current?.focus(); }, []);

  const doc = result?.doc ?? null;
  const drawable = doc ? doc.blocks.filter((b) => !b.broken).length : 0;
  const errors = result?.issues.filter((x) => x.level === 'error') ?? [];
  const warns = result?.issues.filter((x) => x.level === 'warn') ?? [];
  const fixes = result?.issues.filter((x) => x.level === 'fix') ?? [];
  const clash = new Set(warns.filter((w) => w.block !== undefined && /both ".*" visuals/.test(w.msg)).map((w) => w.block!));
  const ready = !!doc && drawable > 0;

  const create = (mode: 'new' | 'replace') => { if (doc && ready) onCreate(doc, text, mode); };
  const readFiles = async (files: FileList | File[]) => {
    const f = [...files].find((x) => /\.(json|md|txt|markdown)$/i.test(x.name) || x.type.startsWith('text/') || x.type === 'application/json');
    if (f) setText(await f.text());
  };
  const copyRules = async () => {
    try { await navigator.clipboard.writeText(SKILL); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="lbx-doc lbx-overlay" style={{ ...paletteVars(palFor(dark)), colorScheme: dark ? 'dark' : 'light' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); create('new'); }
      }}>
      <div className="lbx-modal" role="dialog" aria-modal="true" aria-labelledby="lbx-import-title">
        <header>
          <div style={{ flex: 1 }}>
            <h2 id="lbx-import-title">Import a lesson</h2>
            <p>Paste the AI's answer (the <code>```learning-board</code> block, or the whole reply). Everything runs on this computer.</p>
          </div>
          <button type="button" className="lbx-act" onClick={onClose} aria-label="Close">Close</button>
        </header>

        <div className="lbx-import">
          <div className={`lbx-drop${over ? ' over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void readFiles(e.dataTransfer.files); }}>
            <textarea
              ref={area}
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              aria-label="Lesson payload"
              aria-describedby="lbx-import-status"
            />
            {!text && (
              <div className="lbx-drop-hint">
                <div>
                  <b>Paste here</b> (⌘V / Ctrl+V), or drop a <code>.json</code> / <code>.md</code> file.<br />
                  Slightly broken JSON is fine: trailing commas, smart quotes, comments and cut-off endings are repaired.
                </div>
              </div>
            )}
          </div>

          <div className="lbx-report" aria-live="polite">
            <div id="lbx-import-status" className={`lbx-status ${!result ? '' : ready ? 'ok' : 'bad'}`}>
              <span className="lbx-status-dot" aria-hidden="true" />
              <span>
                {!result ? 'Waiting for a payload'
                  : !doc ? 'Could not read it'
                  : <><b>{drawable}</b> of {doc.blocks.length} block{doc.blocks.length === 1 ? '' : 's'} ready{fixes.length ? ` · ${fixes.length} repaired` : ''}{warns.length ? ` · ${warns.length} to check` : ''}</>}
              </span>
            </div>

            {doc && (
              <div>
                <p className="lbx-section-label">{doc.title}</p>
                <ol className="lbx-outline">
                  {doc.blocks.map((b, i) => {
                    const f = FLAVOR_BY_ID.get(b.flavor);
                    return (
                      <li key={b.id} className={b.broken ? 'bad' : clash.has(i) ? 'clash' : ''}>
                        <span className="t">{b.title ?? f?.name ?? b.flavor}</span>
                        <small>{b.broken ? 'not readable' : `${f?.name} · ${f?.family}`}</small>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {errors.length > 0 && <div><p className="lbx-section-label">Errors</p><div style={{ display: 'grid', gap: 6 }}>{errors.map((x, i) => <IssueLine key={i} issue={withBlock(x)} />)}</div></div>}
            {warns.length > 0 && <div><p className="lbx-section-label">To check</p><div style={{ display: 'grid', gap: 6 }}>{warns.map((x, i) => <IssueLine key={i} issue={withBlock(x)} />)}</div></div>}
            {fixes.length > 0 && (
              <details>
                <summary className="lbx-section-label" style={{ cursor: 'pointer' }}>Repaired automatically ({fixes.length})</summary>
                <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>{fixes.slice(0, 60).map((x, i) => <IssueLine key={i} issue={withBlock(x)} />)}</div>
              </details>
            )}
          </div>
        </div>

        <footer>
          <button type="button" className="lbx-btn" onClick={() => void copyRules()} title="Copy LEARNING_BOARD_SKILL.md: give it to Gemini or any AI once">{copied ? 'Copied ✓' : 'Copy AI rules'}</button>
          <button type="button" className="lbx-btn" onClick={onGallery}>Browse {FLAVORS.length} visuals</button>
          <button type="button" className="lbx-btn" onClick={() => fileInput.current?.click()}>Open file…</button>
          <input ref={fileInput} type="file" accept=".json,.md,.txt,.markdown,application/json,text/*" hidden onChange={(e) => { if (e.target.files) void readFiles(e.target.files); e.target.value = ''; }} />
          <span className="lbx-spacer" />
          {canReplace && <button type="button" className="lbx-btn" disabled={!ready} onClick={() => create('replace')}>Replace this lesson</button>}
          {/* Pulse beam only once the payload is ready: it says "this is the next step". The pulse type ships its own reduced-motion off-switch. */}
          <BorderBeam size="pulse-inner" colorVariant="mono" theme={dark ? 'dark' : 'light'} strength={0.7} active={ready} className="lbx-cta-beam">
            <button type="button" className="lbx-btn primary" disabled={!ready} onClick={() => create('new')} title="⌘/Ctrl + Enter">Create lesson board</button>
          </BorderBeam>
        </footer>
      </div>
    </div>
  );
}

const withBlock = (x: { block?: number; msg: string }) => (x.block !== undefined && !/^Block/.test(x.msg) ? { ...x, msg: `Block ${x.block + 1}: ${x.msg}` } : x) as Parameters<typeof IssueLine>[0]['issue'];
