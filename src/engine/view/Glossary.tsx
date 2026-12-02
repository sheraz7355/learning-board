// The concept dictionary: glossary terms are highlighted where they appear in a block's takeaway, note and deep
// dive (dotted underline). Hover, focus or click shows the plain meaning and an intuition; the "Key terms" strip
// at the bottom of the card lists them all.

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GlossaryEntry } from '../types';

export type Segment = string | { text: string; entry: GlossaryEntry };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Split `text` into plain runs and term matches. Case-insensitive, whole words (a plural "s"/"es" is allowed),
 * longest terms first, no overlaps, and only the FIRST occurrence of each term (so a paragraph is not a sea of
 * underlines). `skip` lists terms already marked earlier in the same block.
 */
export function markTerms(text: string, terms: GlossaryEntry[], skip?: Set<string>): Segment[] {
  if (!text || !terms.length) return [text];
  const hits: { at: number; end: number; entry: GlossaryEntry }[] = [];
  for (const entry of [...terms].sort((a, b) => b.term.length - a.term.length)) {
    const key = entry.term.toLowerCase();
    if (skip?.has(key)) continue;
    const plural = /[a-z]$/i.test(entry.term) ? '(?:s|es)?' : '';
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(entry.term)}${plural}(?![\\p{L}\\p{N}])`, 'giu');
    // The first occurrence that does not sit inside a longer term already marked.
    for (const m of text.matchAll(re)) {
      const at = m.index, end = at + m[0].length;
      if (hits.some((h) => at < h.end && end > h.at)) continue;
      hits.push({ at, end, entry });
      skip?.add(key);
      break;
    }
  }
  hits.sort((a, b) => a.at - b.at);
  const out: Segment[] = [];
  let i = 0;
  for (const h of hits) {
    if (h.at > i) out.push(text.slice(i, h.at));
    out.push({ text: text.slice(h.at, h.end), entry: h.entry });
    i = h.end;
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}

/** Text with its glossary terms highlighted. */
export function Glossed({ text, terms, skip }: { text: string; terms: GlossaryEntry[]; skip?: Set<string> }) {
  const segs = markTerms(text, terms, skip);
  return <>{segs.map((s, i) => (typeof s === 'string' ? s : <Term key={i} entry={s.entry}>{s.text}</Term>))}</>;
}

/** One highlighted term with its popover. Hover or focus previews; click pins it open; Esc or clicking away closes. */
export function Term({ entry, children }: { entry: GlossaryEntry; children: ReactNode }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const open = hover || pinned;

  // Keep the popover inside the window (it is centred on the word by default).
  useLayoutEffect(() => {
    const el = pop.current;
    if (!open || !el) return;
    el.style.setProperty('--dx', '0px');
    const r = el.getBoundingClientRect();
    const dx = r.left < 8 ? 8 - r.left : r.right > window.innerWidth - 8 ? window.innerWidth - 8 - r.right : 0;
    el.style.setProperty('--dx', `${Math.round(dx)}px`);
  }, [open]);

  useEffect(() => {
    if (!pinned) return;
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setPinned(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPinned(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [pinned]);

  return (
    <span className="lbx-term-wrap" ref={wrap} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button
        type="button"
        className="lbx-term"
        aria-describedby={open ? id : undefined}
        aria-expanded={pinned}
        onClick={() => setPinned((p) => !p)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
      >
        {children}
      </button>
      {open && (
        <span className="lbx-term-pop" role="tooltip" id={id} ref={pop}>
          <b>{entry.term}</b>
          <span>{entry.meaning}</span>
          {entry.intuition && <span className="lbx-term-int"><i>Picture it:</i> {entry.intuition}</span>}
        </span>
      )}
    </span>
  );
}

/** The block's dictionary strip: every term, scannable in one place. Collapsed by default. */
export function KeyTerms({ entries, label = 'Key terms', open }: { entries: GlossaryEntry[]; label?: string; open?: boolean }) {
  if (!entries.length) return null;
  return (
    <details className="lbx-terms" open={open}>
      <summary>{label} ({entries.length})</summary>
      <dl>
        {entries.map((g) => (
          <div key={g.term}>
            <dt>{g.term}</dt>
            <dd>{g.meaning}{g.intuition && <span className="lbx-term-int"> <i>Picture it:</i> {g.intuition}</span>}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
