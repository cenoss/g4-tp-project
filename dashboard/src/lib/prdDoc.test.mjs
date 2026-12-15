import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inlineRuns, parseAppendices } from './prdDoc.js';

const PRD = readFileSync(new URL('../../../G4_PRD.md', import.meta.url), 'utf8');
const apps = parseAppendices(PRD);

test('the PRD appendices A to I are all read, in order, and §11 is not one of them', () => {
  assert.deepEqual(apps.map((a) => a.letter), [...'ABCDEFGHI']);
  for (const a of apps) assert.ok(a.blocks.length > 0, `Appendix ${a.letter} has content`);
  assert.ok(!apps.some((a) => a.blocks.some((b) => b.text?.includes('Status on 15 December'))));
});

test('every table row has as many cells as its header, so no "|" inside a cell breaks a table', () => {
  for (const a of apps) for (const b of a.blocks.filter((x) => x.type === 'table')) {
    for (const r of b.rows) assert.equal(r.length, b.head.length, `Appendix ${a.letter}: ${r.join(' | ').slice(0, 80)}`);
  }
});

test('code blocks keep every line of the prompts, and the fences are all closed', () => {
  const fences = PRD.slice(PRD.indexOf('## Appendix A.')).match(/^```/gm).length;
  const blocks = apps.flatMap((a) => a.blocks.filter((b) => b.type === 'code'));
  assert.equal(blocks.length * 2, fences);
  const tag = blocks.find((b) => b.text.startsWith('Task: tag staged events'));
  assert.ok(tag && tag.text.includes('HARD LIMIT of 60 characters') && tag.text.includes('\n - summary_zh'));
});

test('no Markdown is left unread: no stray #, |, ``` or list markers inside paragraphs', () => {
  for (const a of apps) for (const b of a.blocks.filter((x) => x.type === 'p')) {
    assert.doesNotMatch(b.text, /^(#|\||```|- |\d+\. )/, `Appendix ${a.letter}: ${b.text.slice(0, 60)}`);
  }
});

test('inline bold and code', () => {
  assert.deepEqual(inlineRuns('**High** and `rec:<id>` x'), [
    { text: 'High', bold: true }, { text: ' and ' }, { text: 'rec:<id>', code: true }, { text: ' x' },
  ]);
  assert.deepEqual(inlineRuns('plain'), [{ text: 'plain' }]);
});

test('every appendix has a tab label in English and Chinese', () => {
  // i18n.jsx imports React, so it is read as text and split at the Chinese dictionary.
  const text = readFileSync(new URL('./i18n.jsx', import.meta.url), 'utf8');
  const at = text.indexOf('\n  zh: {');
  for (const a of apps) for (const [lang, part] of [['en', text.slice(0, at)], ['zh', text.slice(at)]]) {
    assert.match(part, new RegExp(`\\bappx_${a.letter}: '[^']+'`), `${lang} appx_${a.letter}`);
  }
});
