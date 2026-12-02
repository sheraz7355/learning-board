// Every flavor in the registry, drawn from its own example: filter by group, intent or name. A quick way to see
// what Gemini can ask for, and to check that each one renders.

import { useMemo, useState, type CSSProperties } from 'react';
import '../engine.css';
import { FLAVORS } from '../flavors';
import { INTENTS } from '../intents';
import { validateShape } from '../shapes';
import type { Block, Group, Intent } from '../types';
import { BlockFrame } from './BlockFrame';
import { palFor, paletteVars } from './render';

const GROUPS: { id: Group | 'all'; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'data', label: 'Data' }, { id: 'systems', label: 'Systems' },
  { id: 'models', label: 'Mental models' }, { id: 'interactive', label: 'Interactive' },
];

export function Gallery({ dark, onClose }: { dark: boolean; onClose: () => void }) {
  const pal = palFor(dark);
  const [group, setGroup] = useState<Group | 'all'>('all');
  const [intent, setIntent] = useState<Intent | ''>('');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const blocks = useMemo(() => FLAVORS.map((f) => {
    const data = validateShape(f.shape, f.example, { issues: [] });
    return { f, block: { id: f.id, flavor: f.id, intent: f.intents[0], title: f.name, takeaway: f.use, data, broken: data === undefined ? 'example does not validate' : undefined } as Block };
  }), []);
  const shown = blocks.filter(({ f }) =>
    (group === 'all' || f.group === group) && (!intent || f.intents.includes(intent))
    && (!q || `${f.id} ${f.name} ${f.use} ${(f.aliases ?? []).join(' ')}`.toLowerCase().includes(q.toLowerCase())));

  const copy = async (id: string) => {
    const f = FLAVORS.find((x) => x.id === id)!;
    const payload = { lb: 1, title: f.name, blocks: [{ intent: f.intents[0], flavor: f.id, title: f.name, takeaway: f.use, data: f.example }] };
    try { await navigator.clipboard.writeText(JSON.stringify(payload, null, 2)); setCopied(id); setTimeout(() => setCopied(null), 1500); } catch { /* blocked */ }
  };

  return (
    <div className="lbx-doc lbx-shell" style={{ ...paletteVars(pal), colorScheme: dark ? 'dark' : 'light', position: 'fixed', zIndex: 25 }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="lbx-topbar">
        <span className="lbx-crumb">Visual flavors · {FLAVORS.length}</span>
        <button type="button" className="lbx-btn" onClick={onClose}>Close</button>
      </div>
      <div className="lbx-col">
        <header className="lbx-head">
          <p className="lbx-kicker">Flavor registry</p>
          <h1 className="lbx-title">{FLAVORS.length} ways to show an idea</h1>
          <p className="lbx-thesis">Route by what the idea must show (its intent) first, then pick the flavor. Each card below is drawn from that flavor's own example data.</p>
        </header>
        <div className="lbx-gallery-filters" role="group" aria-label="Filter">
          {GROUPS.map((g) => <button key={g.id} type="button" className="lbx-chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</button>)}
          <select className="lbx-chip" value={intent} onChange={(e) => setIntent(e.target.value as Intent | '')} aria-label="Intent">
            <option value="">Any intent</option>
            {INTENTS.map((i) => <option key={i.id} value={i.id}>{i.id.replace(/-/g, ' ')}</option>)}
          </select>
          <input type="search" placeholder="Search: sankey, loop, quiz…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search flavors" />
        </div>
        <p className="lbx-gallery-count">{shown.length} shown</p>
        {shown.map(({ f, block }, i) => (
          <div key={f.id} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 420px' } as CSSProperties}>
            <BlockFrame block={block} index={i} pal={pal} issues={[]} stateKey={`gallery:${f.id}`} />
            <p className="lbx-note" style={{ margin: '-18px 0 28px', display: 'flex', gap: 10, alignItems: 'center' }}>
              <code>{f.id}</code> · {f.family} · {f.shape}
              <button type="button" className="lbx-act" onClick={() => void copy(f.id)}>{copied === f.id ? 'Copied ✓' : 'Copy as payload'}</button>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
