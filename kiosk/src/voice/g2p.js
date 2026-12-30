// English text to the phonemes the voice knows. Port of the dictionary path of misaki 0.9.4
// (Apache-2.0) and of the fallback of Kitten TTS 2 (Apache-2.0): dictionaries first, then the
// small spelling model. No espeak. A few word-order rules replace the tagger of the original.
import { cardinal, decimal, digitName, ordinal, year } from './numbers.js';

const PRIMARY = '\u02c8';
const SECONDARY = '\u02cc';
const VOWELS = 'AIOQWYaiu\u00e6\u0251\u0252\u0254\u0259\u025b\u025c\u026a\u028a\u028c\u1d7b';
const CONSONANTS = 'bdfhjklmnpstvwz\u00f0\u014b\u0261\u0279\u027e\u0283\u0292\u02a4\u02a7\u03b8';
const DIPHTHONGS = 'AIOQWY\u02a4\u02a7';
const TAUS = 'AIOWYiu\u00e6\u0251\u0259\u025b\u026a\u0279\u028a\u028c';
const PAUSES = ';:,.!?\u2014\u2026';
const JUNK = "',-._\u2018\u2019/";
const SUBTOKENS = /^['\u2018\u2019]+|\p{Lu}(?=\p{Lu}\p{Ll})|(?:^-)?(?:\d?[,.]?\d)+|[-_]+|['\u2018\u2019]{2,}|\p{L}*?(?:['\u2018\u2019]\p{L})*?\p{Ll}(?=\p{Lu})|\p{L}+(?:['\u2018\u2019]\p{L})*|[^-_\p{L}'\u2018\u2019\d]|['\u2018\u2019]+$/gu;
const LATIN = { '\u00f8': 'o', '\u00d8': 'O', '\u00df': 'ss', '\u00e6': 'ae', '\u00c6': 'AE', '\u0153': 'oe', '\u0152': 'OE', '\u0142': 'l', '\u0141': 'L', '\u0111': 'd', '\u0110': 'D' };

// Names this page is likely to read, which no dictionary has or which come out wrong.
const NAMES = {
  apertus: '\u0259p\u02c8\u025c\u0279T\u0259s', bielik: 'bj\u02c8\u025bl\u026ak', meshlite: 'm\u02c8\u025b\u0283l\u02ccIt',
  johann: 'j\u02c8Oh\u0251n', kaiser: 'k\u02c8Iz\u0259\u0279', swisscom: 'sw\u02c8\u026ask\u02cc\u0251m', publicai: 'p\u02c8\u028cbl\u026ak \u02c8A\u02ccI',
  chatbot: '\u02a7\u02c8\u00e6tb\u02cc\u0251t', alia: '\u0251l\u02c8i\u0259',
};

const set = (words) => new Set(words.split(' '));
const SKIP = set('not never always often still also just only even then really');
const BEFORE_VERB = set("to will would can could should may might must shall do does did don't doesn't didn't won't can't cannot couldn't wouldn't shouldn't let's i you we they who please help helps i'll you'll we'll they'll it'll i'd you'd we'd they'd people");
const DETERMINERS = set("the a an this that these those my your his her its our their no any some each every another other many more most few several such one two three both");
const PREPOSITIONS = set('of for in on with by from at about into without under during per as through between after before over like than');
const OBJECTS = set('the a an your it them us me this that these those our their his her my any all some each every what how');
const BE = set("is are was were be been being isn't aren't wasn't it's that's he's she's they're we're you're i'm get gets got");
const HAVE = set("have has had having i've you've we've they've haven't hasn't");
const ADJECTIVE = /(?:al|ic|ive|ful|ous|able|ible|ary|less|ern)$|^(?:free|big|small|new|good|great|common|daily|main|sharp|steady|huge|large|major|high|low|recent|fair|heavy|online|open|human|web|video|written|different|first|last|next|own)$/;
const PLACES = set('in at on near with under without there here far alone together longer by');
const SAID_ALONE = set("is was means will would can could should might has had does isn't wasn't doesn't");

const before = (words, i) => {
  let at = i - 1;
  while (at >= 0 && (SKIP.has(words[at]) || /ly$/.test(words[at]))) at--;
  return words[at] || '';
};

// What part the word plays, for the words that sound different as a verb or a noun.
function roleOf(words, i, variants) {
  const word = words[i];
  const prev = before(words, i);
  const next = words[i + 1] || '';
  const starts = !prev || !/\p{L}/u.test(prev);
  const joined = starts || prev === 'and' || prev === 'or' || prev === 'then';
  if (word === 'that') {
    const alone = !next || !/\p{L}/u.test(next) || (joined && SAID_ALONE.has(next)) || (PREPOSITIONS.has(prev) && prev !== 'than');
    return alone ? 'DT' : null;
  }
  if ('VBN' in variants) return HAVE.has(prev) || BE.has(prev) || prev === 'he' || prev === 'she' ? 'VBN' : null;
  if (word === 'content') return BE.has(prev) && /^(?:with|to)$/.test(next) ? null : 'NOUN';
  if (word === 'close' && /^(?:to|by|enough|friends?|look)$/.test(next)) return null;
  if (word === 'live' || word === 'lives') {
    if (DETERMINERS.has(prev) || ADJECTIVE.test(prev)) return null;
    return BEFORE_VERB.has(prev) || PLACES.has(next) || /^(?:he|she|it)$/.test(prev) ? 'VERB' : null;
  }
  if (BEFORE_VERB.has(prev) || (joined && OBJECTS.has(next))) return 'VERB';
  if ('ADJ' in variants && (DETERMINERS.has(prev) || BE.has(prev)) && next !== 'of') return 'ADJ';
  if (DETERMINERS.has(prev) || PREPOSITIONS.has(prev) || ADJECTIVE.test(prev) || prev.startsWith('mak') || next === 'of') return 'NOUN';
  return null;
}

const stressWeight = (ps) => [...ps].reduce((n, c) => n + (DIPHTHONGS.includes(c) ? 2 : 1), 0);
const hasVowel = (ps) => [...ps].some((c) => VOWELS.includes(c));
const capital = (w) => w[0].toUpperCase() + w.slice(1).toLowerCase();
const isUpper = (w) => w === w.toUpperCase();
const isLower = (w) => w === w.toLowerCase();

// Moves each stress mark just before the vowel it belongs to.
function restress(ps) {
  const marks = [];
  const rest = [...ps].filter((c, i, all) => {
    if (c !== PRIMARY && c !== SECONDARY) return true;
    const vowel = all.findIndex((v, j) => j >= i && VOWELS.includes(v));
    if (vowel < 0) return true;
    marks.push([vowel, c]);
    return false;
  });
  let out = '';
  let index = 0;
  const kept = [...ps].map((c) => c === PRIMARY || c === SECONDARY);
  let position = 0;
  for (const c of rest) {
    while (kept[position]) position++;
    for (const [vowel, mark] of marks) if (vowel === position) out += mark;
    out += c;
    position++;
    index++;
  }
  return out;
}

function applyStress(ps, stress) {
  if (ps === null || stress === null || stress === undefined) return ps;
  const primary = ps.includes(PRIMARY);
  const secondary = ps.includes(SECONDARY);
  if (stress < -1) return ps.replaceAll(PRIMARY, '').replaceAll(SECONDARY, '');
  if (stress === -1 || ((stress === 0 || stress === -0.5) && primary)) return ps.replaceAll(SECONDARY, '').replaceAll(PRIMARY, SECONDARY);
  if ([0, 0.5, 1].includes(stress) && !primary && !secondary) return hasVowel(ps) ? restress(SECONDARY + ps) : ps;
  if (stress >= 1 && !primary && secondary) return ps.replaceAll(SECONDARY, PRIMARY);
  if (stress > 1 && !primary && !secondary) return hasVowel(ps) ? restress(PRIMARY + ps) : ps;
  return ps;
}

// Dictionaries stay one big sorted string each: no object of 250,000 keys to build.
function find(block, word) {
  let low = 0;
  let high = block.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    const start = middle ? block.lastIndexOf('\n', middle - 1) + 1 : 0;
    const tab = block.indexOf('\t', start);
    const key = block.slice(start, tab);
    let end = block.indexOf('\n', tab);
    if (end < 0) end = block.length;
    if (key === word) return block.slice(tab + 1, end);
    if (key < word) low = end + 1;
    else high = start;
  }
  return null;
}

function findAnyCase(block, word) {
  const exact = find(block, word);
  if (exact !== null || word.length < 2) return exact;
  if (isLower(word)) return find(block, capital(word));
  return word === capital(word) ? find(block, word.toLowerCase()) : null;
}

function entry(line) {
  if (line === null) return null;
  const variants = { DEFAULT: '' };
  for (const part of line.split('|')) {
    const colon = /^([A-Za-z]+):/.exec(part);
    if (colon) variants[colon[1]] = part.slice(colon[0].length);
    else variants.DEFAULT = part;
  }
  return variants;
}

const parentOf = (tag) => ({ VBD: 'VERB', VBN: 'VERB', VBP: 'VERB', NNP: 'NOUN', NN: 'NOUN' }[tag] || tag);

export class Pronouncer {
  constructor(lexicon, speller, vocab) {
    [this.gold, this.silver, this.cmu] = lexicon.split('\0');
    this.speller = speller;
    this.vocab = vocab;
    this.memo = new Map();
  }

  read(block, word) {
    const key = `${block}\t${word}`;
    if (!this.memo.has(key)) this.memo.set(key, entry(findAnyCase(this[block], word)));
    return this.memo.get(key);
  }

  letters(word) {
    const parts = [...word].filter((c) => /\p{L}/u.test(c)).map((c) => this.read('gold', c.toUpperCase()));
    if (!parts.length || parts.includes(null)) return null;
    const ps = applyStress(parts.map((p) => p.DEFAULT).join(''), 0);
    const at = ps.lastIndexOf(SECONDARY);
    return at < 0 ? ps : ps.slice(0, at) + PRIMARY + ps.slice(at + 1);
  }

  known(word) {
    if (this.read('gold', word) || this.read('silver', word)) return true;
    if (!/^[A-Za-z]+$/.test(word)) return false;
    return word.length === 1 || (isUpper(word) && !!this.read('gold', word.toLowerCase())) || word.slice(1) === word.slice(1).toUpperCase();
  }

  lookup(word, tag, stress, ctx) {
    let name = false;
    if (isUpper(word) && !this.read('gold', word)) {
      word = word.toLowerCase();
      name = tag === 'NNP';
    }
    const found = this.read('gold', word) || (name ? null : this.read('silver', word));
    let ps = null;
    if (found) {
      let key = tag;
      if (ctx && ctx.vowel === null && 'None' in found) key = 'None';
      else if (!(key in found)) key = parentOf(key);
      ps = key in found ? found[key] : found.DEFAULT;
    }
    if (!ps || (name && !ps.includes(PRIMARY))) return this.letters(word) ?? applyStress(ps, stress);
    return applyStress(ps, stress);
  }

  special(word, tag, stress, ctx) {
    const lower = word.toLowerCase();
    if (word === 'a' || word === 'A') return tag === 'DT' ? '\u0250' : '\u02c8A';
    if (word === 'I') return '\u02ccI';
    if (lower === 'am' && word !== 'AM') return ctx.vowel === null || word !== 'am' ? this.read('gold', 'am').DEFAULT : '\u0250m';
    if (word === 'an' || word === 'An') return '\u0250n';
    if (word === 'to' || word === 'To') return { null: this.read('gold', 'to').DEFAULT, false: 't\u0259', true: 't\u028a' }[ctx.vowel];
    if (word === 'in' || word === 'In') return `${ctx.vowel === null ? PRIMARY : ''}\u026an`;
    if (word === 'the' || word === 'The') return ctx.vowel ? '\u00f0i' : '\u00f0\u0259';
    if (lower === 'used') return this.read('gold', 'used')[tag === 'VBD' && ctx.to ? 'VBD' : 'DEFAULT'];
    return null;
  }

  plural(word, tag, stress, ctx) {
    if (word.length < 3 || !word.endsWith('s')) return null;
    let stem = null;
    if (!word.endsWith('ss') && this.known(word.slice(0, -1))) stem = word.slice(0, -1);
    else if ((word.endsWith("'s") || (word.length > 4 && word.endsWith('es') && !word.endsWith('ies'))) && this.known(word.slice(0, -2))) stem = word.slice(0, -2);
    else if (word.length > 4 && word.endsWith('ies') && this.known(`${word.slice(0, -3)}y`)) stem = `${word.slice(0, -3)}y`;
    return stem && addS(this.lookup(stem, tag, stress, ctx));
  }

  past(word, tag, stress, ctx) {
    if (word.length < 4 || !word.endsWith('d')) return null;
    let stem = null;
    if (!word.endsWith('dd') && this.known(word.slice(0, -1))) stem = word.slice(0, -1);
    else if (word.length > 4 && word.endsWith('ed') && !word.endsWith('eed') && this.known(word.slice(0, -2))) stem = word.slice(0, -2);
    const ps = stem && this.lookup(stem, tag, stress, ctx);
    if (!ps) return null;
    if ('pkf\u03b8\u0283s\u02a7'.includes(ps.at(-1))) return `${ps}t`;
    if (ps.at(-1) === 'd') return `${ps}\u1d7bd`;
    if (ps.at(-1) !== 't') return `${ps}d`;
    if (ps.length < 2) return `${ps}\u026ad`;
    return TAUS.includes(ps.at(-2)) ? `${ps.slice(0, -1)}\u027e\u1d7bd` : `${ps}\u1d7bd`;
  }

  gerund(word, tag, stress, ctx) {
    if (word.length < 5 || !word.endsWith('ing')) return null;
    let stem = null;
    if (word.length > 5 && this.known(word.slice(0, -3))) stem = word.slice(0, -3);
    else if (this.known(`${word.slice(0, -3)}e`)) stem = `${word.slice(0, -3)}e`;
    else if (word.length > 5 && /([bcdgklmnprstvxz])\1ing$|cking$/.test(word) && this.known(word.slice(0, -4))) stem = word.slice(0, -4);
    const ps = stem && this.lookup(stem, tag, stress, ctx);
    if (!ps) return null;
    return ps.length > 1 && ps.at(-1) === 't' && TAUS.includes(ps.at(-2)) ? `${ps.slice(0, -1)}\u027e\u026a\u014b` : `${ps}\u026a\u014b`;
  }

  derived(word, tag, stress, ctx) {
    return this.plural(word, tag, stress, ctx) || this.past(word, tag, stress, ctx) || this.gerund(word, tag, stress ?? 0.5, ctx);
  }

  // One word or one run of letters, or null when no dictionary can say it.
  word(word, tag, ctx, head = true) {
    const name = NAMES[word.toLowerCase().replace(/'s$/, '')];
    if (name) return /'s$/i.test(word) ? addS(name) : name;
    const stress = isLower(word) ? null : isUpper(word) ? 2 : 0.5;
    const special = this.special(word, tag, stress, ctx);
    if (special) return special;
    const lower = word.toLowerCase();
    if (word.length > 1 && /^[\p{L}']+$/u.test(word) && !isLower(word) && (tag !== 'NNP' || word.length > 7)
      && !this.read('gold', word) && !this.read('silver', word) && (isUpper(word) || isLower(word.slice(1)))
      && (this.read('gold', lower) || this.read('silver', lower) || this.derived(lower, tag, stress, ctx))) word = lower;
    if (this.known(word)) return this.lookup(word, tag, stress, ctx);
    if (word.endsWith("s'") && this.known(`${word.slice(0, -2)}'s`)) return this.lookup(`${word.slice(0, -2)}'s`, tag, stress, ctx);
    if (word.endsWith("'") && this.known(word.slice(0, -1))) return this.lookup(word.slice(0, -1), tag, stress, ctx);
    return this.derived(word, tag, stress, ctx) || this.number(word, head);
  }

  number(word, head) {
    const match = /^(-?)(\d[\d,]*(?:\.\d+)?)(ing|'d|ed|'s|st|nd|rd|th|s)?$/.exec(word);
    if (!match || (match[1] && !head)) return null;
    const digits = match[2].replace(/,/g, '');
    const suffix = match[3];
    let words;
    if (/^(?:st|nd|rd|th)$/.test(suffix)) words = ordinal(digits);
    else if (digits.includes('.')) words = decimal(digits);
    else if (head) words = digits.length === 4 ? year(+digits) : cardinal(digits);
    else if (digits[0] === '0' || digits.length > 3) words = [...digits].map(digitName).join(' ');
    else if (digits.length === 3 && !digits.endsWith('00')) words = `${digitName(digits[0])} ${digits[1] === '0' ? `oh ${digitName(digits[2])}` : cardinal(digits.slice(1))}`;
    else words = cardinal(digits);
    const ps = `${match[1] ? 'minus ' : ''}${words}`.split(/[^a-z]+/).filter(Boolean).map((w) => this.lookup(w, null, w === 'point' ? -2 : null, null)).join(' ');
    return suffix === 's' || suffix === "'s" ? addS(ps) : ps;
  }

  // Last resort: letter shapes only. Accents go, digits are read one by one.
  guess(text) {
    const plain = [...text].map((c) => LATIN[c] || c).join('').normalize('NFKD').replace(/\p{M}/gu, '');
    const out = [];
    for (const [piece] of plain.matchAll(/\d+|[A-Za-z'.-]+/g)) {
      if (/\d/.test(piece)) out.push(...[...piece].map((d) => this.lookup(digitName(d), null, null, null)));
      else if (piece.replace(/^['.-]+|['.-]+$/g, '')) out.push(this.guessWord(piece.replace(/^['.-]+|['.-]+$/g, '')));
    }
    return out.join(' ');
  }

  guessWord(word) {
    const lower = word.toLowerCase();
    const ps = this.listed(lower) || (lower.endsWith("'s") && addS(this.listed(lower.slice(0, -2))));
    if (ps) return ps;
    if (word.includes('-')) return word.split('-').filter(Boolean).map((part) => this.guessWord(part)).join(' ');
    return this.speller.spell(word);
  }

  listed(lower) {
    return (NAMES[lower] || find(this.cmu, lower) || this.read('gold', lower)?.DEFAULT || this.read('silver', lower)?.DEFAULT || null);
  }

  // Words stuck together (hyphens, digits, capitals): the longest known pieces, from the right.
  group(parts, tag, ctx) {
    const said = parts.map(() => null);
    let left = 0;
    let right = parts.length;
    while (left < right) {
      const text = parts.slice(left, right).join('');
      const ps = said.slice(left, right).some((p) => p !== null) ? null : this.word(text, tag, ctx, left === 0);
      if (ps) {
        said.fill('', left, right);
        said[left] = ps;
        ctx = context(ctx, ps, text);
        right = left;
        left = 0;
      } else if (left + 1 < right) left++;
      else {
        right--;
        if (said[right] === null) {
          if (![...parts[right]].every((c) => JUNK.includes(c))) return this.guess(parts.join(''));
          said[right] = '';
        }
        left = 0;
      }
    }
    const kinds = new Set([...parts.join('')].filter((c) => !JUNK.includes(c)).map((c) => (/\p{L}/u.test(c) ? 0 : /\d/.test(c) ? 1 : 2)));
    if (kinds.size > 1) return said.filter(Boolean).join(' ');
    const spoken = said.map((ps, i) => ({ ps, i })).filter((s) => s.ps);
    if (spoken.length === 2 && parts[spoken[0].i].length === 1) said[spoken[1].i] = applyStress(spoken[1].ps, -0.5);
    else if (spoken.length > 1 && spoken.filter((s) => s.ps.includes(PRIMARY)).length > (spoken.length + 1) >> 1) {
      spoken.sort((a, b) => a.ps.includes(PRIMARY) - b.ps.includes(PRIMARY) || stressWeight(a.ps) - stressWeight(b.ps) || a.i - b.i);
      for (const { ps, i } of spoken.slice(0, spoken.length >> 1)) said[i] = applyStress(ps, -0.5);
    }
    return said.join('');
  }

  phonemes(text) {
    const tokens = [];
    for (const [, space, open, core, close] of text.matchAll(/(\s*)(["(\u201c]*)([^\s"()\u201c\u201d]*?)(['.,!?;:\u2026"\u201d)]*)(?=\s|["(]|$)/gu)) {
      if (!open && !core && !close) continue;
      tokens.push({ space: !!space, open, core, close });
    }
    // "s'" keeps its apostrophe, any other closing quote goes
    for (const t of tokens) if (/s$/.test(t.core) && t.close.startsWith("'") && !t.open) [t.core, t.close] = [`${t.core}'`, t.close.slice(1)];
    const flat = [];
    for (const t of tokens) {
      if (t.core && t.core !== '-') {
        t.at = flat.length;
        flat.push(t.core.toLowerCase());
      }
      if (/[.,!?;:\u2026]/.test(t.close) || t.core === '-') flat.push(t.close.at(-1) || '-');
    }
    let ctx = { vowel: null, to: false };
    let out = '';
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i];
      const close = [...t.close].filter((c) => PAUSES.includes(c) || '")\u201d'.includes(c)).join('').replaceAll('"', '\u201d');
      if (close) ctx = context(ctx, close, '');
      let ps = '';
      if (t.core === '-') ps = '\u2014';
      else if (t.core) {
        const parts = t.core.match(SUBTOKENS) || [t.core];
        const tag = this.tag(flat, t, close);
        ps = parts.length > 1 ? this.group(parts, tag, ctx) : this.word(t.core, tag, ctx) || (/[\p{L}\d]/u.test(t.core) ? this.guess(t.core) : '');
      }
      ctx = context(ctx, ps, t.core);
      out = `${t.space && i ? ' ' : ''}${t.open.replaceAll('"', '\u201c')}${ps}${close}${out}`;
    }
    out = out.replaceAll('\u027e', 'T').replaceAll('\u0294', 't').replace(/\s+/g, ' ').trim();
    return [...out].filter((c) => c in this.vocab || c === '(' || c === ')').join('');
  }

  tag(flat, token, close) {
    const { core, at } = token;
    const starts = at === 0 || /^[.!?\u2026]$/.test(flat[at - 1]);
    if (core === 'a' || (core === 'A' && starts && !close)) return 'DT';
    if (core === 'A') return 'NN';
    const lower = flat[at];
    if (lower === "that's") return starts ? 'DT' : null;
    if (lower === 'used') return /^(?:i|you|we|they|he|she|it|who|that|there|which|people|never|always)$/.test(flat[at - 1] || '') ? 'VBD' : 'VBN';
    if (core.length > 1 && isUpper(core) && /\p{L}/u.test(core)) return 'NNP';
    const found = this.read('gold', core) || this.read('gold', lower);
    if (found && Object.keys(found).length > 1) {
      const role = roleOf(flat, at, found);
      if (role) return role;
    }
    return !starts && /^\p{Lu}/u.test(core) ? 'NNP' : null;
  }
}

function addS(ps) {
  if (!ps) return null;
  if ('ptkf\u03b8'.includes(ps.at(-1))) return `${ps}s`;
  return 'sz\u0283\u0292\u02a7\u02a4'.includes(ps.at(-1)) ? `${ps}\u1d7bz` : `${ps}z`;
}

// The first sound of what follows decides "the", "to", "a"; a pause resets it.
function context(ctx, ps, text) {
  let { vowel } = ctx;
  for (const c of ps) {
    if (PAUSES.includes(c)) { vowel = null; break; }
    if (VOWELS.includes(c)) { vowel = true; break; }
    if (CONSONANTS.includes(c)) { vowel = false; break; }
  }
  return { vowel, to: text === 'to' || text === 'To' };
}
