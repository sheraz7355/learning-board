// Builds LEARNING_BOARD_SKILL.md (the model-agnostic rules file for Gemini or any LLM) from the live registry,
// so the catalog the AI sees is always exactly what the engine can draw.  npm run skill  regenerates it.

import { FLAVORS } from './flavors';
import { INTENTS } from './intents';
import { describeShape, SHAPES } from './shapes';
import { PAYLOAD_VERSION, type Group } from './types';

const GROUP_TITLE: Record<Group, string> = {
  data: 'Data and quantitative charts',
  systems: 'Systems, flows and architecture',
  models: 'Mental models and comparisons',
  interactive: 'Interactive and narrative learning blocks',
};

export function buildSkill(template: string, example: unknown): string {
  const intents = [
    '## Intents',
    '',
    '| intent | the question it answers | signals | flavors |',
    '|---|---|---|---|',
    ...INTENTS.map((i) => `| \`${i.id}\` | ${i.ask} | ${i.signal} | ${FLAVORS.filter((f) => f.intents.includes(i.id)).map((f) => f.id).join(', ')} |`),
  ].join('\n');

  const used = new Set(FLAVORS.map((f) => f.shape));
  const shapes = [
    '## Data shapes',
    '',
    'Every flavor reads one of these shapes. `?` marks an optional field. `[]` is a list.',
    '',
    ...Object.keys(SHAPES).filter((s) => used.has(s)).map((s) => `- **\`${s}\`**: \`${describeShape(s)}\``),
  ].join('\n');

  const catalog: string[] = ['## Flavor catalog', '', `${FLAVORS.length} flavors. Copy the id exactly. Family is what the no-repeat rule compares.`];
  for (const g of Object.keys(GROUP_TITLE) as Group[]) {
    const list = FLAVORS.filter((f) => f.group === g);
    catalog.push('', `### ${GROUP_TITLE[g]} (${list.length})`, '', '| id | family | intents | shape | use it when |', '|---|---|---|---|---|');
    for (const f of list) catalog.push(`| \`${f.id}\` | ${f.family} | ${f.intents.join(', ')} | \`${f.shape}\` | ${f.use.replace(/\|/g, '\\|')} |`);
  }
  catalog.push('', '### Example data for every shape', '', 'The shortest real example of each shape (from the flavor named). Copy the structure, never the content.', '');
  for (const shape of Object.keys(SHAPES).filter((x) => used.has(x))) {
    const best = FLAVORS.filter((f) => f.shape === shape).map((f) => ({ f, j: JSON.stringify(f.example) })).sort((a, b) => a.j.length - b.j.length)[0];
    catalog.push(`- **\`${shape}\`** (${best.f.id}): \`${best.j}\``);
  }

  return template
    .replace('{{VERSION}}', String(PAYLOAD_VERSION))
    .replace('{{COUNT}}', String(FLAVORS.length))
    .replace('{{INTENTS}}', intents)
    .replace('{{SHAPES}}', shapes)
    .replace('{{CATALOG}}', catalog.join('\n'))
    .replace('{{EXAMPLE}}', JSON.stringify(example, null, 2));
}
