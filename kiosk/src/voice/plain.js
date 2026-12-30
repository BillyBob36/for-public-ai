// A chat answer (markdown) to the sentences a person would read aloud.
const ABBREVIATION = /(?:^|[\s(])(?:Dr|Mr|Mrs|Ms|Prof|St|No|vs|etc|e\.g|i\.e|approx|Fig|Mt|Jr|Sr|Inc|Ltd|\p{L})\.$/u;

function lines(text) {
  return String(text)
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '')
    .replace(/```[\s\S]*?(?:```|$)/g, '\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\^?\d+(?:,\s*\d+)*\]/g, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[\s("'])[*_](?=\S)([^*_\n]+?)[*_](?=[\s.,;:!?)"']|$)/gm, '$1$2')
    .replace(/\p{Extended_Pictographic}[\ufe0f\u200d\p{Extended_Pictographic}\p{Emoji_Modifier}]*/gu, '')
    .split(/\n+/)
    .filter((line) => !/^\s*(?:[-*_=]\s*){3,}$/.test(line) && !/^\s*\|?(?:\s*:?-+:?\s*\|)+\s*(?::?-+:?)?\s*$/.test(line))
    .map((line) => line
      .replace(/^\s*(?:#{1,6}|>+)\s*/, '')
      .replace(/^\s*[-*+\u2022]\s+(?:\[[ x]\]\s*)?/, '')
      .replace(/^\s*(\d+)[.)]\s+/, '$1. ')
      .replace(/^\s*\|(.*)\|\s*$/, (_, row) => row.split('|').map((cell) => cell.trim()).filter(Boolean).join(', '))
      .replace(/\s+([.,;:!?])(?=\s|$)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim())
    .filter((line) => /[\p{L}\d]/u.test(line));
}

function split(line) {
  const out = [];
  for (const part of line.split(/(?<=[.!?\u2026]["\u201d')]*)\s+(?=["\u201c'(]?[\p{Lu}\d])/u)) {
    const last = out.at(-1);
    if (last && (ABBREVIATION.test(last) || /^\d+\.$/.test(last))) out[out.length - 1] = `${last} ${part}`;
    else out.push(part);
  }
  return out;
}

// [{ text, spoken, paragraph }]: text is shown, spoken is read.
export function sentences(text) {
  return lines(text).flatMap((line, paragraph) => split(line).map((part) => ({
    paragraph,
    text: part,
    spoken: part.replace(/^(\d+)\.\s+/, '$1, ').replace(/[\s:;,-]*$/, (end) => (/[:;,-]/.test(end) ? '.' : '')).replace(/([^.!?\u2026"\u201d')])$/, '$1.').replace(/([^.!?\u2026])(["\u201d')]+)$/, '$1.$2'),
  })));
}
