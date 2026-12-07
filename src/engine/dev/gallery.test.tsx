// Dev gallery: renders every flavor's example (light + dark) into one HTML file for screenshots.
//   LBX_GROUP=xy LBX_OUT=/path/gallery-xy.html npx vitest run --fsModuleCache=false src/engine/dev/gallery.test.tsx
// LBX_GROUP: xy | part | graph | space | learn. LBX_ONLY=id,id limits it. Skipped when LBX_GROUP is not set.

import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { validateShape } from '../shapes';
import { DARK, LIGHT } from '../theme';
import type { Flavor, Issue, Prim } from '../types';

const group = process.env.LBX_GROUP;
const only = process.env.LBX_ONLY?.split(',');

test.skipIf(!group)('gallery', async () => {
  const fl = (await import(`../flavors/${group}.ts`)) as Record<string, unknown>;
  const pr = (await import(`../prims/${group}.tsx`)) as Record<string, unknown>;
  const flavors = Object.values(fl).find(Array.isArray) as Flavor[];
  const prims = Object.assign({}, ...Object.values(pr).filter((v) => v && typeof v === 'object')) as Record<string, Prim>;
  const cards: string[] = [];
  const problems: string[] = [];
  for (const f of flavors) {
    if (only && !only.includes(f.id)) continue;
    const issues: Issue[] = [];
    const data = validateShape(f.shape, f.example, { issues });
    const errs = issues.filter((i) => i.level !== 'fix');
    if (errs.length || data === undefined) problems.push(`${f.id}: ${errs.map((e) => `${e.path} ${e.msg}`).join('; ')}`);
    const P = prims[f.prim];
    if (!P) { problems.push(`${f.id}: no prim "${f.prim}"`); continue; }
    for (const pal of [LIGHT, DARK]) {
      let html: string;
      try { html = renderToStaticMarkup(<P data={data} params={f.params ?? {}} pal={pal} width={680} stateKey={`gallery-${f.id}`} />); }
      catch (e) { problems.push(`${f.id} (${pal.dark ? 'dark' : 'light'}): ${(e as Error).stack}`); html = `<pre>${String(e)}</pre>`; }
      const vars = Object.entries(pal).filter(([, v]) => typeof v === 'string').map(([k, v]) => `--x-${k}:${v}`).join(';');
      cards.push(`<section class="card lbx-doc" id="${f.id}-${pal.dark ? 'dark' : 'light'}" style="${vars};background:${pal.surface};color:${pal.ink}"><h3>${f.id} · ${f.family} · ${f.prim}</h3>${html}</section>`);
    }
  }
  let css = '';
  for (const name of ['../engine.css', '../prims/learn.css']) { try { css += readFileSync(new URL(name, import.meta.url), 'utf8'); } catch { /* not there yet */ } }
  const page = `<!doctype html><meta charset="utf-8"><style>${css}
body{margin:0;background:#ddd;font-family:system-ui}.card{width:680px;padding:16px;margin:12px;box-sizing:content-box}.card h3{font:600 12px system-ui;margin:0 0 8px;opacity:.6}</style>
<body>${cards.join('\n')}</body>`;
  writeFileSync(process.env.LBX_OUT ?? `gallery-${group}.html`, page);
  if (problems.length) console.error(problems.join('\n'));
  expect(problems).toEqual([]);
});
