// LEARNING_BOARD_SKILL.md is generated from the registry. `npm run skill` writes it; this test fails when the
// file is out of date, and checks that the example in it is a clean payload.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ingest } from '../ingest';
import { buildSkill } from '../skill';
import example from './example.json';

const OUT = new URL('../../../LEARNING_BOARD_SKILL.md', import.meta.url);
const template = readFileSync(new URL('./skill-template.md', import.meta.url), 'utf8');

test('the skill example is a clean payload (no errors, no warnings)', () => {
  const r = ingest(JSON.stringify(example));
  expect(r.issues.filter((i) => i.level !== 'fix')).toEqual([]);
  expect(r.doc?.blocks.every((b) => !b.broken)).toBe(true);
});

test('LEARNING_BOARD_SKILL.md matches the registry', () => {
  const built = buildSkill(template, example);
  if (process.env.LBX_SKILL === '1') writeFileSync(OUT, built);
  expect(existsSync(OUT) ? readFileSync(OUT, 'utf8') : '', 'run: npm run skill').toBe(built);
});
