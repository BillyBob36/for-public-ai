import { describe, expect, it } from 'vitest';
import { recordedAnswers } from '../mock/recorded';
import { content } from '../src/content';

/** Every plain text of the page, with the place it comes from. */
function texts(value: unknown, place = 'content'): [string, string][] {
  if (typeof value === 'string') return [[place, value]];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) => texts(item, `${place}.${key}`));
}

describe('the words of the page', () => {
  it('has no long dash and nothing left to fill in', () => {
    const wrong = texts(content).filter(([, text]) => /[\u2013\u2014]|TODO|TBD|lorem|draft/i.test(text));
    expect(wrong).toEqual([]);
  });

  it('never shows a text that was cut with brackets', () => {
    const shown = [...texts(content), ...texts(recordedAnswers(), 'recorded')];
    expect(shown.filter(([, text]) => /\[\s*(?:…|\.\.\.)\s*\]/.test(text))).toEqual([]);
  });

  it('gives the English for everything that is in another language', () => {
    for (const { language, lang, text, meaning } of content.chat.suggestions) {
      expect(language, text).not.toBe('');
      expect(meaning !== '', text).toBe(lang !== 'en');
    }
    for (const { answer, english, lang } of recordedAnswers()) expect(Boolean(english), answer).toBe(lang !== 'en');
  });
});
