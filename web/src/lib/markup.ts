// Models answer in light Markdown. This keeps paragraphs, lists and bold, and never builds HTML.

export interface Span {
  text: string;
  bold: boolean;
}

export type Block = { kind: 'text'; spans: Span[] } | { kind: 'list'; ordered: boolean; items: Span[][] };

const BULLET = /^\s*[-*\u2022]\s+(.*)$/;
const NUMBER = /^\s*\d{1,2}[.)]\s+(.*)$/;

function spans(text: string): Span[] {
  const clean = text.replace(/`([^`]+)`/g, '$1').replace(/^#{1,6}\s+/, '');
  return clean
    .split(/\*\*/)
    .map((part, index) => ({ text: part, bold: index % 2 === 1 }))
    .filter((span) => span.text !== '');
}

export function toBlocks(answer: string): Block[] {
  const blocks: Block[] = [];
  let open = false;
  for (const line of answer.split('\n')) {
    if (line.trim() === '') {
      open = false;
      continue;
    }
    const bullet = BULLET.exec(line);
    const number = bullet ? null : NUMBER.exec(line);
    const last = blocks.at(-1);
    if (bullet || number) {
      const ordered = number !== null;
      const item = spans((bullet ?? number)?.[1] ?? '');
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(item);
      else blocks.push({ kind: 'list', ordered, items: [item] });
      open = false;
    } else if (open && last?.kind === 'text') {
      last.spans.push({ text: ' ', bold: false }, ...spans(line.trim()));
    } else {
      blocks.push({ kind: 'text', spans: spans(line.trim()) });
      open = true;
    }
  }
  return blocks;
}
