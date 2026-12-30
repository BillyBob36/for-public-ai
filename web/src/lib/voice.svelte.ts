import { content, type KioskContent } from '../content';

/** The voice stays out of the page unless its address has `?voice`. */
export const wantsVoice = (search: string): boolean => new URLSearchParams(search).has('voice');

export const kiosk: KioskContent | null = wantsVoice(globalThis.location?.search ?? '') ? content.kiosk : null;

/** The last answer in the chat, for the voice to read. */
export const latest = $state({ answer: '' });

const COMMON = new Set(
  'the of and to in is are was that it its for on with as by you your be this these not can or an from at have has they which their'.split(' '),
);

/** The voice speaks English only, and a typed question does not say its language. So this looks at the words themselves. */
export function isEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  return words.length >= 4 && words.filter((word) => COMMON.has(word)).length / words.length > 0.2;
}
