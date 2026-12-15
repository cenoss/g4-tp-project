// The PRD's appendices (G4_PRD.md), read as plain blocks so the Appendices page shows the same text as the PRD.
// Only the Markdown the appendices use: ### headings, paragraphs, - and 1. lists, | tables, ``` code, ---, **bold**, `code`.

/**
 * Appendices from the PRD's Markdown, in order: [{ letter, id, title, intro, parts }]. `intro` holds the blocks before the
 * first ### heading; each ### heading starts a part { id, title, blocks } (ids appendix-c-1, appendix-c-2 …).
 */
export function parseAppendices(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const head = /^## Appendix ([A-Z])\. (.+)$/.exec(lines[i]);
    if (head) {
      cur = { letter: head[1], id: `appendix-${head[1].toLowerCase()}`, title: head[2].trim(), lines: [] };
      out.push(cur);
    } else if (/^## /.test(lines[i])) cur = null; // a later numbered section ends the appendices
    else if (cur) cur.lines.push(lines[i]);
  }
  return out.map(({ lines: body, ...a }) => ({ ...a, ...splitParts(a.id, parseBlocks(body)) }));
}

/** Blocks split at each ### heading into the intro and the parts. */
export function splitParts(id, blocks) {
  const intro = [];
  const parts = [];
  for (const b of blocks) {
    if (b.type === 'h3') parts.push({ id: `${id}-${parts.length + 1}`, title: b.text, blocks: [] });
    else (parts.at(-1)?.blocks ?? intro).push(b);
  }
  return { intro, parts };
}

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const isRule = (line) => /^\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(line.trim());

/** Block list of one appendix body. */
export function parseBlocks(lines) {
  const blocks = [];
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para.length = 0; } };
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```(\w*)\s*$/.exec(line);
    if (fence) {
      flush();
      const code = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) code.push(lines[i]);
      blocks.push({ type: 'code', lang: fence[1] || 'text', text: code.join('\n') });
      i++;
    } else if (/^### /.test(line)) {
      flush();
      blocks.push({ type: 'h3', text: line.slice(4).trim() });
      i++;
    } else if (/^-{3,}\s*$/.test(line)) {
      flush();
      i++; // the rule between appendices; each appendix is its own section
    } else if (/^\|/.test(line) && isRule(lines[i + 1] ?? '')) {
      flush();
      const head = cells(line);
      const rows = [];
      for (i += 2; i < lines.length && /^\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      blocks.push({ type: 'table', head, rows });
    } else if (/^- /.test(line) || /^\d+\. /.test(line)) {
      flush();
      const ordered = /^\d/.test(line);
      const re = ordered ? /^\d+\. / : /^- /;
      const items = [];
      for (; i < lines.length && re.test(lines[i]); i++) items.push(lines[i].replace(re, '').trim());
      blocks.push(ordered ? { type: 'ol', start: Number(/^\d+/.exec(line)[0]), items } : { type: 'ul', items });
    } else if (!line.trim()) {
      flush();
      i++;
    } else {
      para.push(line.trim());
      i++;
    }
  }
  flush();
  return blocks;
}

/** Inline runs of one line: [{ text, bold?, code? }]. `code` wins over ** inside it. */
export function inlineRuns(text) {
  const runs = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  for (let m; (m = re.exec(text));) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index) });
    runs.push(m[1] != null ? { text: m[1], code: true } : { text: m[2], bold: true });
    last = re.lastIndex;
  }
  if (last < text.length) runs.push({ text: text.slice(last) });
  return runs;
}
